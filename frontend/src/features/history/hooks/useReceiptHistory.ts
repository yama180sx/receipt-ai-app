import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { categoryApi, receiptApi } from '../../../api';
import type { ApiSuccessResponse } from '../../../api/generated';
import { useIsWideLayout } from '../../../hooks/useIsWideLayout';
import type { CategorySummary, ReceiptDetail } from '../../../types/receipt';
import type { FamilyMemberSummary } from '../../../types/settlement';
import { showApiErrorAlert } from '../../../utils/apiError';
import { getCurrentYearMonth, getRecentYearMonths, useMonthSelectOptions } from '../../../utils/monthSelectOptions';
import { resolveReceiptTarget } from '../utils/resolveReceiptTarget';
import {
  appendReceiptHistoryPage,
  canLoadMore,
  replaceReceiptHistoryPage,
  type ReceiptHistoryPaginationState,
} from '../utils/receiptHistoryPagination';

type UseReceiptHistoryOptions = {
  currentMemberId: number;
  initialReceiptId?: number;
  initialMonth?: string;
};

/**
 * API client は成功 envelope を返す契約だが、実行環境で値が欠落した場合にも
 * 画面側で `undefined.success` とせず、失敗した取得先を明示する。
 */
function requireHistoryResponse<T>(
  endpoint: string,
  response: ApiSuccessResponse<T> | null | undefined
): ApiSuccessResponse<T> {
  if (!response) {
    throw new Error(`${endpoint} の応答を取得できませんでした。`);
  }
  return response;
}

