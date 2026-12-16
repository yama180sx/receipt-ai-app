import { useEffect, useState } from 'react';
import { startRouteDataLoad } from '../utils/routeDataLoader';

type RouteDataState<T> = { loading: boolean; data: T | null; failed: boolean };

/** 画面の入口でデータを取得し、失敗と画面切替後の古い応答を扱う。 */
export function useRouteData<T>(load: () => Promise<T | null>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ load: typeof load; state: RouteDataState<T> } | null>(null);

  useEffect(() => {
    setResult({ load, state: { loading: true, data: null, failed: false } });
    return startRouteDataLoad(load, (outcome) => setResult({ load, state: { loading: false, ...outcome } }));
  }, [load, attempt]);

  const state = result?.load === load ? result.state : { loading: true, data: null, failed: false };
  return { ...state, retry: () => setAttempt((value) => value + 1) };
}
