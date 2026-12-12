# Issue #131-3-2 root管理デプロイ境界

このディレクトリは、T320とKAGOYAへ**人間がrootとして**設置する固定ヘルパー、systemd unit、非機密設定、sudoersのテンプレートである。ここに実Secret、実IP、実ポート、暗号化済みcredentialを保存してはならない。

## 目的と境界

- T320のroot unitはroot所有の `/srv/receipt-ai-app/{dev,stable}` だけをruntimeソースとする。KAGOYA productionのsource pathは[専用runbook](../../docs/production-environment-migration.md)で扱う。
- root unitは公開リポジトリの固定入力だけを取得する。T320 devは`develop`、T320 stableはroot所有`stable.env`の`STABLE_RELEASE_SHA`、productionはroot所有`production/deploy.env`の`PRODUCTION_RELEASE_SHA`で承認した完全長コミットSHAとし、runner入力は受け取らない。
- runner／開発ユーザーの `~/dev`、`~/stable`、Actions workspaceはroot unitの入力にしない。
- runnerに許可するのは、sudoersで固定したunit開始だけである。Docker socket、任意のsystemctl操作、任意パス・任意refは許可しない。
- app Secretはsystemd encrypted credentialからruntimeのroot専用世代ディレクトリへコピーする。Git、ワークツリー、`.env`、frontend、runner環境には書かない。デプロイが成功してコンテナを再作成した後にだけ旧世代を削除する。

T320の `docker-compose.runtime.yml` は開発用Composeと併用しない。実行用imageを作り、ユーザー所有ソースのbind mountを、root管理のimageと`/var/lib/receipt-ai-app/{dev,stable}`の永続データへ置換する。productionは`docker-compose.production.yml`とVPN overlayを専用runbookに従って使う。

## root適用前の確認

以下は **Issue #131-3-3でdevへ移行する時だけ**、人間がrootとして実施する。Issue #131-3-2のPRをマージしただけでは実行しない。

1. 作業ツリー上で `scripts/security/verify-root-deploy-contract.sh` を成功させる。
2. unitテンプレートを `systemd-analyze verify` で確認する。
3. `ops/systemd/config/*.env.example` を基に、root所有・`0600`の `/etc/receipt-ai-app/{dev,stable}.env` を作成する。許可された非機密キー以外を追加しない。
4. root専用の `/etc/receipt-ai-app/credentials/{dev,stable}` に、各環境で別々のencrypted credentialを作成する。平文は端末表示、Git、作業ディレクトリ、shell履歴へ残さない。
5. helper、unit、sudoersをroot所有の所定位置へinstallし、`systemctl daemon-reload`する。
6. 合成credentialでunitの読取り・失敗時の値なしエラーを確認する。
7. `scripts/security/test-runtime-secret-staging.sh` を成功させ、同名ディレクトリへcredentialを誤配置しないことを確認する。
8. 現行devのDB・旧Redis・uploadsを停止時間内にroot管理の永続領域へ移し、dev unitで回帰確認する。成功条件にはbackendコンテナ内部の`/health`応答を含める。
9. dev確認後にだけDocker groupから開発ユーザー／runnerを外し、新しいログインセッションでDocker socketが直接読めないことを確認する。
10. stableは、GitHub `stable` Environmentのrequired reviewer承認と別途承認されたメンテナンス時間が揃った時だけ移行する。`main`へのpushはstableを自動デプロイしない。

## 設置対象

