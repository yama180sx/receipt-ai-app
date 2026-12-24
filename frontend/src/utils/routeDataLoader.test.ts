import { describe, expect, it, vi } from 'vitest';
import { startRouteDataLoad } from './routeDataLoader';

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('画面の初期データ取得', () => {
  it('取得結果と、データがない場合を区別する', async () => {
    const complete = vi.fn();
    startRouteDataLoad(async () => ({ id: 1 }), complete);
    await flush();
    expect(complete).toHaveBeenCalledWith({ data: { id: 1 }, failed: false });
    startRouteDataLoad(async () => null, complete);
    await flush();
    expect(complete).toHaveBeenLastCalledWith({ data: null, failed: true });
  });

  it('通信失敗を失敗状態にし、再試行で復旧できる', async () => {
    const complete = vi.fn();
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('ok');
    startRouteDataLoad(load, complete);
    await flush();
    expect(complete).toHaveBeenLastCalledWith({ data: null, failed: true });
    startRouteDataLoad(load, complete);
    await flush();
    expect(complete).toHaveBeenLastCalledWith({ data: 'ok', failed: false });
  });

  it('画面を離れた後の結果やエラーを反映しない', async () => {
    const complete = vi.fn();
    let resolve!: (value: string) => void;
    const cancel = startRouteDataLoad(() => new Promise<string>((done) => { resolve = done; }), complete);
    await flush();
    cancel();
    resolve('old');
    await flush();
    expect(complete).not.toHaveBeenCalled();
    const cancelError = startRouteDataLoad(async () => { throw new Error('offline'); }, complete);
    cancelError();
    await flush();
    expect(complete).not.toHaveBeenCalled();
  });

  it('開始前に画面を離れたときは取得処理を実行しない', async () => {
    const load = vi.fn().mockResolvedValue('data');
    const cancel = startRouteDataLoad(load, vi.fn());
    cancel();
    await flush();
    expect(load).not.toHaveBeenCalled();
  });
});
