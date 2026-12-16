"""Additional review illustrations; example data only."""
from html import escape

STYLE = '''<style>
.review-kit{--bg:light-dark(#f6f7f8,#16181b);--panel:light-dark(#fff,#22252a);--soft:light-dark(#edf3fa,#2b3038);--ink:light-dark(#17202d,#f1f4f8);--muted:light-dark(#526274,#c3ccd7);--line:light-dark(#dce2e8,#495563);--accent:light-dark(#245ce5,#96b9ff);color:var(--ink);font:14px/1.6 system-ui,sans-serif}.review-kit *{box-sizing:border-box}.review-kit h2{margin:0 0 6px}.review-kit h3{margin:0 0 12px;font-size:18px}.review-kit p{margin:4px 0 12px;color:var(--muted)}.review-kit .compare{display:grid;grid-template-columns:minmax(260px,360px) minmax(0,1fr);gap:20px;align-items:start}.review-kit .frame{background:var(--bg);border:1px solid var(--line);border-radius:18px;overflow:hidden}.review-kit .frame-label{font-size:13px;color:var(--muted)}.review-kit .top{padding:14px 16px;border-bottom:1px solid var(--line);background:var(--panel);font-weight:700}.review-kit .shell{display:flex}.review-kit .side{width:150px;flex-shrink:0;padding:16px;background:var(--panel);border-right:1px solid var(--line);color:var(--muted);line-height:2.8}.review-kit .main{padding:18px;min-width:0;flex:1}.review-kit .card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:16px;margin:12px 0}.review-kit .row{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)}.review-kit .row:last-child{border:0}.review-kit .row span{min-width:0;overflow-wrap:anywhere}.review-kit .tag{color:var(--accent);background:var(--soft);border-radius:8px;padding:3px 8px}.review-kit .button{display:inline-block;border:1px solid var(--line);border-radius:9px;padding:9px 14px;background:var(--panel);color:var(--ink);margin:5px 5px 0 0}.review-kit .primary{background:#245ce5;color:white;border-color:#245ce5}.review-kit .nav{display:flex;justify-content:space-around;gap:3px;background:var(--panel);border-top:1px solid var(--line);padding:13px 4px;font-size:11px}.review-kit .note{font-size:12px;color:var(--muted)}.review-kit .warning{border-left:4px solid #bf6414}.review-kit .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.review-kit .grid .card{margin:0}.review-kit .nums{font-variant-numeric:tabular-nums}.review-kit .field{border:1px solid var(--line);border-radius:8px;padding:10px;margin-top:5px;background:var(--panel)}@media(max-width:850px){.review-kit .compare{grid-template-columns:1fr}.review-kit .side{width:92px;font-size:11px;padding:8px}.review-kit .grid{grid-template-columns:1fr}}
</style>'''
NAV = '<div class="nav"><span>⌂ ホーム</span><span>▤ 買い物</span><span>＋ 撮影</span><span>◉ 家計</span><span>••• その他</span></div>'
SIDE = '<aside class="side"><strong>RecAIpt</strong><br>⌂ ホーム<br>▤ 買い物履歴<br>◉ 家計を見る<br>⇄ 精算<br>••• その他</aside>'

def frames(title, description, phone, web):
    return STYLE + '<div class="review-kit"><h2>'+title+'</h2><p>'+description+'</p><div class="compare"><section><div class="frame-label">スマートフォン</div><div class="frame"><div class="top">RecAIpt</div><div class="main">'+phone+'</div>'+NAV+'</div></section><section><div class="frame-label">Web</div><div class="frame"><div class="top">RecAIpt</div><div class="shell">'+SIDE+'<div class="main">'+web+'</div></div></div></section></div></div>'