| リポジトリ上のテンプレート | root上の設置先 | 所有者・mode |
| --- | --- | --- |
| `libexec/receipt-deploy` | `/usr/local/libexec/receipt-deploy` | root:root / 0750 |
| `libexec/receipt-deploy-kagoya-validation` | `/usr/local/libexec/receipt-deploy-kagoya-validation` | root:root / 0750 |
| `libexec/receipt-deploy-production` | `/usr/local/libexec/receipt-deploy-production` | root:root / 0750 |
| `scripts/vps/receipt-emergency-password-reset-production` | `/usr/local/libexec/receipt-emergency-password-reset-production` | root:root / 0750 |
| `scripts/vps/replace-gemini-api-key` | `/usr/local/libexec/replace-gemini-api-key` | root:root / 0750 |
| `libexec/receipt-expo-go` | `/usr/local/libexec/receipt-expo-go` | root:root / 0750 |
| `libexec/receipt-backup` | `/usr/local/libexec/receipt-backup` | root:root / 0750 |
| `libexec/receipt-offsite-backup` | `/usr/local/libexec/receipt-offsite-backup` | root:root / 0750 |
| `libexec/receipt-offsite-backup-failure` | `/usr/local/libexec/receipt-offsite-backup-failure` | root:root / 0750 |
| `libexec/receipt-register-offsite-backup-webhook` | `/usr/local/libexec/receipt-register-offsite-backup-webhook` | root:root / 0750 |
| `libexec/receipt-offsite-verify` | `/usr/local/libexec/receipt-offsite-verify` | root:root / 0750 |
| `libexec/receipt-offsite-restore-isolated` | `/usr/local/libexec/receipt-offsite-restore-isolated` | root:root / 0750 |
| `libexec/receipt-offsite-restore-isolated-login-acceptance` | `/usr/local/libexec/receipt-offsite-restore-isolated-login-acceptance` | root:root / 0750 |
| `libexec/receipt-offsite-restore-isolated-login-acceptance-runtime` | `/usr/local/libexec/receipt-offsite-restore-isolated-login-acceptance-runtime` | root:root / 0750 |
| `units/receipt-offsite-restore-isolated-kagoya-validation.service` | `/etc/systemd/system/receipt-offsite-restore-isolated-kagoya-validation.service` | root:root / 0644 |
| `units/receipt-offsite-backup-failure-kagoya-validation.service` | `/etc/systemd/system/receipt-offsite-backup-failure-kagoya-validation.service` | root:root / 0644 |
| `units/receipt-deploy-production.service` | `/etc/systemd/system/receipt-deploy-production.service` | root:root / 0644 |
| `units/receipt-backup-production.service` | `/etc/systemd/system/receipt-backup-production.service` | root:root / 0644 |
| `units/receipt-backup-production.timer` | `/etc/systemd/system/receipt-backup-production.timer` | root:root / 0644 |
| `units/receipt-offsite-backup-production.service` | `/etc/systemd/system/receipt-offsite-backup-production.service` | root:root / 0644 |
| `units/receipt-offsite-backup-production.timer` | `/etc/systemd/system/receipt-offsite-backup-production.timer` | root:root / 0644 |
| `units/receipt-offsite-backup-failure-production.service` | `/etc/systemd/system/receipt-offsite-backup-failure-production.service` | root:root / 0644 |
| `units/receipt-offsite-verify-production.service` | `/etc/systemd/system/receipt-offsite-verify-production.service` | root:root / 0644 |
| `units/receipt-offsite-restore-isolated-production.service` | `/etc/systemd/system/receipt-offsite-restore-isolated-production.service` | root:root / 0644 |
| `units/receipt-rotate-invitation-codes-production.service` | `/etc/systemd/system/receipt-rotate-invitation-codes-production.service` | root:root / 0644 |
| `libexec/receipt-offsite-restore-isolated-login-acceptance-runtime` | `/usr/local/libexec/receipt-offsite-restore-isolated-login-acceptance-runtime` | root:root / 0750 |
| `libexec/receipt-register-offsite-credentials` | `/usr/local/libexec/receipt-register-offsite-credentials` | root:root / 0750 |
| `libexec/receipt-restore` | `/usr/local/libexec/receipt-restore` | root:root / 0750 |
| `libexec/receipt-rotate-invitation-codes` | `/usr/local/libexec/receipt-rotate-invitation-codes` | root:root / 0750 |
| `libexec/receipt-rollback-invitation-codes` | `/usr/local/libexec/receipt-rollback-invitation-codes` | root:root / 0750 |
| `libexec/receipt-rotate-db-credentials` | `/usr/local/libexec/receipt-rotate-db-credentials` | root:root / 0750 |
| `libexec/receipt-provision-a5m-readonly` | `/usr/local/libexec/receipt-provision-a5m-readonly` | root:root / 0750 |
| `libexec/receipt-emergency-password-reset` | `/usr/local/libexec/receipt-emergency-password-reset` | root:root / 0750 |
| `libexec/receipt-provision-dev-verification-user` | `/usr/local/libexec/receipt-provision-dev-verification-user` | root:root / 0750 |
| `libexec/receipt-reset-dev-receipts` | `/usr/local/libexec/receipt-reset-dev-receipts` | root:root / 0750 |
| `libexec/receipt-issue-170-baseline-plan` | `/usr/local/libexec/receipt-issue-170-baseline-plan` | root:root / 0750 |
| `libexec/receipt-issue-170-baseline-curate` | `/usr/local/libexec/receipt-issue-170-baseline-curate` | root:root / 0750 |
| `libexec/receipt-issue-170-baseline-export` | `/usr/local/libexec/receipt-issue-170-baseline-export` | root:root / 0750 |
| `libexec/receipt-issue-170-baseline-stage-dev` | `/usr/local/libexec/receipt-issue-170-baseline-stage-dev` | root:root / 0750 |
| `libexec/receipt-issue-170-baseline-stage-stable` | `/usr/local/libexec/receipt-issue-170-baseline-stage-stable` | root:root / 0750 |
| `libexec/receipt-issue-170-cutover-dev` | `/usr/local/libexec/receipt-issue-170-cutover-dev` | root:root / 0750 |
| `libexec/receipt-issue-170-cutover-finalize-dev` | `/usr/local/libexec/receipt-issue-170-cutover-finalize-dev` | root:root / 0750 |
| `libexec/receipt-issue-170-cutover-stable` | `/usr/local/libexec/receipt-issue-170-cutover-stable` | root:root / 0750 |
| `libexec/receipt-issue-170-baseline-stage-kagoya` | `/usr/local/libexec/receipt-issue-170-baseline-stage-kagoya` | root:root / 0750 |
| `libexec/receipt-issue-170-cutover-kagoya` | `/usr/local/libexec/receipt-issue-170-cutover-kagoya` | root:root / 0750 |
| `libexec/receipt-issue-170-cutover-finalize-stable` | `/usr/local/libexec/receipt-issue-170-cutover-finalize-stable` | root:root / 0750 |
| `libexec/receipt-issue-170-clone-dev-verification` | `/usr/local/libexec/receipt-issue-170-clone-dev-verification` | root:root / 0750 |
| `units/*.service`, `units/*.timer` | `/etc/systemd/system/` | root:root / 0644 |
| `units/receipt-rotate-invitation-codes-kagoya-validation.service` | `/etc/systemd/system/receipt-rotate-invitation-codes-kagoya-validation.service` | root:root / 0644 |
| `config/{dev,stable}.env.example` | `/etc/receipt-ai-app/{dev,stable}.env` | root:root / 0600 |
| `config/kagoya-validation-deploy.env.example` | `/etc/receipt-ai-app/kagoya-validation/deploy.env` | root:root / 0600 |
| `config/production-deploy.env.example` | `/etc/receipt-ai-app/production/deploy.env` | root:root / 0600 |
| `config/offsite-production.env.example` | `/etc/receipt-ai-app/offsite-production.env` | root:root / 0600 |
| `config/offsite-{dev,stable}.env.example` | `/etc/receipt-ai-app/offsite-{dev,stable}.env` | root:root / 0600 |
| `sudoers.d/receipt-deploy` | `/etc/sudoers.d/receipt-deploy` | root:root / 0440 |

