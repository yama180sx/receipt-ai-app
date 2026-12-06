import type { Job } from 'bullmq';
import type { Category, ItemSplit, ProductType } from '#prisma';
import { Prisma } from '#prisma';
import type {
  CategorySummary,
  ClassificationConfidence,
  ClassificationSource,
  FamilyMemberSummary,
  ItemSplitSummary,
  ReceiptDetail,
  ReceiptItemDetail,
  ReceiptJobListItem,
  ReceiptJobStatus,
  ProductTypeStatus,
  ProductClassificationReviewItem,
  ProductTypeSummary,
  UploadJobResponse,
} from '../types/apiSchemas';
import {
  receiptWithItemsCategory,
  receiptWithItemsCategorySplits,
} from '../repositories/receipt/receiptIncludes';
import { checkDuplicateReceipt } from '../services/duplicateReceiptService';
import { getReceiptManualRetryInfo } from '../config/receiptRetryPolicy';

export type ReceiptWithItemsCategorySplits = Prisma.ReceiptGetPayload<{
  include: typeof receiptWithItemsCategorySplits;
}>;

export type ReceiptWithItemsCategory = Prisma.ReceiptGetPayload<{
  include: typeof receiptWithItemsCategory;
}>;

export type ReceiptItemWithCategory = Prisma.ItemGetPayload<{
  include: { category: true; productType: true };
}>;

export type ReceiptItemWithCategorySplits = Prisma.ItemGetPayload<{
  include: { category: true; productType: true; splits: true };
}>;

type ReceiptItemForDetail = {
  id: number;
  name: string;
  price: number;
  quantity: number;
  categoryId: number | null;
  standardCategoryId: number | null;
  productTypeId: number | null;
  productTypeStatus: string;
  classificationSource: string | null;
  classificationConfidence: string | null;
  category?: Category | null;
  productType?: ProductType | null;
  splits?: ItemSplit[];
};

type ReceiptForDetail = {
  id: number;
  storeName: string;
  storePhoneNumber?: string | null;
  date: Date | string | null;
  totalAmount: number;
  taxAmount: number | null;
  imagePath: string | null;
  memberId: number;
  familyGroupId: number;
  items: ReceiptItemForDetail[];
};

type AnalyzeJobReturn = {
  parsedData?: {
    storeName?: string;
    purchaseDate?: string;
    totalAmount?: number;
    taxAmount?: number;
    items?: unknown[];
  };
  imagePath?: string;
  validation?: { isSuspicious: boolean; warnings: string[] };
};

function toIsoDateString(date: Date | string | null | undefined): string | undefined {
  if (date == null) return undefined;
  if (date instanceof Date) return date.toISOString();
  return String(date);
}

export function mapCategoryToSummary(category: Category | null | undefined): CategorySummary | null {
  if (!category) return null;
  return {
    id: category.id,
    name: category.name,
    color: category.color,
  };
}

export function mapCategoriesToSummary(categories: Category[]): CategorySummary[] {
  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    color: category.color,
  }));
}

export function mapProductTypeToSummary(
  productType: ProductType | null | undefined
): ProductTypeSummary | null {
  if (!productType) return null;
  return {
    id: productType.id,
    code: productType.code,
    name: productType.name,
    standardCategoryId: productType.standardCategoryId,
  };
}

function toApiEnum<T extends string>(value: T | null | undefined): Lowercase<T> | null {
  return value ? (value.toLowerCase() as Lowercase<T>) : null;
}

export function mapItemSplitToSummary(split: ItemSplit): ItemSplitSummary {
  return {
    id: split.id,
    itemId: split.itemId,
    familyMemberId: split.familyMemberId,
    amount: split.amount,
  };
}

export function mapItemSplitsToSummary(splits: ItemSplit[]): ItemSplitSummary[] {
  return splits.map(mapItemSplitToSummary);
}

export function mapReceiptItemToDetail(
  item: ReceiptItemForDetail
): ReceiptItemDetail {
  const splits = 'splits' in item && Array.isArray(item.splits) ? item.splits : undefined;
  return {
    id: item.id,
    name: item.name,
    price: item.price,
    quantity: item.quantity,
    categoryId: item.categoryId,
    category: mapCategoryToSummary(item.category),
    standardCategoryId: item.standardCategoryId,
    productTypeId: item.productTypeId,
    productType: mapProductTypeToSummary(item.productType),
    productTypeStatus: toApiEnum(item.productTypeStatus) as ProductTypeStatus,
    classificationSource: toApiEnum(item.classificationSource) as ClassificationSource | null,
    classificationConfidence: toApiEnum(item.classificationConfidence) as ClassificationConfidence | null,
    splits: splits ? mapItemSplitsToSummary(splits) : undefined,
  };
}

