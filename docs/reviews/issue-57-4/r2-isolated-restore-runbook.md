# R2オフサイトbackup 隔離復旧演習 runbook

Issue: [#766 Issue #57-4](https://github.com/yama180sx/receipt-ai-app/issues/766)
Parent: [#134 Issue #57](https://github.com/yama180sx/receipt-ai-app/issues/134)

> [!WARNING]
> この資料は、**稼働中のdev／stable／KAGOYAを復元する手順ではない**。R2に保存した暗号化backupを、稼働環境とネットワーク・DB・uploadsを共有しない隔離検証環境へ復元するための設計と受入手順である。実演習は、専用root helperの実装・レビュー後に人間が明示承認した場合だけ実施する。

## 1. 目的と完了条件

R2への送信成功だけでは、復旧可能性を証明できない。復旧演習では、同じ世代の`database.sql.gz`、`uploads.tar.gz`、`manifest.json`をクライアント側で復号し、隔離環境に復元して、次を確認する。

- PostgreSQL dumpとuploads archiveが同じ時刻の完了世代である
- manifestの環境・サイズ・SHA-256、gzip、archive構造が一致する
- 隔離PostgreSQLにmigration適用済みのDBを復元できる
- 隔離uploadsに画像を展開できる
- 隔離backend health、ログイン、世帯境界、履歴・明細・画像表示を確認できる
- 未完了解析はValkeyを復元せず、PostgreSQLの台帳を正本として再投入可能な状態を確認できる
- 実測RTO、対象世代時刻、RPOを値そのものではなく記録可能な範囲で残せる

## 2. 安全境界

| 項目 | 演習で許可すること | 禁止すること |
| --- | --- | --- |
| T320 dev/stable | 読み取り専用の状態確認 | DB、uploads、Valkey、container、credential、timer、R2設定の変更 |
| KAGOYA | 稼働DB/uploads/Valkey/アプリの状態確認 | 稼働データ、container、credential、timer、R2設定の変更 |
| Cloudflare R2 | 暗号化objectの読み取り・復号・manifest照合 | object、bucket、lifecycle rule、tokenの作成・更新・削除 |
| 隔離環境 | 新規DB・新規uploads・隔離containerの作成と削除 | host port公開、既存環境のvolume・network・container名の再利用 |
| 秘密情報 | R2 credentialと、TOTP復号に必要な既存encrypted credentialをroot専用`/run`へ一時配備 | 値・平文ファイル・credentialの永続コピーをGit、Issue、チャット、shell履歴、journal、画面へ表示・保存 |

隔離環境のDB名、container名、volume、network、runtime directoryは`dev`／`stable`と異なる固定接頭辞を使う。hostへのport publishは行わず、画面確認が必要な場合だけSSH local port forwardまたは同一host上の限定経路を使う。

## 3. 現在の実装と不足している機能

`receipt-offsite-verify-{dev,stable,kagoya-validation}.service`は、R2上の**最新完了世代**を`/run`のroot専用一時領域へ読み戻し、復号後のmanifest SHA-256、gzip、uploads archive構造を検証して一時ファイルを削除する。DB、uploads、Valkey、container、R2 objectを変更しない。

第1段階の`receipt-offsite-restore-isolated-{dev,stable,kagoya-validation}.service`は、同じ検証を通過した世代だけを隔離root領域の新規PostgreSQLとuploadsへ復元する。専用internal Docker networkを作成しhost portを公開せず、live data、local backup、R2 objectを変更しない。KAGOYAでは、環境固定serviceと同じ世帯のR2 encrypted credentialだけを使う。復元済み隔離generationは、後続の受入確認または明示cleanupまで保持する。

DB dumpがACLで参照する`receipt_a5m_ro`と`receipt_validation`は隔離DB内でNOLOGIN roleとして準備する。復元途中で失敗した場合、その実行で新規作成した隔離DB・network・generationだけをhelperが自動削除する。過去のhelperで残ったrestore recordのない不完全generationは、対象時刻を確認し、次の固定確認語付き操作で明示削除する。

```bash
sudo /usr/local/libexec/receipt-offsite-restore-isolated kagoya-validation cleanup-incomplete YYYYMMDD_HHMMSS --confirm destroy-incomplete-isolated-r2-restore
```

操作はroot専用の固定generation directory、対応する固定名DB containerとinternal networkだけを検証して削除する。restore recordがあるgenerationには使用できず、その場合は通常cleanupを使う。隔離backend、Valkey、静的Web UI、短時間のJWT/TOTP credential配備、ログインを含む画面受入は第2段階である。既存の`receipt-restore`を流用して稼働環境を停止してはならない。

## 4. 実装する隔離復旧helperの契約

隔離復旧helper／unitは、次の固定契約を満たす。

1. 引数は`dev`、`stable`または`kagoya-validation`、明示確認語、必要なら隔離演習用の固定操作だけを受け入れる。任意path、任意container名、任意ref、平文`.env`は受け入れない。
2. R2 credential、crypt password、crypt saltは環境別encrypted credentialだけから読み取り、temporary rclone configを`/run`に0600で作る。
3. 完了世代の3 artifactだけを読み取り、manifest・SHA-256・gzip・archive構造を確認してから隔離領域へ渡す。
4. TOTPログイン確認に必要なJWT／TOTP暗号鍵は、既存encrypted credentialから隔離runtimeの`/run`へ直接・短時間だけ配備する。別のcredentialファイルとして永続複製せず、ログイン試験後に削除する。Gemini、SMTP、Discord等の外向き連携には検証専用値または明示的な無効化を用い、実利用通知・課金を発生させない。
5. 隔離PostgreSQL、Valkey、uploads、network、container名は専用prefixに固定し、host portをpublishしない。
6. ValkeyのRDBは復元しない。隔離受入ではworkerを起動せず、Gemini解析の再投入も行わない。
7. live dev/stable/KAGOYAのDocker object、DB、uploads、local backupをwrite対象にしない。
8. 成功・失敗の記録は環境名、対象世代時刻、所要時間、成否だけとし、秘密値・レシート内容・復号データを出力しない。
9. cleanupは隔離専用領域だけを明示確認付きで削除できる。演習失敗時に自動削除やlive環境への自動復元はしない。

## 5. 実演習の開始条件

以下をすべて満たすまで、実復元を開始しない。

- [ ] 対象環境の通常サービス、root管理backup、R2 offsite timerが正常である
- [ ] 演習対象環境、対象世代、実施時間、担当者、確認担当者を明示承認した
- [ ] crypt passwordとcrypt saltを異なる値として、復旧担当者が暗号化パスワードマネージャーから取得可能であることを確認した。値そのものは表示・転記しない
- [ ] 隔離用DB credential、新規Docker namespace、外向き連携を無効化または検証専用にする設定が用意されている。既存JWT／TOTP encrypted credentialはroot専用runtimeへ一時配備するだけで、永続コピーしない
- [ ] KAGOYA演習ではmain上の承認済みreleaseとKAGOYA専用JWT／TOTP credentialを確認し、dev／stableの値を流用しない
- [ ] host portを公開しない確認方法を決めた
- [ ] 演習で作る隔離データの保持期間と明示cleanup担当者を決めた

### 5.1 stable第2段階のrelease前提

stableの第2段階は、隔離backend用の`isolatedRestoreServer.ts`と`isolatedRestoreServerRuntime.ts`を含む**承認済みstable release**だけで実施する。`develop`へPRをマージしただけではstableは更新されない。stable root管理ソースのcommitを確認し、承認済み`STABLE_RELEASE_SHA`による通常deployと通常health確認を済ませてから開始する。演習のためだけにlive stableを更新してはならない。

### 5.2 KAGOYAのrelease前提

KAGOYA演習は隔離復旧helper／unitと隔離backend entrypointを含む**main上の承認済みrelease**だけで実施する。KAGOYA root helperは既定手順で`KAGOYA_RELEASE_SHA`をmainの完全長SHAに固定して同期し、アプリ本体もmainの承認済みSHAへ適用済みであることを確認する。developのSHAをKAGOYAへ直接適用しない。演習だけを目的に稼働中アプリを独自更新しない。

### 5.3 認証受入と一時パスワード

通常は、対象世代に存在するTOTP有効メンバーの既存RecAIptアプリパスワードと認証アプリの現在コードを対話入力する。アプリパスワードが不明な場合、推測・反復試行はしない。人間の明示承認のもと、隔離backendでbcrypt hashを生成し、隔離DBの対象TOTP有効ADMINの`password_hash`だけを一時値へ変更して受入する。TOTP secret、TOTP暗号鍵、live DBは変更しない。隔離generation cleanupで一時値を含むDB全体を削除する。

### 5.4 中断時の扱い

受入helperがbackendまたはValkeyを作成した後に失敗・中断した場合、自動cleanupはしない。対象generation、固定container名、live環境と異なるprefixを人間が確認したうえで、隔離backendと隔離Valkeyだけを削除してから再試行する。DB、uploads、networkは次の受入試行まで保持する。

## 6. 受入手順

### 6.1 R2世代の取得・検証

1. 隔離復旧helperがR2の完了世代を選択する。
2. DB・uploads・manifestの厳密なartifact集合を確認する。
3. manifestの環境、世代時刻、サイズ、SHA-256を確認する。
4. DB gzipとuploads archiveの安全な構造を確認する。
5. 失敗時は隔離DB・uploadsを作成せず終了する。

KAGOYAでの第1段階は、main承認済みreleaseのhelper同期後、KAGOYA SSH端末で次を開始する。これは本番ではなく隔離世代だけを作成する。

```bash
sudo systemctl start receipt-offsite-restore-isolated-kagoya-validation.service
sudo systemctl show receipt-offsite-restore-isolated-kagoya-validation.service -p Result -p ExecMainStatus -p ExecMainStartTimestamp -p ExecMainExitTimestamp
sudo journalctl -u receipt-offsite-restore-isolated-kagoya-validation.service -n 5 --no-pager -o short-iso
```

成功ログに記録されたgeneration時刻を使って、TTYからログイン/TOTP受入を行う。世帯ID・メンバーIDは対象generationのKAGOYA DBから確認し、パスワードとTOTPコードはhelperの非表示入力にだけ入力する。

```bash
sudo /usr/local/libexec/receipt-offsite-restore-isolated-login-acceptance kagoya-validation accept YYYYMMDD_HHMMSS --confirm isolated-login-acceptance
```

受入成功後、KAGOYA SSH端末でfrontendのinternal IPを確認する。表示されたIPは隔離Docker network内だけで使い、チャットやIssueへ貼らない。

```bash
sudo docker inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' receipt-isolated-restore-kagoya-validation-YYYYMMDD_HHMMSS-frontend
```

作業PCのPowerShellまたはLinux端末で、普段使うKAGOYA SSH接続先と表示されたIPを使い、未使用のローカルポートを選んでSSHトンネルを開く。

```bash
ssh -N -L 21000:<frontendのinternal IP>:80 <普段のKAGOYA SSH接続先>
```

SSHが待機している間、ブラウザーで`http://127.0.0.1:21000`を開く。確認が終わったらSSHを`Ctrl+C`で終了する。トンネル接続に失敗したときは別の未使用ローカルポートを使う。Dockerのhost portは公開されない。

画面確認後は同じKAGOYA SSH端末でgeneration時刻を固定確認語付きcleanup helperへ渡す。cleanupはlive KAGOYAではなく、指定した隔離generationだけを削除する。

```bash
sudo /usr/local/libexec/receipt-offsite-restore-isolated kagoya-validation cleanup YYYYMMDD_HHMMSS --confirm destroy-isolated-r2-restore
```

### 6.2 隔離環境の復元

1. 専用network、PostgreSQL、Valkey、uploads領域を作成する。いずれもhost portを公開しない。
2. DBを新規隔離databaseへ復元する。
3. uploadsを隔離領域へ展開する。
4. Valkeyを空として起動する。
5. 隔離backendを起動し、migration・healthcheckを確認する。

隔離Valkeyは公式image entrypointが`setpriv`でUID/GIDを切り替えるため、`SETUID`と`SETGID` capabilityだけを許可し、その他はdropする。これらを一律dropするとValkeyが`setresuid failed: Operation not permitted`で起動できない。

隔離frontendは公式Nginx entrypointが`/var/cache/nginx/client_temp`の所有者をUID 101へ変更するため、`SETUID`、`SETGID`、`NET_BIND_SERVICE`に加えて`CHOWN` capabilityを許可し、他のcapabilityはdropする。`CHOWN`がない場合はNginxが`Operation not permitted`で終了する。受入runtimeがfrontend health checkで失敗してcontainerが残った場合、再試行前に同一generationのfrontend・backend・Valkeyだけを削除する。DB、uploads、networkは保持する。

### 6.3 機能受入

- [ ] backend healthが成功する
- [ ] 対象世代に存在するアカウントで、隔離runtimeへ一時配備したTOTP暗号鍵を用いるログイン確認ができる
- [ ] 他世帯の履歴を検索・参照できない
- [ ] 対象世代までの履歴、明細、合計、レシート画像が整合する。KAGOYA画面受入は前項のSSH tunnel経由で行う
- [ ] 画像パスが隔離uploadsを参照し、live uploadsを参照していない
- [ ] 未完了解析がある場合、DB台帳から再投入候補を確認できる
- [ ] DB、uploads、R2 object、live dev/stable/KAGOYAに変更がない

## 7. RPO・RTOの記録

演習開始前に、承認開始時刻を`TZ=Asia/Tokyo date -Is`で記録する。受入成功時に同じ形式で受入完了時刻を記録する。対象generationの日時もJSTとして扱い、差分を計算する。秘密値・レシート内容・endpoint・bucket名は残さない。

| 時刻 | 記録する時点 |
| --- | --- |
| 承認開始時刻 | restore serviceを開始する直前 |
| 対象generation時刻 | helperが選択したgeneration名から取得 |
| 受入完了時刻 | health、login、TOTP、host port非公開を確認した直後 |
| cleanup完了時刻 | container、network、generation、一時secretの不在を確認した直後 |

計算式は`RPO = 承認開始時刻 - 対象generation時刻`、`RTO = 受入完了時刻 - 承認開始時刻`とする。時刻を記録できなかった演習では推測せず`未計測`と記録する。

| 項目 | 記録内容 |
| --- | --- |
| 対象環境 | dev、stable または kagoya-validation |
| 対象世代 | 日時だけ |
| RPO | 演習開始時点と対象世代の差 |
| RTO | 承認開始から隔離health・受入完了までの所要時間 |
| 成否 | 成功、または失敗した検証段階 |
| cleanup | 隔離領域の保持・削除の判断と担当者 |

crypt復旧キットのpasswordまたはsaltを失うと、R2の暗号化backupは復号できない。このリスクはDB・画像backupを残していても回避できないため、復旧キットの保管場所・アクセス可能な担当者・更新時の手順を別途見直す。

## 8. 次の作業

- dev/stableの隔離復旧・login/TOTP受入・明示cleanupは完了。KAGOYAの隔離復旧・login/TOTP受入は[Issue #57-5](https://github.com/yama180sx/receipt-ai-app/issues/984)で実装・受入する。実施時は§7の時刻記録を必須にする
- 保持期間は[Issue #57-3](https://github.com/yama180sx/receipt-ai-app/issues/763)で決定する
