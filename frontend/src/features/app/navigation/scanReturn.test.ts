import React from 'react';
import { createRequire } from 'node:module';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ScanRoute from '../../../../app/(app)/scan/[jobId]';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};
const { router, scan, refresh } = vi.hoisted(() => ({
  router: { back: vi.fn(), canGoBack: vi.fn(), replace: vi.fn() },
  scan: { onSuccess: undefined as (() => void) | undefined, onCancel: undefined as (() => void) | undefined },
  refresh: vi.fn(),
}));

vi.mock('expo-router', () => ({
  useRouter: () => router,
  useLocalSearchParams: () => ({ jobId: '1', returnTo: 'tray' }),
}));
vi.mock('../contexts/AppSessionContext', () => ({ useAppSessionContext: () => ({ categories: [] }) }));
vi.mock('../../../contexts/ReceiptTrayContext', () => ({ useReceiptTray: () => ({ refresh }) }));
vi.mock('../components/AppScreenShell', () => ({ AppScreenShell: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('../../../hooks/useRouteData', () => ({ useRouteData: () => ({ data: {} }) }));
vi.mock('../../../utils/receiptJobActions', () => ({ fetchReceiptScanInitialData: vi.fn() }));
vi.mock('../../../components/RouteLoadState', () => ({ RouteLoadState: () => null }));
vi.mock('../../../screens/ReceiptScanScreen', () => ({
  ReceiptScanScreen: ({ onSuccess, onCancel }: { onSuccess: () => void; onCancel: () => void }) => {
    scan.onSuccess = onSuccess;
    scan.onCancel = onCancel;
    return null;
  },
}));

describe('returning from receipt review', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    router.canGoBack.mockReturnValue(true);
    renderToStaticMarkup(React.createElement(ScanRoute));
  });

  it('pops each review after saving without adding a second tray entry', () => {
    scan.onSuccess?.();
    renderToStaticMarkup(React.createElement(ScanRoute));
    scan.onSuccess?.();
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(router.back).toHaveBeenCalledTimes(2);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('returns to the tray when the review was opened directly', () => {
    router.canGoBack.mockReturnValue(false);
    scan.onCancel?.();
    expect(router.replace).toHaveBeenCalledWith('/tray');
  });
});