def split(n):
    names=['あき','ゆい','けん','さき','なお','はる'][:n]
    base, rest=divmod(1025,n)
    amounts=[base+rest]+[base]*(n-1)
    rows=''.join('<div class="row"><span>'+x+'さん'+('（端数負担）' if i==0 else '')+'</span><strong class="nums">¥'+str(amounts[i])+'</strong></div>' for i,x in enumerate(names))
    item_base,item_rest=divmod(198,n)
    item_amounts=[item_base+item_rest]+[item_base]*(n-1)
    item_rows=''.join('<div class="row"><span>'+x+'さん</span><strong class="nums">¥'+str(item_amounts[i])+'</strong></div>' for i,x in enumerate(names))
    members='、'.join(x+'さん' for x in names)
    content='<p>‹ レシート詳細</p><h3>明細の負担を分ける</h3><div class="card"><strong>スーパーみなみ</strong><p>購入金額 ¥1,025</p></div><div class="card"><strong>負担する人　'+str(n)+'人</strong><p>'+members+'</p><span class="button">＋ 人を追加・変更</span></div><div class="card"><strong>品目ごとの負担　食パン ¥198</strong><p>金額・割合を調整できます。</p>'+item_rows+'<p class="note">この品目の端数 '+str(item_rest)+'円はあきさんに割り当てています。</p><span class="button">この品目を均等に分ける</span></div><div class="card"><strong>買い物の負担額（全品合計）</strong><p>合計は各品目を調整した後の例です。</p>'+rows+'<div class="row"><strong>負担合計</strong><strong>¥1,025</strong></div><p class="note">あきさんには端数を含めています。</p><span class="button">全品を均等に分ける</span></div><span class="button">キャンセル</span><span class="button primary">負担を保存</span>'
    return frames(str(n)+'人で負担を分ける例','人数に応じて折り返し、金額と合計を確認できます。金額は説明用の例です。',content,content)

def settings():
    content='<p>‹ その他</p><h3>表示設定</h3><p>画面の色を選びます。</p><div class="card"><div class="row"><span>◉　端末に合わせる</span><span class="tag">選択中</span></div><div class="row"><span>○　明るい</span></div><div class="row"><span>○　暗い</span></div></div><p class="note">この端末に保存します。初期設定は端末に合わせます。</p>'
    return frames('表示設定','色の設定はその他の設定内に置く案です。',content,content)

def states():
    cards=[('読み込み中','買い物を読み込んでいます…',''),('空の状態','まだ買い物はありません。レシートを撮影して記録できます。','レシートを撮影'),('取得できない','買い物を読み込めませんでした。通信を確認してもう一度お試しください。','再試行'),('保存できない','変更は画面に残っています。通信を確認してもう一度保存してください。','もう一度保存'),('画像を表示できない','画像を読み込めませんでした。明細はそのまま確認できます。','画像を再読み込み'),('入力の確認','金額を入力してください。入力した内容は保持されます。','入力欄へ戻る')]
    parts=[]
    for title,desc,action in cards:
        parts.append('<section class="card'+(' warning' if title in ('取得できない','保存できない','画像を表示できない','入力の確認') else '')+'"><strong>'+title+'</strong><p>'+desc+'</p>'+('<span class="button">'+action+'</span>' if action else '')+'</section>')
    content='<p>‹ 買い物履歴</p><h3>読み込み・空・失敗の表示例</h3><p>各カードは別々の状態を並べた確認用の例です。</p><div class="grid">'+''.join(parts)+'</div>'
    return frames('共通の操作状態','読み込み、データなし、失敗と再試行の表示例です。',content,content)

def flows():
    content='''<p>‹ 管理者メニュー</p><h3>編集と確認の例</h3><div class="card"><strong>標準分類ルールを編集</strong><p>キーワード</p><div class="field">麦茶</div><p>商品種別</p><div class="field">飲料　⌄</div><p>優先度・変更理由</p><div class="field">50　／　分類を調整</div><span class="button">自世帯でプレビュー</span><span class="button primary">変更を保存</span><span class="button">無効化</span></div><div class="card"><strong>プロンプトの版を編集</strong><p>識別名</p><div class="field">標準レシート読取 v5</div><p>指示文</p><div class="field">店舗名、日付、金額、明細を読み取る…</div><span class="button primary">新しい版として保存して使用</span><span class="button">下書きとして保存</span><span class="button">この版に上書き</span><p class="note">使用中の版に上書きすると次回の解析に反映されます。</p></div><div class="card"><strong>AI予算管理者</strong><div class="row"><span>山本さん</span><span>削除</span></div><span class="button">管理者を追加</span><p>追加・削除時は変更理由を入力します。</p></div>'''
    return frames('管理画面の編集例','設定内容と保存・確認操作の画面例です。',content,content)