KAGOYA上の環境名移行では、新しい運用名`production`を使う。移行方針は[ADR-022](../../docs/adr/ADR-022-production-environment-on-kagoya.md)、段階手順は[production environment migration runbook](../../docs/production-environment-migration.md)を正とする。既存の`receipt-deploy-kagoya-validation.service`は新production helper/unitを最初に同期するbootstrapとして残す。production helperはmainの完全長SHAだけを受け取り、運用helper/unitを同期する。アプリのbuild/deployもmain releaseの承認手順に従う。移行完了まで`kagoya-validation`設定・credential・保存先を削除しない。

production用backup/R2 timerは旧timerを停止し、production受入が終わるまでenableしない。旧timerとproduction timerを同時に有効にしない。既存KAGOYA R2世代は同じbucketに保持し、production readback/restore helperは旧`kagoya-validation` manifestも履歴として読み戻す。

credentialの論理名は、deployでは`backend_database_url`、`backend_jwt_secret`、`backend_totp_encryption_key`、`backend_gemini_api_key`、`backend_ai_budget_discord_webhook`、`backend_smtp_user`、`backend_smtp_password`、`backend_smtp_from`、`postgres_password`、backupでは`db_password`、`backup_discord_webhook_url`に固定する。devとstableはcredentialを共有しない。TOTPの暗号化・復号は`backend_totp_encryption_key`だけを使用し、JWT鍵をTOTP用途へ渡さない。