export function mapReceiptToDetail(
  receipt: ReceiptForDetail | null | undefined
): ReceiptDetail | null {
  if (!receipt) return null;

  return {
    id: receipt.id,
    storeName: receipt.storeName,
    storePhoneNumber: receipt.storePhoneNumber ?? null,
    date: toIsoDateString(receipt.date),
    totalAmount: receipt.totalAmount,
    taxAmount: receipt.taxAmount ?? undefined,
    imagePath: receipt.imagePath,
    memberId: receipt.memberId,
    familyGroupId: receipt.familyGroupId,
    items: receipt.items.map(mapReceiptItemToDetail),
  };
}

export function mapReceiptList(
  receipts: ReceiptForDetail[]
): ReceiptDetail[] {
  return receipts.map((receipt) => mapReceiptToDetail(receipt)!);
}

export function mapProductClassificationReviewItems(
  items: Array<ReceiptItemForDetail & { receipt: { id: number; date: Date | string | null; storeName: string } }>
): ProductClassificationReviewItem[] {
  return items.map((item) => ({
    item: mapReceiptItemToDetail(item),
    receiptId: item.receipt.id,
    receiptDate: toIsoDateString(item.receipt.date) ?? null,
    storeName: item.receipt.storeName,
  }));
}

export function mapFamilyMemberToSummary(member: { id: number; name: string }): FamilyMemberSummary {
  return { id: member.id, name: member.name };
}

export function mapFamilyMembersToSummary(
  members: Array<{ id: number; name: string }>
): FamilyMemberSummary[] {
  return members.map(mapFamilyMemberToSummary);
}

export function mapUploadJobResponse(
  jobId?: string | number,
  status?: UploadJobResponse['status'],
  existingReceiptId?: number
): UploadJobResponse {
  return {
    ...(jobId === undefined ? {} : { jobId: String(jobId) }),
    ...(status === undefined ? {} : { status }),
    ...(existingReceiptId === undefined ? {} : { existingReceiptId }),
  };
}

export function mapItemSplitsUpdateResult(
  result: ItemSplit[] | { message: string }
): ItemSplitSummary[] | { message: string } {
  if (Array.isArray(result)) {
    return mapItemSplitsToSummary(result);
  }
  return result;
}

function summarizeParsedData(parsedData: AnalyzeJobReturn['parsedData']) {
  if (!parsedData) return undefined;
  return {
    storeName: String(parsedData.storeName ?? ''),
    purchaseDate: String(parsedData.purchaseDate ?? ''),
    totalAmount: Math.round(Number(parsedData.totalAmount ?? 0)),
    taxAmount: parsedData.taxAmount != null ? Number(parsedData.taxAmount) : undefined,
    itemCount: Array.isArray(parsedData.items) ? parsedData.items.length : 0,
  };
}

export function mapJobToStatus(job: Job, state: string): ReceiptJobStatus {
  return {
    id: String(job.id),
    state,
    result:
      job.returnvalue && typeof job.returnvalue === 'object'
        ? (job.returnvalue as Record<string, unknown>)
        : undefined,
    error: job.failedReason ?? undefined,
  };
}

export function applyDuplicateFlagsToJobStatus(
  payload: ReceiptJobStatus,
  flags: { duplicateSuspected: boolean; existingReceiptId?: number | null }
): ReceiptJobStatus {
  return {
    ...payload,
    duplicateSuspected: flags.duplicateSuspected,
    existingReceiptId: flags.existingReceiptId ?? null,
  };
}

export async function mapReceiptJobToListItem(
  job: Job,
  familyGroupId: number
): Promise<ReceiptJobListItem> {
  const state = await job.getState();
  const imagePath =
    typeof job.data?.imagePath === 'string'
      ? job.data.imagePath.replace(/\\/g, '/')
      : null;

  const base: ReceiptJobListItem = {
    id: String(job.id),
    state,
    imagePath,
    createdAt: job.timestamp,
    failedReason: state === 'failed' ? job.failedReason ?? null : undefined,
    retry: state === 'failed'
      ? getReceiptManualRetryInfo({
          state,
          imagePath,
          failureCode: typeof job.data?.failureCode === 'string' ? job.data.failureCode : null,
          failedReason: job.failedReason,
          manualRetryCount: job.data?.manualRetryCount,
          failedAt: job.finishedOn ?? job.timestamp,
        })
      : undefined,
  };

  if (state !== 'completed' || !job.returnvalue) {
    return base;
  }

  const result = job.returnvalue as AnalyzeJobReturn;
  const parsedData = result.parsedData;
  const validation = result.validation;

  const duplicate = parsedData
    ? await checkDuplicateReceipt(
        familyGroupId,
        parsedData,
        result.imagePath ?? imagePath
      )
    : { duplicateSuspected: false };

  return {
    ...base,
    parsedData: summarizeParsedData(parsedData),
    validation: validation
      ? {
          isSuspicious: Boolean(validation.isSuspicious),
          warnings: validation.warnings ?? [],
        }
      : undefined,
    duplicateSuspected: duplicate.duplicateSuspected,
    existingReceiptId: duplicate.existingReceiptId,
  };
}
