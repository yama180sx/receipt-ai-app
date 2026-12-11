# ADR-022: KAGOYA上のRecAIptをproduction環境として運用する

## Status

Accepted（Issue #996の調査後に決定。実ホストの命名・unit切替は専用移行runbookの適用後）

## Context

KAGOYA上のRecAIptは、検証用の`kagoya-validation`という論理名で作られた。ユーザーは全環境のレシートデータを初期化し、マスター類を維持した状態で、KAGOYA上の環境を本番として使う方針を決定した。DBや画像をT320 stableからコピーし直す必要はない。

`kagoya-validation`はアプリ設定、systemd、暗号化バックアップのmanifestにも含まれるため、単純な一括置換では既存APK更新やR2復旧を壊す可能性がある。

## Decision

- 論理環境の正式名を`production`とする。`KAGOYA`はホスティング事業者を示す情報であり、環境名には含めない。
- 現在のKAGOYA環境にあるDB、uploads、アカウント、マスター、暗号化R2世代を引き継ぐ。T320 stableからの再コピーやデータ初期化は行わない。
- 移行中は旧名`kagoya-validation`で作成済みのデータ、credential、R2 manifestを読めるよう互換性を保つ。production名の新規backup manifestを使い始める前に、現在のR2世代がproduction経路から読めることを確認する。
- 切替後はproduction名のsystemd unitとcredential/config directoryを使う。旧timerと新timerを同時に有効にしない。移行後の確認が終わるまで旧config、unit、checkout、backup、DB/uploadsを保持する。
- production切替後にDBへ書き込みが行われた場合、アプリのrollbackはproduction DB/uploadsを維持したまま同じ環境内で行う。T320 stableの古いDBへ戻して本番書込みを失わない。
- 既存Android development buildのpackage IDとschemeは維持する。新しいproduction profileは既存インストールを更新できるよう旧profileを互換aliasとして残す。
- physical storage pathは論理名変更と同時に強制移動しない。切替時は実際のCompose bind mountを確認し、既存DB/uploadsを同じ場所から読み継ぐ。保持期間終了後のpath整理は別作業とする。

## Consequences

- `production`はユーザー、運用手順、通知、アプリ環境表示で使う正規名となる。
- 既存R2世代はprovider固有の旧manifest値を持つ。復元・readback処理は移行期間中、その値をproductionの履歴として扱う。
- 旧`kagoya-validation`名は履歴と互換目的で残るが、移行後の日常運用に使わない。
- 実ホスト切替は[production environment migration runbook](../production-environment-migration.md)の確認順序を守る。PR mergeだけではKAGOYA hostを変更しない。

## Related

- Issue [#996](https://github.com/yama180sx/receipt-ai-app/issues/996)
- Issue [#808](https://github.com/yama180sx/receipt-ai-app/issues/808)
- [ADR-015: VPS public entry and Expo Go boundary](ADR-015-vps-public-entry-and-expo-go-boundary.md)
- [ADR-016: Android development build distribution](ADR-016-android-development-build-distribution.md)
