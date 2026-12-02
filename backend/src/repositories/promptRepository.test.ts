import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const tx = { $queryRaw: vi.fn(), promptTemplate: { updateMany: vi.fn(), create: vi.fn(), update: vi.fn(), aggregate: vi.fn() } };
  return { tx, transaction: vi.fn(), create: vi.fn() };
});
vi.mock('../utils/prismaClient', () => ({ prisma: { $transaction: mocks.transaction, promptTemplate: { create: mocks.create } } }));

import { activatePromptTemplateInTransaction, createPromptTemplateRecord, updatePromptTemplateRecord } from './promptRepository';

describe('prompt version activation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.mockImplementation(async (fn) => fn(mocks.tx));
    mocks.tx.promptTemplate.aggregate.mockResolvedValue({ _max: { version: 4 } });
  });

  it('creates the new active version inside the same transaction and household as deactivation', async () => {
    const input = { familyGroupId: 3, key: 'RECEIPT_ANALYSIS', systemPrompt: 'test', isActive: true, version: 1 };
    mocks.tx.promptTemplate.create.mockResolvedValue({ id: 10 });
    await expect(createPromptTemplateRecord(input)).resolves.toEqual({ id: 10 });
    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(mocks.tx.$queryRaw).toHaveBeenCalledOnce();
    expect(mocks.tx.promptTemplate.updateMany).toHaveBeenCalledWith({ where: { familyGroupId: 3, key: 'RECEIPT_ANALYSIS' }, data: { isActive: false } });
    expect(mocks.tx.promptTemplate.create).toHaveBeenCalledWith({ data: { ...input, version: 5 } });
  });

  it('does not deactivate the active version when creating an inactive draft', async () => {
    await createPromptTemplateRecord({ familyGroupId: 3, key: 'RECEIPT_ANALYSIS', systemPrompt: 'draft', isActive: false, version: 1 });
    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(mocks.tx.promptTemplate.updateMany).not.toHaveBeenCalled();
    expect(mocks.tx.promptTemplate.create).toHaveBeenCalledOnce();
  });

  it('uses the same household lock for activating an existing version', async () => {
    await activatePromptTemplateInTransaction(3, 10, 'RECEIPT_ANALYSIS');
    expect(mocks.tx.$queryRaw).toHaveBeenCalledOnce();
    expect(mocks.tx.promptTemplate.updateMany).toHaveBeenCalledWith({ where: { familyGroupId: 3, key: 'RECEIPT_ANALYSIS' }, data: { isActive: false } });
    expect(mocks.tx.promptTemplate.update).toHaveBeenCalledWith({ where: { id: 10 }, data: { isActive: true } });
  });

  it('assigns a later version on overwrite without affecting a different household', async () => {
    await updatePromptTemplateRecord(10, 3, 'RECEIPT_ANALYSIS', { systemPrompt: 'edited' });
    expect(mocks.tx.$queryRaw).toHaveBeenCalledOnce();
    expect(mocks.tx.promptTemplate.update).toHaveBeenCalledWith({ where: { id: 10, familyGroupId: 3, key: 'RECEIPT_ANALYSIS' }, data: { systemPrompt: 'edited', version: 5 } });
  });
});