## devレシート初期化（Issue #166）

`sudo /usr/local/libexec/receipt-reset-dev-receipts dev --dry-run`は削除対象の件数を確認するだけである。`--apply`はTTYで固定確認語を受け取り、直前のdevバックアップが成功した後に限り、devのbackend/frontendを停止して専用CLIを実行し、devを再デプロイする。学習辞書・分類履歴・分類マスターを保持する。stableおよびKAGOYAにはこのhelperを使用しない。新しいhelperとsudoers設定をroot管理位置へ設置してから利用する。

Cloudflare R2オフサイトbackupは`r2_access_key_id`、`r2_secret_access_key`、`rclone_crypt_password`、`rclone_crypt_salt`を環境別encrypted credentialとして使用する。後者2つはrcloneの`obscure`形式で登録し、平文のcrypt鍵・rclone設定ファイルを永続化しない。R2 endpointとbucket名は秘密値ではないが、root所有`offsite-{env}.env`だけへ置き、Git・Issue・通知へ実値を記録しない。

R2のS3互換APIは、新規objectへのupload直後にrcloneの追加`HEAD`へ501を返すことがある。そのためoffsite backup helperは`no_head = true`でpost-upload HEADだけを抑止する。crypt remoteではlocalと共通hashを比較できないため、送信直後は`rclone check --download`でremoteを復号しながらlocal artifactと実データを照合する。これは送信成功だけを復旧可能性と扱うものではない。manifestは最後に送信し、別の`receipt-offsite-verify-{env}.service`が復号後のmanifest SHA-256、gzip、uploads archive構造を検証する。

R2 credentialの初回登録は、root所有で設置した`receipt-register-offsite-credentials {dev|stable|production|kagoya-validation}`だけを使う。このhelperは4値を非表示入力で受け取り、`rclone obscure -`の標準入力と`systemd-creds encrypt`の標準入力だけを経由してencrypted credentialにする。既存credentialは上書きしない。入力前にcrypt passwordとcrypt saltを異なる値として暗号化された復旧キットへ保管し、値自体を端末表示・Git・Issue・shell履歴へ残さない。productionのbackup失敗通知先はR2 credentialと分離し、root helper`receipt-register-offsite-backup-webhook production`で個別にencrypted credentialとして登録する。旧`kagoya-validation` credential pathは互換期間中だけ利用する。

R2 offsite timerはdev/stableでは起動10分後の1回、productionでは起動10分後および毎日03:20 JSTに実行する。既存の`receipt-backup-{env}.timer`（起動後・毎日）は維持する。offsite helperは送信直前に新しいlocal backupを作るため、host起動後にはlocal backupが追加で1回作成されるが、既存local世代やR2世代を削除しない。dev/stable/productionはoffsite service失敗時に`OnFailure`で環境別Discord通知unitを起動する。通知本文にはendpoint、bucket名、credential、artifact名を含めない。timerはテンプレートを設置しただけでは有効化されず、人間が確認してからenableする。productionでは専用encrypted webhook credentialを登録した後にだけ通知が成功する。

