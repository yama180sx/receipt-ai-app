type RouteDataResult<T> = { data: T | null; failed: boolean };

/** 画面を離れた後に完了した取得結果は反映しない。 */
export function startRouteDataLoad<T>(load: () => Promise<T | null>, onComplete: (result: RouteDataResult<T>) => void) {
  let active = true;
  void Promise.resolve().then(() => active ? load() : null).then((data) => {
    if (active) onComplete({ data, failed: data === null });
  }, () => {
    if (active) onComplete({ data: null, failed: true });
  });
  return () => { active = false; };
}
