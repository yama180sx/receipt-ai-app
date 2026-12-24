import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Platform } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { categoryApi } from '../../../api/categoryApi';
import { setOnUnauthorized } from '../../../utils/apiClient';
import { showAlert } from '../../../utils/alertMessage';
import { showConfirmDialog } from '../../../utils/confirmDialog';
import { createSessionExpiryRecovery } from '../../../utils/sessionExpiryRecovery';
import { authService } from '../../../services/authService';
import { authenticateWithBiometric, canUseBiometric } from '../../../services/biometricService';
import type { LoginResult, StoredSession } from '../../../types/auth';
import type { CategorySummary } from '../../../types/receipt';

export function useAppSession() {
  const [isReady, setIsReady] = useState(false);
  const [userToken, setUserToken] = useState<string | null>(null);
  const [currentMemberId, setCurrentMemberId] = useState<number | null>(null);
  const [currentMemberName, setCurrentMemberName] = useState<string | null>(null);
  const [currentFamilyGroupName, setCurrentFamilyGroupName] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [pendingSession, setPendingSession] = useState<StoredSession | null>(null);
  const [biometricLockActive, setBiometricLockActive] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [categories, setCategories] = useState<CategorySummary[]>([]);

  const applySession = useCallback((session: StoredSession) => {
    setUserToken(session.token);
    setCurrentMemberId(session.memberId);
    setCurrentMemberName(session.memberName);
    setCurrentFamilyGroupName(session.familyGroupName || null);
    setCurrentUserRole(session.role);
  }, []);

  const fetchCategoriesForSession = useCallback(async () => {
    try {
      const catRes = await categoryApi.listCategories();
      if (catRes.success) {
        setCategories(catRes.data);
      }
    } catch (catErr) {
      console.error('起動時のカテゴリマスタ先行取得失敗:', catErr);
    }
  }, []);

  /**
   * 保持済みのセッションを保護 API で検証する。
   *
   * 起動時に先にセッションを画面へ反映すると、失効済み JWT でも一瞬だけ
   * 保護画面が表示され、各画面の初期 API 呼び出しがエラーになる。そのため
   * 検証が完了するまでセッション状態は更新しない。
   */
  const validateStoredSession = useCallback(async (): Promise<CategorySummary[]> => {
    const catRes = await categoryApi.listCategories();
    if (!catRes.success) {
      throw new Error('保存済みセッションの検証に失敗しました');
    }
    return catRes.data;
  }, []);

  const clearSessionState = useCallback(() => {
    setUserToken(null);
    setCurrentMemberId(null);
    setCurrentMemberName(null);
    setCurrentFamilyGroupName(null);
    setCurrentUserRole(null);
    setPendingSession(null);
    setBiometricLockActive(false);
    setBiometricEnabled(false);
    setCategories([]);
  }, []);

  const handleLogout = useCallback(async () => {
    await authService.logout();
    clearSessionState();
  }, [clearSessionState]);

  const sessionExpiryRecovery = useMemo(
    () =>
      createSessionExpiryRecovery({
        clearInMemorySession: clearSessionState,
        clearPersistedSession: () => authService.logout(),
        notifyUser: () => {
          showAlert('セッション切れ', 'セッションが無効になったため、再度ログインしてください。');
        },
      }),
    [clearSessionState]
  );

  useEffect(() => {
    const initializeApp = async () => {
      try {
        const [session, bioEnabled] = await Promise.all([
          authService.loadSession(),
          authService.isBiometricEnabled(),
        ]);

        setBiometricEnabled(bioEnabled);

        if (session) {
          const needsBiometricLock = bioEnabled && Platform.OS !== 'web';
          if (needsBiometricLock) {
            setPendingSession(session);
            setBiometricLockActive(true);
          } else {
            try {
              const initialCategories = await validateStoredSession();
              setCategories(initialCategories);
              applySession(session);
            } catch (sessionError) {
              // 期限切れや署名変更後のJWTは、保護画面を表示せずログインからやり直す。
              console.warn('保存済みセッションを破棄します:', sessionError);
              await authService.logout();
            }
          }
        }
      } catch (e) {
        console.error('初期化失敗', e);
      } finally {
        setIsReady(true);
        await SplashScreen.hideAsync().catch(() => {});
      }
    };
    void initializeApp();
  }, [applySession, validateStoredSession]);

  useEffect(() => {
    setOnUnauthorized(sessionExpiryRecovery.recover);
    return () => setOnUnauthorized(null);
  }, [sessionExpiryRecovery]);

  const promptEnableBiometric = useCallback(async () => {
    if (Platform.OS === 'web') return;
    const available = await canUseBiometric();
    if (!available) return;

    showConfirmDialog(
      '生体認証',
      '次回起動時に生体認証でロック解除しますか？',
      [
        { text: 'あとで', style: 'cancel' },
        {
          text: '有効にする',
          onPress: async () => {
            await authService.setBiometricEnabled(true);
            setBiometricEnabled(true);
          },
        },
      ]
    );
  }, []);

  const handleLoginSuccess = useCallback(
    async (result: LoginResult, context: { familyName: string; inviteCode: string }) => {
      await authService.saveSession({
        token: result.token,
        member: result.member,
        familyGroupName: context.familyName,
        inviteCode: context.inviteCode,
      });

      sessionExpiryRecovery.reset();
      applySession({
        token: result.token,
        memberId: result.member.id,
        memberName: result.member.name,
        familyGroupId: result.member.familyGroupId,
        familyGroupName: context.familyName,
        role: result.member.role,
      });
      setBiometricLockActive(false);
      setPendingSession(null);
      await fetchCategoriesForSession();
      await promptEnableBiometric();
    },
    [applySession, fetchCategoriesForSession, promptEnableBiometric, sessionExpiryRecovery]
  );

  const handleBiometricUnlock = useCallback(async () => {
    if (!pendingSession) return;
    applySession(pendingSession);
    setBiometricLockActive(false);
    setPendingSession(null);
    await fetchCategoriesForSession();
  }, [applySession, fetchCategoriesForSession, pendingSession]);

  const handleUsePasswordFromLock = useCallback(async () => {
    await authService.logout();
    clearSessionState();
  }, [clearSessionState]);

  const biometricUpdateInFlight = useRef(false);
  const [biometricUpdating, setBiometricUpdating] = useState(false);
  const updateBiometric = useCallback(async (enabled: boolean) => {
    if (biometricUpdateInFlight.current) return;
    biometricUpdateInFlight.current = true;
    setBiometricUpdating(true);
    try {
      if (enabled) {
        if (!await canUseBiometric()) {
          showAlert('生体認証を利用できません', '端末の設定で指紋や顔を登録してください。');
          return;
        }
        if (!await authenticateWithBiometric('生体認証によるロック解除を有効にします')) return;
      }
      await authService.setBiometricEnabled(enabled);
      setBiometricEnabled(enabled);
    } catch {
      showAlert('生体認証', '設定を更新できませんでした。もう一度お試しください。');
    } finally {
      biometricUpdateInFlight.current = false;
      setBiometricUpdating(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    if (!userToken) return;
    try {
      const res = await categoryApi.listCategories();
      if (res.success) {
        setCategories(res.data);
      }
    } catch (err) {
      console.error('マスタ取得失敗:', err);
    }
  }, [userToken]);

  useEffect(() => {
    if (isReady && userToken && categories.length === 0) {
      void fetchCategories();
    }
  }, [fetchCategories, isReady, userToken, categories.length]);

  return {
    isReady,
    userToken,
    currentMemberId,
    currentMemberName,
    currentFamilyGroupName,
    currentUserRole,
    pendingSession,
    biometricLockActive,
    biometricEnabled,
    categories,
    handleLoginSuccess,
    handleBiometricUnlock,
    handleUsePasswordFromLock,
    biometricUpdating,
    updateBiometric,
    handleLogout,
    fetchCategories,
  };
}