R2読み戻し検証は`receipt-offsite-verify-{dev,stable,production}.service`を手動起動する。helperはcrypt remote上の最新の**完了世代**（`database.sql.gz`、`uploads.tar.gz`、`manifest.json`が厳密にそろう世代）だけを`/run`配下のroot専用一時領域へ読み戻す。manifestの環境・時刻・サイズ・SHA-256、gzip、uploads archive構造を検査し、終了時に一時ファイルとrclone設定を削除する。DB、uploads、Valkey、コンテナ、R2上のobjectは変更しない。復元操作ではなく、オフサイトバックアップが復号・検証できることを確かめるための手動検査である。productionでは旧`kagoya-validation` manifestも同じR2履歴の一部として読み取る。

隔離復旧演習の第1段階は`receipt-offsite-restore-isolated-{dev,stable,production}.service`である。最新の完了R2世代を検証してから、`/var/lib/receipt-ai-app-isolated-restore/{env}/generation-{timestamp}`配下の新規PostgreSQLとuploadsだけへ復元する。liveの各環境のDB、uploads、Valkey、local backup、R2 objectには書き込まず、専用internal Docker networkを作成し、host portは公開しない。復元したDBにはdump ACLで参照される`receipt_a5m_ro`と`receipt_validation`をNOLOGIN roleとして作り、liveのlogin capabilityやpasswordを複製しない。復元途中で失敗した場合は、その実行で新規作成した隔離DB・network・generationだけを自動削除する。過去のhelperで残った不完全generationは、rootが環境・対象日時・`destroy-incomplete-isolated-r2-restore`確認語を指定する`cleanup-incomplete`操作で個別削除できる。Gemini/SMTP/Discord credentialは読み込まない。成功後の隔離generationは意図的に残るため、削除はrootが環境・対象日時・`destroy-isolated-r2-restore`確認語を指定してhelperを直接実行する。backend起動・TOTPログインを含む受入は、第2段階の明示承認作業として扱う。旧`kagoya-validation`から作成したgenerationは旧環境名でcleanupする。

第2段階はroot helper `receipt-offsite-restore-isolated-login-acceptance`をTTYから直接起動する。helperは`systemd-run --pty --wait`で一時serviceを作り、JWT/TOTP鍵だけをroot専用`/run`へ短時間配置するため、パスワードとTOTPコードは呼出元端末だけで対話入力され、`systemctl start`やargv・shell history・journalへ渡らない。productionでは`/srv/receipt-ai-app/production`のroot管理ソースとproduction専用のJWT/TOTP encrypted credentialを使用する。復元済み世代だけに空のValkey、workerなしbackend、静的Web UIをinternal network内で起動する。host portは公開せず、ブラウザー確認時はfrontend containerのinternal IPへSSH local port forwardを張る。Gemini、SMTP、Discord、AI Budget credentialは配備しない。パスワードとTOTPコードは対話入力で、argv・shell history・journalへ出力しない。削除は明示cleanupを使い、frontend/backend/Valkey/DB、network、uploads、一時secretとbuild imageを回収する。旧環境名のgenerationは`kagoya-validation`でcleanupする。

Issue #170の初期データ候補を確認する時は、root helper `receipt-issue-170-baseline-plan dev YYYYMMDD_HHMMSS --dry-run`を使う。指定した隔離復元generationのPostgreSQLとuploadsだけを読み取り、FamilyGroup 1の保持候補、他世帯の除外候補、レシート関連件数、共通マスター・運用データ件数、uploadsファイル数を値なしJSONで出力する。世帯名、利用者名、プロンプト本文、メールアドレス、画像パス、レコード値は出力しない。このhelperは計画確認専用で、データの変更・書き出し・他generationや稼働環境への接続は行わない。対象generationはrestore-record、root所有、internal network、host port未公開を確認してから照会する。

棚卸しをレビューした後、root helper `receipt-issue-170-baseline-curate dev YYYYMMDD_HHMMSS --apply`は、同一の隔離PostgreSQL内に`receipt_issue170_baseline`という別DBを作り、確認済みのFamilyGroup 1データと共通マスター・設定だけを残す。実行前に確認済みinventoryの件数が一致することを検査し、TTYで固定確認語を要求する。レシート、明細、解析ジョブ、履歴系運用ログ、監査台帳、他世帯を除外し、アカウントのパスワードhashとTOTPを消去、招待コードを再発行する。予算の通知先を消し、停止状態を解除して、管理者を選択世帯のADMINから再割当てする。出力は検証済み件数だけである。元の`receipt_db`とuploadsは変更・削除しない。作成した別DBだけを回収する場合は、同じgenerationに対して`--cleanup`と固定確認語を使う。