export function useReceiptHistory({ currentMemberId, initialReceiptId, initialMonth }: UseReceiptHistoryOptions) {
  const isWide = useIsWideLayout();

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState(false);
  const [targetError, setTargetError] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [categoryError, setCategoryError] = useState(false);
  const [memberError, setMemberError] = useState(false);
  const [receipts, setReceipts] = useState<ReceiptDetail[]>([]);
  const [pagination, setPagination] = useState<ReceiptHistoryPaginationState>({
    items: [],
    nextCursor: null,
    hasNext: false,
  });
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [members, setMembers] = useState<FamilyMemberSummary[]>([]);
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptDetail | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(() => initialReceiptId ? '' : initialMonth ?? getCurrentYearMonth());
  const [selectedMember, setSelectedMember] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const receiptRequestIdRef = useRef(0);
  const pendingReceiptId = useRef(initialReceiptId);

  const months = useMemo(() => {
    const recent = getRecentYearMonths(6);
    return initialMonth && !recent.includes(initialMonth) ? [...recent, initialMonth].sort().reverse() : recent;
  }, [initialMonth]);
  const monthSelectOptions = useMonthSelectOptions(months, isWide);
  const memberSelectOptions = useMemo(
    () =>
      members.map((m) => ({
        label: m.id === currentMemberId ? `自分 (${m.name})` : m.name,
        value: m.id.toString(),
      })),
    [members, currentMemberId]
  );

  const API_URL = process.env.EXPO_PUBLIC_API_URL || '';
  const baseUrl = API_URL.replace(/\/api\/?$/, '');

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const fetchCategories = useCallback(async () => {
    try {
      const { data } = requireHistoryResponse('/categories', await categoryApi.listCategories());
      setCategories(data);
      setCategoryError(false);
    } catch (err) {
      setCategoryError(true);
      showApiErrorAlert('エラー', err, 'カテゴリーの取得に失敗しました。');
    }
  }, []);

  const fetchMembers = useCallback(async () => {
    try {
      const { data } = requireHistoryResponse('/family-groups/members', await receiptApi.getFamilyMembers());
      setMembers(data);
      setMemberError(false);
    } catch (err) {
      setMemberError(true);
      showApiErrorAlert('エラー', err, '世帯メンバーの取得に失敗しました。');
    }
  }, []);

  const getListParams = useCallback((cursor?: string) => ({
    ...(selectedMonth ? { month: selectedMonth } : {}),
    memberId: selectedMember,
    ...(debouncedSearchQuery ? { q: debouncedSearchQuery } : {}),
    ...(cursor ? { cursor } : {}),
  }), [selectedMonth, selectedMember, debouncedSearchQuery]);

  const fetchReceipts = useCallback(async (clearSelection = false) => {
    const requestId = ++receiptRequestIdRef.current;
    try {
      setLoading(true);
      setLoadingMore(false);
      setListError(false);
      setLoadMoreError(false);
      if (clearSelection) {
        setReceipts([]);
        setPagination({ items: [], nextCursor: null, hasNext: false });
        setSelectedReceipt(null);
      }
      const res = requireHistoryResponse('/receipts', await receiptApi.listReceipts(getListParams()));
      if (requestId !== receiptRequestIdRef.current) return;
      const targetId = pendingReceiptId.current ?? (!clearSelection ? selectedReceipt?.id : undefined);
      const { target, failed } = await resolveReceiptTarget(res.data.items, targetId, async (id) => (await receiptApi.getReceipt(id)).data);
      if (requestId !== receiptRequestIdRef.current) return;
      pendingReceiptId.current = failed ? targetId : undefined;
      setTargetError(failed);
      const nextPage = replaceReceiptHistoryPage(res.data);
      setReceipts(nextPage.items);
      setPagination(nextPage);

      if (target) {
        setSelectedReceipt(target);
      } else if (!failed && isWide && nextPage.items.length > 0) {
        setSelectedReceipt(nextPage.items[0]);
      }
    } catch (err) {
      if (requestId === receiptRequestIdRef.current) {
        setListError(true);
      }
    } finally {
      if (requestId === receiptRequestIdRef.current) setLoading(false);
    }
  }, [getListParams, isWide, selectedReceipt]);

  const clearTargetError = useCallback(() => {
    pendingReceiptId.current = undefined;
    setTargetError(false);
  }, []);

  const loadMore = useCallback(async () => {
    const cursor = pagination.nextCursor;
    if (loadingMore || !pagination.hasNext || !cursor) return;

    const requestId = ++receiptRequestIdRef.current;
    try {
      setLoadingMore(true);
      setLoadMoreError(false);
      const res = requireHistoryResponse('/receipts', await receiptApi.listReceipts(getListParams(cursor)));
      if (requestId !== receiptRequestIdRef.current) return;
      const nextPage = appendReceiptHistoryPage(pagination, res.data);
      setReceipts(nextPage.items);
      setPagination(nextPage);
    } catch (err) {
      if (requestId === receiptRequestIdRef.current) {
        setLoadMoreError(true);
      }
    } finally {
      if (requestId === receiptRequestIdRef.current) setLoadingMore(false);
    }
  }, [getListParams, loadingMore, pagination]);

  useEffect(() => {
    fetchCategories();
    fetchMembers();
  }, [fetchCategories, fetchMembers]);

  useEffect(() => {
    void fetchReceipts(true);
  }, [selectedMonth, selectedMember, debouncedSearchQuery]);

  const handleCategoryChange = async (itemId: number, categoryId: number | null) => {
    if (!categoryId) return;
    try {
      const response = requireHistoryResponse(
        `/receipts/items/${itemId}`,
        await receiptApi.updateItemCategory(itemId, Number(categoryId))
      );
      const updatedItem = response.data;
      const mapper = (r: ReceiptDetail): ReceiptDetail => ({
        ...r,
        items: r.items.map((item) =>
          item.id === itemId
            ? { ...item, categoryId: updatedItem.categoryId, category: updatedItem.category }
            : item
        ),
      });

      setReceipts((prev) => prev.map(mapper));
      if (selectedReceipt) setSelectedReceipt((prev) => (prev ? mapper(prev) : null));
    } catch (err) {
      showApiErrorAlert('エラー', err, 'カテゴリーの更新に失敗しました。');
    }
  };

  return {
    isWide,
    loading,
    loadingMore,
    listError,
    targetError,
    clearTargetError,
    loadMoreError,
    categoryError,
    memberError,
    fetchCategories,
    fetchMembers,
    receipts,
    summary: pagination.summary,
    hasNext: canLoadMore(pagination),
    categories,
    members,
    selectedReceipt,
    setSelectedReceipt,
    selectedMonth,
    setSelectedMonth,
    selectedMember,
    setSelectedMember,
    searchQuery,
    setSearchQuery,
    monthSelectOptions,
    memberSelectOptions,
    baseUrl,
    fetchReceipts,
    loadMore,
    handleCategoryChange,
  };
}
