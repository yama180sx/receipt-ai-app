import { useEffect, useState } from 'react';
import { receiptApi } from '../api/receiptApi';
import type { ProductTypeSummary } from '../api/generated';

export function useProductTypes() {
  const [productTypes, setProductTypes] = useState<ProductTypeSummary[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void receiptApi.listProductTypes().then((response) => {
      if (!active) return;
      setProductTypes(response.data);
      setStatus('ready');
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [attempt]);
  return {
    productTypes,
    productTypesStatus: status,
    retryProductTypes: () => { setStatus('loading'); setAttempt((value) => value + 1); },
  };
}