curated baselineのportable exportとround-trip検証はroot helper `receipt-issue-170-baseline-export dev YYYYMMDD_HHMMSS --verify`で行う。custom-formatのDB dumpをgeneration内のroot専用ファイルとして作成し、同じinternal-only PostgreSQLにtemplate0由来の空DBを作ってrestoreし、curation時の値なし件数・認証情報除去・レシート/画像参照なしを再確認する。成功時にだけSHA-256付きのroot専用export recordを確定する。uploadsはartifactに含めず、dev/stable/KAGOYAの稼働DBへは接続しない。検証用DBは終了時に回収する。

devへの適用前stagingはroot helper `receipt-issue-170-baseline-stage-dev dev YYYYMMDD_HHMMSS YYYYMMDD_HHMMSS --dry-run|--stage`で行う。1つ目の時刻は隔離generation、2つ目は検証済みdev backup世代である。helperはbackup pairとexport SHA-256を照合し、現在の`receipt_db`とは別のtemplate0 DBへrestoreして件数を再確認する。成功後もcandidate DBだけを残し、稼働中の`receipt_db`、uploads、アプリコンテナを変更しない。実環境切替は別の明示された手順で行う。

stableへの適用前stagingはroot helper `receipt-issue-170-baseline-stage-stable stable YYYYMMDD_HHMMSS --dry-run|--stage`で行う。時刻はcurated baseline generationである。stable backupはDB・uploadsの両方がそろった最新世代をhelperが自動選択する。helperはdevで検証済みのexport SHA-256、stableのDB・uploads backup pair（24時間以内）、stable PostgreSQL clusterを確認し、現在の`receipt_db`と別の`receipt_issue170_stable_candidate`へ復元して件数を再確認する。dry-runはcandidate DBを作成しない。`--stage`はTTYで固定確認語を要求し、candidate DBとroot限定recordだけを作成する。稼働中stableの`receipt_db`、uploads、キュー、アプリコンテナは変更しない。候補検証後もstable切替には別の環境固定手順とメンテナンス承認が必要である。

devへの切替はroot helper `receipt-issue-170-cutover-dev dev --apply`で行う。Issue #170用の固定generationだけを対象にし、TTY確認後に新しいdev DB/uploadsバックアップを作成・検証してからcandidateを再検証する。候補DBの認証情報は空であり、FamilyGroup 1の招待コードを再発行する。アプリ停止後に旧`receipt_db`を別名へ退避しcandidateを`receipt_db`へ切り替え、旧uploadsも削除せず退避して空のuploadsを作る。Valkeyを空にしてdevを再デプロイし、レシート・明細が0件であることを確認する。切替直後は保存済みパスワード/TOTPがないため、ログイン用credentialの再設定が必要になる。FamilyGroup 3の検証用複製はこの切替には含めず、dev受入後の別作業とする。旧DB、旧uploads、直前backupは受入完了まで保持する。途中で失敗した場合は自動ロールバックせず、アプリを停止したまま退避物を維持し、表示されたbackup時刻を使って復旧担当者が判断する。 dev再デプロイと件数確認が成功したが、完了記録だけ残った場合はroot helper `receipt-issue-170-cutover-finalize-dev dev --complete`が記録・退避物・空のDB/uploadsを再検証して記録を確定する。

