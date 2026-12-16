"""Screen-specific review states, rendered as static design illustrations."""
from html import escape

# State applicability is explicit so a zero-data example is not shown on forms
# or on an explanatory/dialog-only illustration.
GROUPS = {
 'list': ['ホーム','買い物履歴','確認トレイ','家計','精算','商品分類の確認','分類学習データ','AIコスト統計'],
 'editable_list': ['標準分類ルール','プロンプト管理'],
 'detail': ['レシート詳細','画像と明細','重複候補の確認'],
 'form': ['レシート編集','解析結果の確認','送金を記録','明細を分ける','人数が増えた場合','3人で分ける','4人で分ける（両画面）','5人で分ける','6人で分ける','手動レシート登録','AI予算・通知','管理画面の編集例'],
 'task': ['既存明細の再分類'],
 'auth': ['招待コード','メンバー選択','パスワード','認証コード','二要素認証の初期設定','生体認証','セキュリティ'],
 'local_settings': ['表示設定'],
 'static': ['未保存時の確認','その他','管理メニュー','読み込み・空・エラー'],
}
APPLICABLE = {
 'list': ['loading','empty','error'],
 'editable_list': ['loading','empty','error','save_error','validation'],
 'detail': ['loading','error','image_error'],
 'form': ['loading','error','save_error','validation'],
 'task': ['loading','error','save_error'],
 'auth': ['loading','error','validation'],
 'local_settings': ['save_error'],
 'static': [],
}
SUBJECT = {
 'ホーム':'ホームの情報','買い物履歴':'買い物履歴','レシート詳細':'レシートの明細','レシート編集':'レシートの内容',
 '画像と明細':'画像と明細','確認トレイ':'確認待ち','解析結果の確認':'解析結果','重複候補の確認':'重複候補',
 '家計':'家計の集計','精算':'精算情報','送金を記録':'送金記録','明細を分ける':'按分の内容','人数が増えた場合':'按分の内容',
 '商品分類の確認':'確認する商品','分類学習データ':'分類学習データ','手動レシート登録':'手動登録の内容',
 '標準分類ルール':'標準分類ルール','既存明細の再分類':'再分類の実行','AI予算・通知':'AI予算と通知設定',
 'プロンプト管理':'プロンプトの版','AIコスト統計':'AIコスト統計','管理画面の編集例':'設定の内容',
 '招待コード':'招待コード','メンバー選択':'メンバー','パスワード':'ログイン','認証コード':'認証コード',
 '二要素認証の初期設定':'二要素認証','生体認証':'生体認証','セキュリティ':'セキュリティ設定',
}
EMPTY = {
 'ホーム':('まだ買い物の記録がありません。','レシートを撮影'),
 '買い物履歴':('条件に合う買い物はありません。検索条件を変えるか、新しく記録してください。','検索条件を見直す'),
 '確認トレイ':('確認が必要なレシートはありません。','ホームへ戻る'),
 '家計':('この月の買い物はありません。','月を変更'),
 '精算':('この月の精算対象はありません。','月を変更'),
 '商品分類の確認':('確認が必要な商品はありません。','条件を見直す'),
 '分類学習データ':('表示できる学習データはありません。','条件を見直す'),
 'AIコスト統計':('表示する利用記録はありません。','管理者メニューへ'),
 '標準分類ルール':('登録されたルールはありません。','ルールを追加'),
 'プロンプト管理':('表示する版はありません。','新しい版を作成'),
}
EXAMPLES = {
 'レシート編集':'店舗名：スーパーみなみ　／　合計：¥3,842',
 '解析結果の確認':'店舗名：スーパーみなみ　／　電話番号：011-123-4567',
 '送金を記録':'山本さん → 花子さん　／　3,000円（送金は行いません）',
 '手動レシート登録':'店舗名：スーパーみなみ　／　商品：牛乳　／　カテゴリ：食品',
 '標準分類ルール':'キーワード：麦茶　／　商品種別：飲料',
 'プロンプト管理':'識別名：標準レシート読取 v5　／　指示文：入力した内容',
 'AI予算・通知':'月額予算：1,000円　／　変更理由：入力した内容',
 '管理画面の編集例':'入力した設定内容',
 '表示設定':'画面の色：暗い',
}
LABELS={'loading':'読み込み中','empty':'データなし','error':'取得・処理エラー','image_error':'画像の取得エラー','save_error':'保存・実行エラー','validation':'入力の確認'}

def group(title):
    matches=[k for k,v in GROUPS.items() if title in v]
    assert len(matches)==1,(title,matches)
    return matches[0]

def variant(title,kind,components,common_css):
    subject=SUBJECT.get(title,'按分の内容' if '人で分ける' in title else title)
    if kind=='loading': heading='読み込み中';message=subject+'を読み込んでいます。'; action=''
    elif kind=='empty': heading='表示する内容がありません';message,action=EMPTY[title]
    elif kind=='error':
        heading='読み込めませんでした';message=subject+'を確認できませんでした。通信や入力内容を確認して、もう一度お試しください。';action='もう一度試す'
        if title=='生体認証': message='生体認証を完了できませんでした。もう一度試すか、ログイン画面へ戻ってください。'; action='もう一度試す'
    elif kind=='image_error': heading='画像を表示できません';message='画像を読み込めませんでした。画像以外の内容は引き続き確認できます。';action='画像を再読み込み'
    elif kind=='save_error':
        heading='保存または実行できませんでした';message='入力した内容は画面に残っています。通信を確認してもう一度お試しください。';action='もう一度試す'
        if '分ける' in title or title=='人数が増えた場合':
            message='一部の明細が保存された可能性があります。保存状況を確認してから、未保存の内容を保存してください。';action='保存状況を確認'
        if title=='既存明細の再分類':
            message='処理が完了したか確認できませんでした。結果を確認してから再実行してください。';action='結果を確認'
        if title=='表示設定':
            message='この端末に表示設定を保存できませんでした。もう一度お試しください。';action='もう一度保存'
    else: heading='入力内容を確認してください';message='必要な項目や入力形式を確認してください。入力した内容は保持されます。';action='入力欄へ戻る'
    sample=''
    if kind in ('save_error','validation'):
        example=EXAMPLES.get(title,'入力した負担額と対象者' if '分ける' in title or title=='人数が増えた場合' else '入力した内容')
        sample='<div class="card"><strong>入力内容</strong><p>'+escape(example)+'</p></div>'
    if kind=='image_error': sample='<div class="card"><strong>店舗名</strong><p>スーパーみなみ　／　合計 ¥3,842</p></div>'
    warning=' warning' if kind not in ('loading','empty') else ''
    button='<span class="button primary">'+escape(action)+'</span>' if action else ''
    content='<p>‹ 前の画面</p><h3>'+escape(title)+'</h3>'+sample+'<section class="card'+warning+'"><strong>'+escape(heading)+'</strong><p>'+escape(message)+'</p>'+button+'</section>'
    web_content=content
    if title=='生体認証':
        web_content='<h3>生体認証</h3><div class="card"><strong>Web版にロック画面はありません</strong><p>認証が必要な場合は通常のログイン画面を使用します。</p></div>'
    src=components.frames(title+'：'+LABELS[kind]+'の例','状態に応じた表示の例です。操作は見た目の確認用です。',content,web_content)
    return src+'<style>'+common_css+'</style>'

def make(title,components,common_css):
    return [{'label':LABELS[k], 'source':variant(title,k,components,common_css)} for k in APPLICABLE[group(title)]]
