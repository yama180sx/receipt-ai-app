import { useCallback, useEffect, useRef, useState } from 'react';
import {
  adminApi,
  type CreateProductClassificationReclassificationRunRequest,
  type ProductClassificationReclassificationRun,
} from '../../../api';
import { showAlert } from '../../../utils/alertMessage';
import { getApiErrorStatus, showApiErrorAlert } from '../../../utils/apiError';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authService } from '../../../services/authService';
import { canDiscardRejectedReclassification } from '../utils/reclassificationRecovery';

type ReclassificationStatus = 'unclassified' | 'needs_review';

const DEFAULT_STATUSES: ReclassificationStatus[] = ['unclassified', 'needs_review'];

export function useProductClassificationReclassification() {
  const [statuses, setStatuses] = useState<ReclassificationStatus[]>(DEFAULT_STATUSES);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [limit, setLimit] = useState('100');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ProductClassificationReclassificationRun | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [history, setHistory] = useState<ProductClassificationReclassificationRun[]>([]);
  const [historyError, setHistoryError] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const runningRef = useRef(false);
  const [pending, setPending] = useState<CreateProductClassificationReclassificationRunRequest | null>(null);
  const [storageKey, setStorageKey] = useState<string | null>(null);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [familyId, memberId] = await Promise.all([authService.getFamilyGroupId(), authService.getMemberId()]);
        if (!familyId || !memberId) throw new Error('Missing session');
        const key = `reclassification_pending_${familyId}_${memberId}`;
        const saved = await AsyncStorage.getItem(key);
        if (!active) return;
        setPending(saved ? JSON.parse(saved) as CreateProductClassificationReclassificationRunRequest : null);
        setStorageKey(key);
      } catch {
        if (active) setStorageError(true);
      }
    })();
    return () => { active = false; };
  }, []);
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const response = await adminApi.listProductClassificationReclassificationRuns();
      setHistory(response.data);
      setHistoryError(false);
    } catch {
      setHistoryError(true);
    } finally {
      setHistoryLoading(false);
    }
  }, []);
  useEffect(() => { void loadHistory(); }, [loadHistory]);
  const isDirty = statuses.length !== DEFAULT_STATUSES.length || DEFAULT_STATUSES.some((status) => !statuses.includes(status)) || startDate !== '' || endDate !== '' || limit !== '100';

  const toggleStatus = useCallback((status: ReclassificationStatus) => {
    setStatuses((current) =>
      current.includes(status)
        ? current.filter((value) => value !== status)
        : [...current, status]
    );
  }, []);

  const resume = useCallback(async (runId: number) => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    try {
      const response = await adminApi.resumeProductClassificationReclassificationRun(runId);
      setResult(response.data);
      if (response.data.completedAt && response.data.requestId && response.data.requestId === pending?.requestId && storageKey) {
        await AsyncStorage.removeItem(storageKey);
        setPending(null);
      }
      await loadHistory();
    } catch (error: unknown) {
      showApiErrorAlert('再分類を再開できませんでした', error, '実行履歴を更新し、もう一度お試しください。');
      await loadHistory();
    } finally {
      runningRef.current = false;
      setRunning(false);
    }
  }, [loadHistory, pending, storageKey]);

  const run = useCallback(async () => {
    if (runningRef.current || !storageKey || storageError) return;
    const parsedLimit = Number(limit);
    if (!pending && statuses.length === 0) {
      setValidationError('対象状態を1つ以上選択してください。');
      return;
    }
    if (!pending && (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 500)) {
      setValidationError('最大件数は1から500で入力してください。');
      return;
    }
    if (!pending && startDate && endDate && startDate >= endDate) {
      setValidationError('終了日は開始日より後の日付にしてください。');
      return;
    }

    const input: CreateProductClassificationReclassificationRunRequest = pending ?? {
      requestId: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2).padEnd(12, '0')}_${Math.random().toString(36).slice(2).padEnd(12, '0')}`,
      statuses,
      limit: parsedLimit,
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    };
    runningRef.current = true;
    setRunning(true);
    setValidationError(null);
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(input));
      setPending(input);
      const response = await adminApi.createProductClassificationReclassificationRun(input);
      setResult(response.data);
      if (response.data.completedAt) {
        await AsyncStorage.removeItem(storageKey);
        setPending(null);
      }
      await loadHistory();
    } catch (error: unknown) {
      setResult(null);
      const status = getApiErrorStatus(error);
      if (status === 400 || status === 401 || status === 403 || status === 409) {
        // A retry can be rejected after the original request was accepted. Keep its ID
        // across authentication and validation errors so it cannot become a new run.
        if (canDiscardRejectedReclassification(!!pending, status)) {
          await AsyncStorage.removeItem(storageKey);
          setPending(null);
        }
        showApiErrorAlert('再分類を実行できませんでした', error, '入力内容または権限を確認してください。');
      } else {
        showAlert('実行結果を確認できません', '処理が実行された可能性があります。再実行する前に実行履歴を確認してください。');
      }
      await loadHistory();
    } finally {
      runningRef.current = false;
      setRunning(false);
    }
  }, [endDate, limit, startDate, statuses, loadHistory, pending, storageKey, storageError]);

  return {
    statuses,
    toggleStatus,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    limit,
    setLimit,
    running,
    isDirty,
    result,
    validationError,
    run,
    resume,
    history, historyError, historyLoading, loadHistory,
    pending, storageReady: !!storageKey, storageError,
  };
}
