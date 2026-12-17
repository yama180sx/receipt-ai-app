import {
  ClassificationConfidence,
  ClassificationSource,
  ProductClassificationReclassificationItemOutcome,
  ProductClassificationReclassificationRunStatus,
  ProductTypeStatus,
} from '#prisma';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const repositoryMocks = vi.hoisted(() => ({
  findItemsForProductClassificationReclassification: vi.fn(),
  createProductClassificationReclassificationRun: vi.fn(),
  findItemForProductClassificationReclassificationInTx: vi.fn(),
  replaceProductClassificationCandidatesInTx: vi.fn(),
  createProductClassificationReclassificationItemAuditInTx: vi.fn(),
  completeProductClassificationReclassificationRun: vi.fn(),
  findProductClassificationReclassificationRunByRequest: vi.fn(),
  lockReclassificationRunInTx: vi.fn(),
  advanceReclassificationRunInTx: vi.fn(),
  finishEmptyReclassificationRunInTx: vi.fn(),
  getReclassificationRun: vi.fn(),
}));
const receiptRepositoryMocks = vi.hoisted(() => ({ updateItemCategoryInTx: vi.fn() }));
const transactionMocks = vi.hoisted(() => ({
  runInTransaction: vi.fn((fn: (tx: object) => unknown) => fn({})),
}));
const classificationMocks = vi.hoisted(() => ({
  classifyItemWithSimilarityCandidates: vi.fn(),
  toProductClassificationCandidateInputs: vi.fn((candidates) => candidates),
}));

vi.mock('../../repositories/productClassificationRepository', () => repositoryMocks);
vi.mock('../../repositories/receiptRepository', () => receiptRepositoryMocks);
vi.mock('../../utils/prismaTransaction', () => transactionMocks);
vi.mock('./productClassificationService', () => classificationMocks);

import { reclassifyProductClassificationItems } from './productClassificationReclassificationService';

function item(overrides: Record<string, unknown> = {}) {
  return {
    id: 10,
    name: 'GRダカラやさしい麦茶2Lx6',
    price: 100,
    categoryId: 1,
    standardCategoryId: null,
    productTypeId: null,
    productTypeStatus: ProductTypeStatus.UNCLASSIFIED,
    classificationSource: null,
    classificationConfidence: null,
    productClassificationCandidates: [],
    receipt: { familyGroupId: 1 },
    ...overrides,
  };
}