stableへの切替は、dev受入が完了し、利用者通知・メンテナンス時間・復旧担当者が確定した後にだけ行う。まずroot helper `receipt-issue-170-cutover-stable stable --dry-run`で現行stableのレシート・明細・画像参照数、uploadsファイル数、候補DBの主要件数を確認する。切替実行は別途`receipt-issue-170-cutover-stable stable --apply`を使い、TTYで固定確認語を要求する。実行時は切替直前にstable DB/uploadsの新規backup pairを作成・検証し、候補DBの認証情報が空で招待コードがstable用に更新されていることを再確認する。Expo Go Metroが稼働中なら停止して状態を保持する。アプリ停止後、旧`receipt_db`とuploadsを同じbackup時刻で別名退避し、candidateを`receipt_db`へ変更して空のuploadsを作る。Valkeyをflushしてstableを再デプロイし、DBのレシート・明細が0件、uploadsが空であることを検証する。新しいログインcredentialの設定が別途必要である。旧DB、旧uploads、直前backupは受入完了まで保持し、自動ロールバックは行わない。途中失敗時はアプリを停止したままにし、stage付きのエラーを基に復旧担当者が判断する。デプロイ後に完了記録だけが残った場合は`receipt-issue-170-cutover-finalize-stable stable --complete`で稼働DB・uploads・退避DB/uploads・直前backupを再検証して記録を確定する。この手順の実行はレビュー済みPRのマージ、stableへのコードデプロイ、事前のメンテナンス承認、切替直前dry-runを経て別途明示する。

KAGOYAへの適用もstableと同じコード昇格方針を守る。専用helperの変更はfeature branchからdevelopへPRし、developからmainへ昇格後にだけ、mainの完全長SHAを`KAGOYA_RELEASE_SHA`に固定して`receipt-deploy-kagoya-validation.service`でhelperを同期する。KAGOYAへdevelopのSHAを直接適用しない。初回同期では、既設のhelperがmain SHAのcheckoutを完了した後、rootがそのcheckoutにある新しい`receipt-deploy-kagoya-validation` helperとunitを所定位置へinstallしてdaemon-reloadし、同じ固定SHAのserviceをもう一度実行する。2回目の同期でallowlistに加えたKAGOYA用helper、招待コードunit、隔離復旧helper/unitが設置される。このunitは運用helperだけを同期し、アプリコンテナのbuild・deployは行わない。KAGOYAアプリ本体も、既存の適用手順でmainの承認済みSHAから反映してから切替へ進む。curated export（`baseline-export.dump`と`baseline-export-record.json`）はT320のroot専用generationから暗号化された管理経路でKAGOYAへ転送し、`/var/lib/receipt-ai-app/kagoya-validation-issue170/generation-20261204_074754/`にroot:root / 0700、ファイルはroot:root / 0600で置く。平文の世帯・利用者情報、レシート画像、credentialはexportに含めない。

初回同期後のroot bootstrapは、main checkoutにある次の固定ファイルだけをinstallする。

```bash
sudo install -o root -g root -m 0750 \
  /srv/receipt-ai-app/kagoya-validation-node22/ops/systemd/libexec/receipt-deploy-kagoya-validation \
  /usr/local/libexec/receipt-deploy-kagoya-validation
sudo install -o root -g root -m 0644 \
  /srv/receipt-ai-app/kagoya-validation-node22/ops/systemd/units/receipt-deploy-kagoya-validation.service \
  /etc/systemd/system/receipt-deploy-kagoya-validation.service
sudo systemctl daemon-reload
sudo systemctl start receipt-deploy-kagoya-validation.service
```

KAGOYAでのstagingは`receipt-issue-170-baseline-stage-kagoya kagoya-validation 20261204_074754 YYYYMMDD_HHMMSS --dry-run|--stage`を使う。時刻はKAGOYAのDB/uploads backup pairであり、helperはexport recordのSHA-256・サイズと一致すること、DBとuploads backupを読めること、candidate DBにcurated件数があることを検査する。stagingは別DBだけを作り、稼働DB・uploads・Valkey・アプリを変更しない。切替は`receipt-issue-170-cutover-kagoya kagoya-validation --dry-run|--apply`で行う。実行時に新しいDB/uploads backup pairを作成・検査し、稼働中のbackend/frontend/Expo frontend-devだけを停止する。旧DB・uploadsをtimestamp付きで保持しcandidateを稼働DBへ切り替え、uploadsを空にしてValkeyをflushし、停止前に稼働していたアプリコンテナだけを再起動する。失敗時は自動rollbackせず、アプリ停止状態と退避物を保持する。受入完了まで退避DB、uploads、直前backupを削除しない。

