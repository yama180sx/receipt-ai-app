import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { adminApi, type PromptTemplate } from '../../../api';
import { getApiErrorMessage } from '../../../utils/apiError';
import { showAlert } from '../../../utils/alertMessage';
import { showConfirmDialog } from '../../../utils/confirmDialog';

type ReceiptPromptKey = 'RECEIPT_ANALYSIS' | 'RECEIPT_ANALYSIS_REPAIR';

export type PromptEditorFormState = {
  name: string;
  description: string;
  systemPrompt: string;
  domainHints: string;
};

function isDomainHints(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const emptyForm = (): PromptEditorFormState => ({
  name: '',
  description: '',
  systemPrompt: '',
  domainHints: '',
});

export function usePromptEditor() {
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [selectedKey, setSelectedKey] = useState<ReceiptPromptKey>('RECEIPT_ANALYSIS');
  const [editingTemplate, setEditingTemplate] = useState<PromptTemplate | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [form, setForm] = useState<PromptEditorFormState>(emptyForm);
  const [savedForm, setSavedForm] = useState<PromptEditorFormState>(emptyForm());
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const mutationRef = useRef(false);

  const isFormVisible = editingTemplate !== null || isCreatingNew;
  const isDirty = useMemo(() => isFormVisible && JSON.stringify(form) !== JSON.stringify(savedForm), [form, isFormVisible, savedForm]);

  const fetchPrompts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await adminApi.listPrompts();
      setTemplates(response.data ?? []);
      setLoadError(null);
    } catch (err: unknown) {
      setLoadError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPrompts();
  }, [fetchPrompts]);

  const handleActivate = useCallback(
    async (id: number) => {
      if (mutationRef.current) return;
      mutationRef.current = true; setIsMutating(true);
      try {
        await adminApi.activatePrompt(id);
        await fetchPrompts();
      } catch (err: unknown) {
        showAlert('エラー', getApiErrorMessage(err, 'デフォルトの切り替えに失敗しました。'));
      } finally {
        mutationRef.current = false; setIsMutating(false);
      }
    },
    [fetchPrompts]
  );

  const handleDelete = useCallback(
    (id: number) => {
      const executeDelete = async () => {
        if (mutationRef.current) return;
        mutationRef.current = true; setIsMutating(true);
        try {
          await adminApi.deletePrompt(id);
          await fetchPrompts();
        } catch (err: unknown) {
          showAlert('エラー', getApiErrorMessage(err, '削除に失敗しました。'));
        } finally {
          mutationRef.current = false; setIsMutating(false);
        }
      };

      showConfirmDialog('削除確認', '本当にこのプロンプトを削除しますか？', [
        { text: 'キャンセル', style: 'cancel' },
        { text: '削除', style: 'destructive', onPress: executeDelete },
      ]);
    },
    [fetchPrompts]
  );

  const openEditForm = useCallback((template: PromptTemplate) => {
    setEditingTemplate(template);
    setIsCreatingNew(false);
    const nextForm = {
      name: template.name || '',
      description: template.description || '',
      systemPrompt: template.systemPrompt,
      domainHints: template.domainHints
        ? JSON.stringify(template.domainHints, null, 2)
        : '',
    };
    setForm(nextForm);
    setSavedForm(nextForm);
  }, []);

  const openCreateForm = useCallback(() => {
    setEditingTemplate(null);
    setIsCreatingNew(true);
    const nextForm = {
      ...emptyForm(),
      name: '新規プロンプト',
    };
    setForm(nextForm);
    setSavedForm(nextForm);
  }, []);

  const cancelForm = useCallback(() => {
    setEditingTemplate(null);
    setIsCreatingNew(false);
    setError(null);
  }, []);

  const updateFormField = useCallback(
    <K extends keyof PromptEditorFormState>(key: K, value: PromptEditorFormState[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleSave = useCallback(async (mode: 'activate' | 'draft' | 'overwrite' = 'activate') => {
    if (mutationRef.current) return;
    if (!form.systemPrompt.trim() || !form.name.trim()) {
      showAlert('入力エラー', '名前とシステムプロンプトは必須です。');
      return;
    }

    let parsedHints: Record<string, unknown> | null = null;
    if (form.domainHints.trim()) {
      try {
        const parsed = JSON.parse(form.domainHints) as unknown;
        if (!isDomainHints(parsed)) {
          showAlert('JSONエラー', 'Domain Hints はJSONオブジェクトで指定してください。');
          return;
        }
        parsedHints = parsed;
      } catch {
        showAlert('JSONエラー', 'Domain Hints の JSON 形式が不正です。');
        return;
      }
    }

    mutationRef.current = true; setIsSaving(true);
    setError(null);

    try {
      if (mode !== 'overwrite') {
        await adminApi.createPrompt({
          key: selectedKey,
          name: form.name,
          description: form.description,
          systemPrompt: form.systemPrompt,
          domainHints: parsedHints,
          isActive: mode === 'activate',
        });
        showAlert('保存完了', mode === 'activate' ? '新しい版を保存して使用中にしました。' : '下書きとして保存しました。');
      } else if (editingTemplate?.id) {
        await adminApi.updatePrompt(editingTemplate.id, {
          name: form.name,
          description: form.description,
          systemPrompt: form.systemPrompt,
          domainHints: parsedHints,
        });
        showAlert('更新完了', 'プロンプトを更新しました。');
      } else {
        throw new Error('更新対象のプロンプトIDが見つかりません。');
      }

      setEditingTemplate(null);
      setIsCreatingNew(false);
      setSavedForm(form);
      await fetchPrompts();
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, '保存に失敗しました。'));
    } finally {
      mutationRef.current = false; setIsSaving(false);
    }
  }, [editingTemplate, fetchPrompts, form, isCreatingNew, selectedKey]);

  return {
    templates: templates.filter((template) => template.key === selectedKey),
    selectedKey,
    setSelectedKey,
    form,
    isLoading,
    isSaving,
    isMutating,
    error,
    loadError,
    fetchPrompts,
    isFormVisible,
    isDirty,
    isCreatingNew,
    updateFormField,
    openEditForm,
    openCreateForm,
    cancelForm,
    handleSave,
    handleActivate,
    handleDelete,
  };
}
