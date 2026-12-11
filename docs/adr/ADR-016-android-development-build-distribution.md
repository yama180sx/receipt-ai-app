# ADR-016: Android development buildと限定APK配布

## Status

Accepted（Issue #94-6）

## Context

Issue #118-2-1のKAGOYA VPS検証では、Android Expo GoがTailscale経由のMetroへ接続要求を出せず、同じ端末のVPN内Webは利用できた。Expo GoをAndroid実機検証の唯一の経路にできない。

## Decision

- Androidは`expo-dev-client`を使うdevelopment buildを実機検証の標準とする。
- `development`はT320 dev用Metroを使う内部配布APK、`production-development`はproduction専用Metroを使う内部配布APK、`stable`はbundleを内包する内部配布APKとする。Google Play公開は本決定の対象外である。
- Android packageは`jp.yama180sx.recaipt`、初期`versionCode`は1とする。
- `production-development`はT320 dev APKを上書きしない専用Android packageとdevelopment-client schemeを使う。既存KAGOYA APKと同じpackage IDとschemeを維持し、更新時の再インストールを避ける。標準のEAS `preview`環境に管理する公開API設定だけをAPKへ含める。旧EAS profile名`kagoya-development`は移行中のaliasとして残す。
- 現在のVPN内HTTP APIへ接続するため、Androidでcleartext HTTPを許可する。APIはTailscale等VPN内のfrontend Nginx `/api`だけへ向け、公開HTTP endpointやSecretをGitへ記録しない。
- iPhoneのExpo GoとWebは同じフロントエンドコードを継続して利用する。

## Consequences

- Web、iPhone Expo Go、Android development buildは同一のReact Native/Expoコードを共有し、Android専用UIを複製しない。
- EAS build、APK配布、署名情報の設定は外部状態を変更するため、mainマージ後に明示承認を得て実行する。
- APKを端末へ配布する前に、VPN接続下でログイン、TOTP、画像選択・撮影、アップロード、解析結果表示をtest-only dataで確認する。
- production APKの受入は、productionのmaintenance windowと承認されたtest-only dataを使って行う。
- production環境名とprovider名の分離は[ADR-022](ADR-022-production-environment-on-kagoya.md)に従う。既存native identityを別packageへ変更する場合は別の明示的な移行判断を行う。
