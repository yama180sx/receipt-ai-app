import React, { useSyncExternalStore } from 'react';
import { AppButton, AppModal } from '../../../components/ui';
import {
  getDiscardRequest,
  resolveDiscardRequest,
  subscribeToDiscardRequest,
} from '../../../utils/unsavedChangesRegistry';

/** Webの画面内遷移では、ブラウザーの見出しに代えて編集中の画面名を表示する。 */
export function UnsavedChangesDialog() {
  const request = useSyncExternalStore(subscribeToDiscardRequest, getDiscardRequest, () => null);
  if (!request) return null;
  const cancel = () => resolveDiscardRequest(false);
  return (
    <AppModal
      visible
      title={request.screenName}
      description={'変更を破棄しますか？\n保存していない変更が失われます。'}
      onRequestClose={cancel}
      footer={
        <>
          <AppButton title="編集を続ける" onPress={cancel} />
          <AppButton title="破棄する" variant="dangerFilled" onPress={() => resolveDiscardRequest(true)} />
        </>
      }
    />
  );
}
