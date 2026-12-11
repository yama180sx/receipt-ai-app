# KAGOYA環境を`production`名へ切り替える手順

このrunbookは、KAGOYA上ですでに利用しているDB・uploads・アカウントを維持し、環境名を`production`へ移すためのもの。T320 stableからのデータコピーやデータ初期化は行わない。コードPRのmergeだけでホスト設定は変わらない。

設計判断は[ADR-022](./adr/ADR-022-production-environment-on-kagoya.md)、ホスト固有のsecret値と実パスはroot管理領域を正とする。ここには実値を転記しない。

## 移行の順序

1. production対応PRを`develop`へmergeし、従来と同じく`develop`から`main`へ昇格する。productionへ反映するreleaseは必ずmainの完全長SHAを使う。
2. 既存の`receipt-deploy-kagoya-validation.service`をmain SHAで実行し、新しいproduction helper/unitをインストールする。この段階では既存コンテナ、DB、uploads、backup timerを変更しない。
3. production用設定・credentialを作成し、既存値と同じ安全性・所有権を設定する。既存R2 bucketと暗号化credentialは維持する。encrypted credentialは同一ホストでのコピーだけを行い、値を復号・表示しない。
4. 旧Composeのbind mount実体を`docker inspect`で確認する。`production/compose.env`ではDB、uploads、Valkeyの既存保存先をそのまま再利用する。実際のmountが確認できない場合は停止する。
5. 既存local backupとR2 backupを作成し、旧`kagoya-validation`経路でreadback verificationを成功させる。
6. メンテナンス時間に旧timerを停止し、旧Composeを停止してから、production Compose projectを同じ保存先で起動する。systemdでは旧timerとproduction timerを重ねて有効化しない。
7. Web/Android、ログイン・TOTP、履歴、receipt画像表示、解析・保存を確認する。productionでlocal backup、R2 backup、production readbackを各1回成功させてからproduction timerを有効化する。
8. 受入後もしばらく旧config、unit、checkout、backup、credential、保存先を保持する。保持期限後の削除・物理path変更は別途確認して行う。

## 旧helperからのproduction helper導入

旧KAGOYA helperがmain checkoutを同期すると、新しい`receipt-deploy-production`とproduction unitも設置する。初回同期後にだけ、次のroot管理設定を用意する。

```text
/etc/receipt-ai-app/production/deploy.env
  PRODUCTION_RELEASE_SHA=<承認済みmainの40桁SHA>

/etc/receipt-ai-app/offsite-production.env
  R2_S3_ENDPOINT=<既存値>
  R2_BUCKET=<既存値>

/etc/receipt-ai-app/credentials/production/
  同じホストで暗号化したR2 credential、production用backup Discord webhook credential

/etc/receipt-ai-app/production/secrets/
  既存backend/PostgreSQL credentialのroot限定コピー
```

設定ファイルとcredentialはroot:root、設定ファイルは0600、credential directoryは0700、credential fileは0600とする。credentialは復号せずコピーする。production名のhelper同期前に`/srv/receipt-ai-app/production`以外の作業ツリーをsourceにしない。

production用`compose.env`は旧設定をrootだけで複製し、次の論理値とsecret directory参照をproduction側にする。

- `COMPOSE_PROJECT_NAME=receipt-production`
- `ENV_NAME=production`
- `EXPO_PUBLIC_APP_ENV=production`
- `RECAIPT_SECRETS_DIR=/etc/receipt-ai-app/production/secrets`
- `RECAIPT_BACKEND_ENV_FILE`はproduction側のbackend env fileを指す

既存の`backend_ai_budget_discord_webhook`はvalidation用Discord channelを指している可能性がある。値をそのままproductionへコピーせず、production用channel/webhookを作成してroot専用secretへ設定する。R2バックアップ失敗通知も`receipt-register-offsite-backup-webhook production`でproduction用webhookを登録する。webhook値をGit、Issue、会話、端末出力へ出さない。Gemini keyを更新する場合は`replace-gemini-api-key production`を使う。

`RECAIPT_UPLOADS_DIR`、`RECAIPT_PGDATA_DIR`、`RECAIPT_QUEUE_DATA_DIR`の値は、旧Composeとproduction Composeが同じ保存先を指すことを確認したうえで維持する。これらをコピー先の新規空directoryへ変えると、既存データが見えなくなるので変更しない。

## 切替前の必須確認

- 現行のDB・uploads backup pairが同じtimestampで存在し、サイズが0でない。
- 現行R2世代を`receipt-offsite-verify-kagoya-validation.service`でreadbackできる。
- Composeの`db`、`backend`、`frontend`、`frontend-dev`、`redis`が参照するproject名とbind mount元を記録した。Secret値・ファイル内容は出力しない。
- production configが同じPostgreSQL、uploads、Valkey保存先を指し、production secret filesがそろっている。
- production backup/restore/verify serviceの`systemd-analyze verify`が成功する。
- maintenance window、再開担当者、rollback判断者が決まっている。

どれか1つでも確認できなければ切替を始めない。新しいDBを空で作ったり、旧DB/uploadsを移動・削除したりしない。

## 切替と受入

PR merge後に運用担当者へ伝えるコマンドは、production configと稼働中のCompose projectをホストで確認してから提示する。現時点でservice/timerの停止、DBの切替、`docker compose down`を実行してはならない。

切替後の受入結果は、秘密値を含めず次だけを記録する。

- production Compose containerがhealthyである。
- receipt件数、items件数、uploadsの参照整合性が切替直前と同じである。
- アプリのlogin/TOTP、Web/Android表示、画像、解析・保存が成功する。
- production local backup、R2 upload、R2 readbackが成功する。
- `production` timerだけが有効で、旧`kagoya-validation` timerは停止・無効である。

R2上の旧世代はproduction restore helperが`kagoya-validation` manifestをproductionの履歴として読み取る。新しい世代はmanifestに`production`を記録する。旧serviceへ戻すことを理由に新しいproduction世代を消去しない。

## ロールバック

productionで最初の書き込みが発生する前に起動失敗した場合のみ、旧Composeを同じDB/uploads/Valkey保存先へ戻す方法を選べる。productionの書き込み後は古い別DBへ戻さず、productionのDB/uploadsを保持したままアプリreleaseを戻す。DBのschema互換性が確認できないときはアプリを停止し、復旧担当者が直前backupを選定する。

旧config、unit、credential、data directory、R2世代はproductionの初回backup/readbackと受入がすべて成功するまで削除しない。