切替後は`receipt-rotate-invitation-codes-kagoya-validation.service`で招待コードを再発行し、既存の暗号化delivery artifactをroot端末で復号して管理者へ安全に渡す。招待コードはチャット、Issue、journalへ出さない。管理者パスワードはKAGOYA専用の緊急パスワード再設定手順で設定し、TOTPを再登録してからWeb/Androidの受入を行う。招待コードdelivery artifactは対面または信頼済みパスワードマネージャーで受け渡し、平文一時ファイルを配布後に削除する。

dev専用の検証用世帯はroot helper `receipt-issue-170-clone-dev-verification dev --dry-run|--apply`で作る。FamilyGroup 1のcurated baseline件数と、レシート・解析ジョブが0件であることを検査し、FamilyGroup ID 3が未使用の場合だけ作成する。適用時はTTY確認と直前のdev backupを必須とする。カテゴリ、店舗、プロンプト全版、商品辞書を複製し、パスワードとTOTPは複製しない。名前は「検証用管理者」「検証用利用者」とする。新しい招待コードは生成するがhelperの標準出力・journalには表示しない。招待コードはT320のローカル端末だけで取得してパスワードマネージャーへ保存し、チャット、Git、Issueへ貼らない。メンバーのパスワード再設定とTOTP登録は新規に行う。このhelperはdev固定であり、stable/KAGOYAへは設置・実行しない。

deploy unitは`RuntimeDirectoryPreserve=yes`で、稼働中コンテナが参照する最新世代を同一boot中は保持する。host再起動後にもroot管理コンテナを復旧する運用にする場合は、devでの回帰確認後に人間が`receipt-deploy-*.service`をenableし、Docker起動後に固定refから再デプロイされることを確認する。enableはテンプレートの変更だけでは有効化されない。

deployはDBとValkey（サービス名`redis`）を現在の秘密ファイル世代で強制再作成してからhealthcheckを待つ。これは失効した`/run`上のbind mountを持つ旧DBコンテナを起動しないためであり、`/var/lib/receipt-ai-app/{env}`の永続データは削除しない。

root管理backupは`/var/lib/receipt-ai-app/{env}/uploads`をアーカイブする。DBまたはuploadsのどちらかが失敗した場合、通知後に非0で終了するためsystemdは成功扱いにしない。

## 緊急復旧

DB・uploadsの復旧は、通常運用の操作ではない。対象環境、対象バックアップ時刻、停止時間、作業担当者、復旧担当者を人間が承認したメンテナンス時間にだけ実施する。詳細な開始条件と受入確認は[docs/restore-manual.md](../../docs/restore-manual.md)を正とする。

root管理restore helperは、固定した`dev`または`stable`、バックアップの時刻形式、明示確認語だけを受け取る。任意パス・任意コンテナ名・平文`.env`を受け取らない。実行前に新しいroot管理backupを作成し、DB dumpとuploads archiveを検査する。復元後はValkeyを空にし、PostgreSQLの`ReceiptAnalysisJob`台帳から未完了ジョブを復旧する。

途中失敗時は自動ロールバックやコンテナ再開をしない。復旧担当者が停止状態、事前backup、退避済みuploadsを確認して次の判断を行う。helperが退避する`uploads`は明示承認なしに削除しない。

## ロールバックと停止条件

- dev移行中にDB接続、TOTP、ログイン、レシート解析、通知、バックアップのいずれかが失敗した場合、stableへは進めない。
- データコピー後に不整合が見つかった場合、root管理の新しいデータディレクトリを利用せず、旧Composeと旧データへ戻す。旧Secretを表示・転記しない。
- Docker groupを外す前に、root unitでdevの起動、停止、バックアップ、失敗時の復旧を検証できない場合は停止する。
- stable移行前に、利用者通知、停止時間、復旧担当者、バックアップ取得時刻を人間が承認する。

旧ユーザーcron、`~/stable`、GitHub Actionsの旧Secretは、dev／stableの両方で移行と回帰確認を終えるまで削除しない。廃止はIssue #131-3-3で記録して行う。