describe('reclassifyProductClassificationItems', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    repositoryMocks.findProductClassificationReclassificationRunByRequest.mockReset();
    repositoryMocks.findItemsForProductClassificationReclassification.mockResolvedValue([{ id: 10 }]);
    repositoryMocks.createProductClassificationReclassificationRun.mockResolvedValue({ id: 71 });
    repositoryMocks.lockReclassificationRunInTx.mockResolvedValue({ id: 71, recoveryEnabled: true, completedAt: null, nextItemIndex: 0, targetItemIds: [10] });
    repositoryMocks.advanceReclassificationRunInTx.mockImplementation(async (_tx, _id, outcome) => {
      repositoryMocks.getReclassificationRun.mockResolvedValue({ updatedCount: outcome === 'updated' ? 1 : 0, unchangedCount: outcome === 'unchanged' ? 1 : 0, failedCount: outcome === 'failed' ? 1 : 0, status: outcome === 'failed' ? ProductClassificationReclassificationRunStatus.PARTIAL_FAILURE : ProductClassificationReclassificationRunStatus.COMPLETED });
    });
    repositoryMocks.findItemForProductClassificationReclassificationInTx.mockResolvedValue(item());
    repositoryMocks.completeProductClassificationReclassificationRun.mockImplementation(
      async (id, data) => ({ id, ...data, itemAudits: [] })
    );
    classificationMocks.classifyItemWithSimilarityCandidates.mockResolvedValue({
      classification: {
        categoryId: 1,
        standardCategoryId: 14,
        productTypeId: 24,
        productTypeStatus: ProductTypeStatus.CLASSIFIED,
        classificationSource: ClassificationSource.STANDARD_DICTIONARY,
        classificationConfidence: ClassificationConfidence.HIGH,
      },
      candidates: [],
    });
  });

  it('returns the existing execution for the same request instead of applying changes again', async () => {
    const existing = { id: 77, actorMemberId: 1, limit: 100, startDate: null, endDate: null,
      targetStatuses: [ProductTypeStatus.UNCLASSIFIED], completedAt: null, itemAudits: [] };
    repositoryMocks.findProductClassificationReclassificationRunByRequest.mockResolvedValue(existing);
    const result = await reclassifyProductClassificationItems(1, 1, {
      requestId: 'same_request_123456789', statuses: [ProductTypeStatus.UNCLASSIFIED], limit: 100,
    });
    expect(result).toBe(existing);
    expect(repositoryMocks.createProductClassificationReclassificationRun).not.toHaveBeenCalled();
    expect(repositoryMocks.findItemsForProductClassificationReclassification).not.toHaveBeenCalled();
  });

  it('rejects reuse of a request ID for different conditions', async () => {
    repositoryMocks.findProductClassificationReclassificationRunByRequest.mockResolvedValue({
      actorMemberId: 1, limit: 200, startDate: null, endDate: null, targetStatuses: [ProductTypeStatus.UNCLASSIFIED],
    });
    await expect(reclassifyProductClassificationItems(1, 1, {
      requestId: 'same_request_123456789', statuses: [ProductTypeStatus.UNCLASSIFIED], limit: 100,
    })).rejects.toMatchObject({ statusCode: 409 });
    expect(repositoryMocks.createProductClassificationReclassificationRun).not.toHaveBeenCalled();
  });

  it('resumes at the saved position and does not repeat completed items', async () => {
    repositoryMocks.findProductClassificationReclassificationRunByRequest.mockResolvedValue({
      id: 71, actorMemberId: 1, limit: 100, startDate: null, endDate: null,
      targetStatuses: [ProductTypeStatus.UNCLASSIFIED], completedAt: null, recoveryEnabled: true, itemAudits: [],
    });
    repositoryMocks.lockReclassificationRunInTx.mockResolvedValueOnce({
      id: 71, recoveryEnabled: true, completedAt: null, nextItemIndex: 1, targetItemIds: [9, 10],
    });
    await reclassifyProductClassificationItems(1, 1, {
      requestId: 'same_request_123456789', statuses: [ProductTypeStatus.UNCLASSIFIED], limit: 100,
    });
    expect(repositoryMocks.findItemForProductClassificationReclassificationInTx).toHaveBeenCalledTimes(1);
    expect(repositoryMocks.findItemForProductClassificationReclassificationInTx).toHaveBeenCalledWith(expect.anything(), 10, 1);
    expect(repositoryMocks.createProductClassificationReclassificationRun).not.toHaveBeenCalled();
  });

  it('returns the existing run when concurrent requests race to reserve the same ID', async () => {
    const existing = { id: 78, actorMemberId: 1, limit: 100, startDate: null, endDate: null,
      targetStatuses: [ProductTypeStatus.UNCLASSIFIED], completedAt: null, itemAudits: [] };
    repositoryMocks.findProductClassificationReclassificationRunByRequest.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    repositoryMocks.createProductClassificationReclassificationRun.mockRejectedValueOnce({ code: 'P2002' });
    const result = await reclassifyProductClassificationItems(1, 1, {
      requestId: 'same_request_123456789', statuses: [ProductTypeStatus.UNCLASSIFIED], limit: 100,
    });
    expect(result).toBe(existing);
    expect(repositoryMocks.findItemForProductClassificationReclassificationInTx).not.toHaveBeenCalled();
  });

  it('updates only the requested household target and records its before/after values', async () => {
    const result = await reclassifyProductClassificationItems(1, 1, {
      statuses: [ProductTypeStatus.UNCLASSIFIED],
      limit: 100,
    });

    expect(repositoryMocks.findItemsForProductClassificationReclassification).toHaveBeenCalledWith(
      expect.objectContaining({ familyGroupId: 1, statuses: [ProductTypeStatus.UNCLASSIFIED] })
    );
    expect(receiptRepositoryMocks.updateItemCategoryInTx).toHaveBeenCalledWith(
      expect.anything(),
      10,
      expect.objectContaining({ productTypeId: 24 })
    );
    expect(repositoryMocks.createProductClassificationReclassificationItemAuditInTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        runId: 71,
        itemId: 10,
        outcome: ProductClassificationReclassificationItemOutcome.UPDATED,
        previousProductTypeId: null,
        nextProductTypeId: 24,
      })
    );
    expect(result).toMatchObject({
      updatedCount: 1,
      unchangedCount: 0,
      failedCount: 0,
      status: ProductClassificationReclassificationRunStatus.COMPLETED,
    });
  });

  it('does not rewrite or duplicate an audit when classification and candidates are unchanged', async () => {
    const unchanged = item({
      standardCategoryId: 14,
      productTypeId: 24,
      productTypeStatus: ProductTypeStatus.CLASSIFIED,
      classificationSource: ClassificationSource.STANDARD_DICTIONARY,
      classificationConfidence: ClassificationConfidence.HIGH,
    });
    repositoryMocks.findItemForProductClassificationReclassificationInTx.mockResolvedValue(unchanged);

    const result = await reclassifyProductClassificationItems(1, 1, {
      statuses: [ProductTypeStatus.UNCLASSIFIED],
      limit: 100,
    });

    expect(receiptRepositoryMocks.updateItemCategoryInTx).not.toHaveBeenCalled();
    expect(repositoryMocks.createProductClassificationReclassificationItemAuditInTx).not.toHaveBeenCalled();
    expect(result).toMatchObject({ updatedCount: 0, unchangedCount: 1, failedCount: 0 });
  });

  it('does not update a concurrently manual-classified item', async () => {
    repositoryMocks.findItemForProductClassificationReclassificationInTx.mockResolvedValue(
      item({ productTypeStatus: ProductTypeStatus.CLASSIFIED, classificationSource: ClassificationSource.MANUAL })
    );

    const result = await reclassifyProductClassificationItems(1, 1, {
      statuses: [ProductTypeStatus.UNCLASSIFIED, ProductTypeStatus.NEEDS_REVIEW],
      limit: 100,
    });

    expect(receiptRepositoryMocks.updateItemCategoryInTx).not.toHaveBeenCalled();
    expect(result).toMatchObject({ updatedCount: 0, unchangedCount: 1, failedCount: 0 });
  });

  it('records an item failure and advances without repeating the item', async () => {
    repositoryMocks.findItemForProductClassificationReclassificationInTx
      .mockRejectedValueOnce(new Error('database timeout'))
      .mockResolvedValueOnce(item());

    const result = await reclassifyProductClassificationItems(1, 1, {
      statuses: [ProductTypeStatus.UNCLASSIFIED],
      limit: 100,
    });
    expect(repositoryMocks.createProductClassificationReclassificationItemAuditInTx).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ outcome: ProductClassificationReclassificationItemOutcome.FAILED }));
    expect(result).toMatchObject({ failedCount: 1, status: ProductClassificationReclassificationRunStatus.PARTIAL_FAILURE });
  });
});
