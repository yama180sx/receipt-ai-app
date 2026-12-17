import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  candidates: vi.fn(),
  remove: vi.fn(),
  audit: vi.fn(),
  setting: vi.fn(),
  usage: vi.fn(),
}));

vi.mock('../../repositories/globalAiBudgetRepository', () => ({
  addGlobalAiBudgetManager: vi.fn(),
  createGlobalAiBudgetAudit: mocks.audit,
  findEligibleGlobalAiBudgetManagerMember: vi.fn(),
  findGlobalAiBudgetSetting: mocks.setting,
  listGlobalAiBudgetManagerCandidates: mocks.candidates,
  listGlobalAiBudgetManagers: vi.fn(),
  removeGlobalAiBudgetManager: mocks.remove,
  resumeGlobalAiBudget: vi.fn(),
  upsertGlobalAiBudgetSetting: vi.fn(),
}));
vi.mock('./globalAiCostService', () => ({ getGlobalAiCostStats: mocks.usage }));
vi.mock('./aiBudgetNotificationService', () => ({ createTestNotifications: vi.fn(), validNotificationEmail: vi.fn() }));
vi.mock('../../repositories/aiBudgetNotificationRepository', () => ({ listNotificationDeliveries: vi.fn() }));

import { getGlobalAiBudgetManagerCandidates, getGlobalAiBudgetOverview, removeAiBudgetManager } from './globalAiBudgetAdminService';

describe('全体AI予算管理者の運用サービス', () => {
  it('returns the server budget month with usage and settings', async () => {
    mocks.setting.mockResolvedValue({ isEnabled: true });
    mocks.usage.mockResolvedValue([{ month: '2026-01', estimatedCostJpy: 1.5 }]);
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T07:59:59Z'));
      await expect(getGlobalAiBudgetOverview()).resolves.toEqual({
        setting: { isEnabled: true }, usage: [{ month: '2026-01', estimatedCostJpy: 1.5 }], currentMonth: '2025-12',
      });
    } finally { vi.useRealTimers(); }
  });
  it('候補一覧はリポジトリの最小情報をそのまま返す', async () => {
    mocks.candidates.mockResolvedValue([{ id: 2, name: 'candidate' }]);
    await expect(getGlobalAiBudgetManagerCandidates()).resolves.toEqual([{ id: 2, name: 'candidate' }]);
  });

  it('最後の有効な管理者と未登録者の削除を区別して拒否する', async () => {
    mocks.remove.mockResolvedValueOnce('last_effective_manager');
    await expect(removeAiBudgetManager(1, 2, 'handover')).rejects.toMatchObject({ statusCode: 409 });
    mocks.remove.mockResolvedValueOnce('not_found');
    await expect(removeAiBudgetManager(1, 2, 'handover')).rejects.toMatchObject({ statusCode: 404 });
  });
});
