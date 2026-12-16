"""Build a self-contained, reviewable collection from the approved mockups."""
from html import escape
from pathlib import Path
import json
import re
import importlib.util
import sys

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('review_components', Path(__file__).with_name('review-components.py'))
components = importlib.util.module_from_spec(spec)
spec.loader.exec_module(components)
state_spec = importlib.util.spec_from_file_location('review_screen_states', Path(__file__).with_name('review-screen-states.py'))
screen_states = importlib.util.module_from_spec(state_spec)
state_spec.loader.exec_module(screen_states)

root = Path(__file__).resolve().parent.parent
unified_css = Path(__file__).with_name('review-unified.css').read_text(encoding='utf-8')
screens = [
    ("ホーム", "ui-final-home-preview.html", ""),
    ("買い物履歴", "ui-concept-shopping-history.html", ""),
    ("レシート詳細", "ui-concept-receipt-detail.html", ""),
    ("レシート編集", "ui-concept-receipt-edit.html", ""),
    ("画像と明細", "ui-concept-receipt-image-compare.html", ""),
    ("確認トレイ", "ui-concept-receipt-tray.html", ""),
    ("解析結果の確認", "ui-concept-receipt-review.html", ""),
    ("重複候補の確認", "ui-concept-duplicate-review-preview.html", ""),
    ("未保存時の確認", "ui-concept-unsaved-changes-preview.html", ""),
    ("家計", "ui-concept-household-spending-unified.html", "商品分類別の金額・件数、未確定の内訳も統合します。"),
    ("精算", "ui-concept-settlement.html", ""),
    ("送金を記録", "ui-concept-settlement-transfer-preview.html", ""),
    ("明細を分ける", "ui-concept-item-split.html", ""),
    ("人数が増えた場合", "ui-concept-item-split-four-members.html", "同じ按分画面の表示例です。"),
    ("3人で分ける", "@split3", ""),
    ("4人で分ける（両画面）", "@split4", ""),
    ("5人で分ける", "@split5", ""),
    ("6人で分ける", "@split6", ""),
    ("その他", "ui-concept-more-menu.html", "表示設定の入口を設けます。"),
    ("表示設定", "@settings", ""),
    ("商品分類の確認", "ui-concept-product-classification.html", ""),
    ("分類学習データ", "ui-concept-classification-learning.html", ""),
    ("セキュリティ", "ui-concept-security-settings.html", ""),
    ("招待コード", "ui-concept-login.html", ""),
    ("メンバー選択", "ui-concept-login-member-select.html", ""),
    ("パスワード", "ui-concept-login-password.html", ""),
    ("認証コード", "ui-concept-login-totp-verify.html", ""),
    ("二要素認証の初期設定", "ui-concept-login-totp-setup.html", ""),
    ("生体認証", "ui-concept-biometric-lock.html", ""),
    ("管理メニュー", "ui-concept-admin-menu.html", ""),
    ("手動レシート登録", "ui-concept-admin-manual-receipt.html", "商品ごとのカテゴリ選択（任意）を維持します。"),
    ("標準分類ルール", "ui-concept-admin-classification-rules.html", "既存ルールの編集・無効化と自世帯プレビューを維持します。"),
    ("既存明細の再分類", "ui-concept-admin-reclassification.html", "実行後に結果を表示します。再訪後の履歴表示は未確定です。"),
    ("AI予算・通知", "ui-concept-admin-ai-budget.html", "設定変更理由、管理者管理、試験通知、配送履歴を維持します。利用額はデータ取得方法を確認します。"),
    ("プロンプト管理", "ui-concept-admin-prompts.html", "新しい版、下書き、既存版の上書きの操作を維持します。"),
    ("AIコスト統計", "ui-concept-admin-ai-stats.html", "概算の計算方法とグラフ用の数値は実装前に確認します。"),
    ("読み込み・空・エラー", "@states", ""),
    ("管理画面の編集例", "@flows", ""),
]

settings = '''<div style="max-width:650px;margin:35px auto;font:16px system-ui;color:light-dark(#17233a,#f2f5fa)"><p style="color:light-dark(#245ce5,#8bb2ff)">‹ その他</p><h2>表示設定</h2><p>画面の色を選びます</p><div style="padding:20px;border:1px solid light-dark(#d9e1eb,#455160);border-radius:16px;background:light-dark(#fff,#232b35)"><p>◉ 端末に合わせる</p><p>○ 明るい</p><p>○ 暗い</p><small>この端末の表示設定に従います。</small></div></div>'''

payload = []
for title, name, note in screens:
    if name and name.startswith('@'):
        source = components.split(int(name[-1])) if name.startswith('@split') else getattr(components, name[1:])()
    else:
        source = (root / name).read_text(encoding="utf-8") if name else settings
    source = source.replace('12月14日（日）', '12月14日（月）').replace('12月13日（土）', '12月13日（日）')
    # The source fragments reference an icon library that is not included in the
    # standalone collection. Replace the empty placeholders with local symbols.
    icons = {'search':'⌕', 'receipt-text':'▤', 'shopping-bag':'▣', 'camera':'▣', 'check-check':'✓'}
    source = re.sub(r'<i data-lucide="([^"]+)" aria-hidden="true"></i>', lambda m: '<i aria-hidden="true">'+icons.get(m.group(1), '•')+'</i>', source)
    if not source.lstrip().lower().startswith("<!doctype"):
        # Unify the shared palette while retaining warning and status colors.
        for old, new in {
            "light-dark(#f5f7f8,#171a1e)": "light-dark(#f6f7f8,#16181b)",
            "light-dark(#fff,#22262b)": "light-dark(#ffffff,#22252a)",
            "light-dark(#eef3f8,#2b3037)": "light-dark(#edf3fa,#2b3038)",
            "light-dark(#dce3ea,#3b424b)": "light-dark(#dce2e8,#3b424c)",
        }.items():
            source = source.replace(old, new)
    if name == "ui-concept-admin-manual-receipt.html":
        source = re.sub(r'(<div class="value"><small>数量</small>[12]</div></div>)(</div>)', r'\1<div style="margin-top:6px;font-size:7px;color:var(--m-muted)">カテゴリ（任意）　食品　⌄</div>\2', source)
    if name == "ui-concept-admin-classification-rules.html":
        source = source.replace('<span class="enabled">有効</span>', '<span class="enabled">有効</span><span style="font-size:6px;color:var(--r-blue)">編集　無効化</span>')
        source = source.replace('候補を確認：麦茶 → 飲料', '自世帯でプレビュー　›').replace('世帯の明細でプレビュー：麦茶 → 飲料', '自世帯でプレビュー　›')
    if name == "ui-concept-admin-prompts.html":
        source = source.replace('<span class="save secondary">下書きとして保存</span>', '<span class="save secondary">下書きとして保存</span><span class="save secondary">この版に上書き</span>')
    if name == "ui-concept-household-spending-unified.html":
        extra = '<section class="section"><div class="section-head"><strong>商品分類の内訳</strong><span>分類済み・要確認</span></div><div class="card" style="font-size:8px;line-height:2">食品 ＞ 飲料　¥8,240（18点）<br>日用品 ＞ 洗剤　¥4,380（6点）<br>要確認　¥1,200（2点）</div></section>'
        source = source.replace('<section class="section"><div class="section-head"><strong>最近の買い物</strong>', extra + '<section class="section"><div class="section-head"><strong>最近の買い物</strong>', 1)
        source = source.replace('<div class="trend-card"><div class="chart">', '<div class="trend-card"><div class="chart">', 1)
    if name == "ui-concept-admin-ai-budget.html":
        source = source.replace('今月のAI利用額', '今月のAI利用額（表示案）')
    if name == "ui-concept-admin-reclassification.html":
        source = source.replace('直近の実行結果', '実行後の結果（例）').replace('更新した明細と失敗した明細の詳細は監査記録から確認できます。', '実行結果の件数と明細を確認します。')
    if name == "ui-concept-duplicate-review-preview.html":
        for old, new in {"#fff":"light-dark(#fff,#232b35)", "#f5f7fa":"light-dark(#f5f7fa,#1b2129)", "#182338":"light-dark(#182338,#f1f4f8)", "#69778b":"light-dark(#69778b,#bbc5d3)", "#e0e6ee":"light-dark(#e0e6ee,#455160)", "#e5eaf1":"light-dark(#e5eaf1,#455160)"}.items():
            source = re.sub(re.escape(old) + r'(?![0-9a-fA-F])', lambda _: new, source)
    if name == "ui-concept-unsaved-changes-preview.html":
        for old, new in {"#171a1f":"light-dark(#f5f7fa,#171a1f)", "#eef2f8":"light-dark(#17233a,#eef2f8)", "#20262e":"light-dark(#f5f7fa,#20262e)", "#272f39":"light-dark(#fff,#272f39)", "#292f38":"light-dark(#fff,#292f38)", "#303a46":"light-dark(#edf3fa,#303a46)", "#abb6c6":"light-dark(#61718a,#abb6c6)", "#aab5c5":"light-dark(#61718a,#aab5c5)"}.items():
            source = source.replace(old, new)
    if name == "ui-final-home-preview.html":
        source = source.replace('<label class="theme" for="theme">', '<label class="theme" style="display:none" for="theme">')
    if name == "ui-concept-receipt-image-compare.html":
        source = source.replace('<div class="web"><div class="browserbar">', '<div class="web browser"><div class="browserbar">')
    # Supplement both illustrated layouts in-place, rather than relying on review notes.
    additions = {
        "ui-concept-household-spending-unified.html": ('商品分類の内訳', '食品 ＞ 飲料　¥8,240（18点）<br>日用品 ＞ 洗剤　¥4,380（6点）<br>未確定　¥1,200（2点）　確認する ›'),
        "ui-concept-admin-ai-budget.html": ('管理者と配送履歴', '管理者一覧　山本さん　削除<br>管理者を追加　／　変更理由を入力<br>通知配送履歴　試験通知：成功　／　過去の通知：失敗'),
        "ui-concept-more-menu.html": ('設定', '表示　›　端末に合わせる・明るい・暗い'),
    }
    if name in additions:
        heading, body = additions[name]
        extra = '<section class="review-extra"><strong>' + heading + '</strong><div>' + body + '</div></section>'
        source, count = re.subn(r'(</main>)', lambda m: extra + m.group(1), source)
        assert count == 2, (name, count)
    if name == "ui-concept-household-spending-unified.html":
        # The earlier single-layout insertion is replaced by the two-layout section above.
        source = source.replace('<section class="section"><div class="section-head"><strong>商品分類の内訳</strong><span>分類済み・要確認</span></div><div class="card" style="font-size:8px;line-height:2">食品 ＞ 飲料　¥8,240（18点）<br>日用品 ＞ 洗剤　¥4,380（6点）<br>要確認　¥1,200（2点）</div></section>', '')
    # The sample illustrations use different variable prefixes. Unify semantic
    # palette tokens without changing intentional status and image colors.
    palette = {'bg':'light-dark(#f6f7f8,#16181b)', 'panel':'light-dark(#ffffff,#22252a)', 'soft':'light-dark(#edf3fa,#2b3038)', 'text':'light-dark(#17202d,#f1f4f8)', 'muted':'light-dark(#526274,#c3ccd7)', 'line':'light-dark(#dce2e8,#495563)', 'blue':'light-dark(#245ce5,#96b9ff)', 'blue-soft':'light-dark(#e8f0ff,#263755)'}
    def unify_token(match):
        return match.group(1) + palette[match.group(2)]
    source = re.sub(r'(--[a-z]+-(blue-soft|bg|panel|soft|text|muted|line|blue)\s*:\s*)light-dark\([^)]*\)', unify_token, source)
    # Solid primary controls keep white text in both themes. Text links use the
    # theme-specific blue token for contrast against their background.
    source = re.sub(r'(background(?:-color)?\s*:\s*)var\(--[a-z]+-blue\)', r'\1#245ce5', source)
    # These drawings are shown within a review page, so increase the smallest
    # labels consistently; actual app typography still needs device testing.
    def unify_font(match):
        size = int(match.group(2))
        return match.group(1) + str(11 if size <= 10 else 12 if size <= 12 else 14 if size <= 14 else 16 if size <= 18 else size) + 'px'
    source = re.sub(r'(font-size\s*:\s*)([5-9]|1[0-8])px\b', unify_font, source)
    source = re.sub(r'(font\s*:\s*)([5-9]|1[0-8])px(?=/)', unify_font, source)
    if name == 'ui-concept-duplicate-review-preview.html':
        source = source.replace('background:white', 'background:light-dark(#ffffff,#22252a)').replace('color:white', 'color:#ffffff')
        for old,new in {'#fff1df':'light-dark(#fff1df,#473521)','#94520d':'light-dark(#94520d,#ffcb8b)','#e8f0ff':'light-dark(#e8f0ff,#263755)','#f0ebfb':'light-dark(#f0ebfb,#382d4b)','#7150a8':'light-dark(#7150a8,#cdb5f4)','#f4f1e9':'light-dark(#f4f1e9,#37342c)','#927f68':'light-dark(#705f4e,#e5d3ba)','#78879b':'light-dark(#526274,#c3ccd7)'}.items():
            source = source.replace(old,new)
    shared_css = '''<style>.review-extra{margin:12px 0;padding:12px;border:1px solid light-dark(#dce2e8,#485361);border-radius:10px;background:light-dark(#fff,#22252a);color:light-dark(#17233a,#f1f4f8);font:10px/1.8 system-ui,sans-serif}.review-extra strong{display:block;font-size:11px;margin-bottom:4px}</style>'''
    source = source.replace('</head>', shared_css + '</head>', 1) if '</head>' in source else shared_css + source
    # A single, last-in-cascade stylesheet applies the same semantic controls,
    # surfaces, navigation and state colors to every illustrated screen.
    common = '<style>' + unified_css + '</style>'
    source = source.replace('</head>', common + '</head>', 1) if '</head>' in source else source + common
    standalone = source.lstrip().lower().startswith("<!doctype")
    payload.append({"title": title, "source": source, "standalone": standalone, "note": note, "states": screen_states.make(title, components, unified_css)})

document = r'''<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RecAIpt 全画面案</title><style>
:root{color-scheme:light dark;--bg:light-dark(#f3f6fa,#171b22);--panel:light-dark(#fff,#252d37);--text:light-dark(#17233a,#f1f4f8);--muted:light-dark(#5f6e80,#b7c3d1);--border:light-dark(#dce3eb,#43505e);--blue:light-dark(#245ce5,#9cbdff)}*{box-sizing:border-box}body{margin:0;color:var(--text);background:var(--bg);font-family:system-ui,sans-serif}header{padding:16px 22px;background:var(--panel);border-bottom:1px solid var(--border)}h1{font-size:19px;margin:0}header p{font-size:12px;color:var(--muted);margin:4px 0}.layout{display:grid;grid-template-columns:240px minmax(0,1fr);min-height:calc(100vh - 75px)}aside{padding:16px;background:var(--panel);border-right:1px solid var(--border)}label{display:block;font-size:12px;color:var(--muted);margin-bottom:6px}select{width:100%;padding:9px;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:8px;font:inherit}nav{display:grid;gap:3px;margin-top:14px}nav button{border:0;background:transparent;color:var(--text);padding:8px;text-align:left;border-radius:7px;cursor:pointer}nav button[aria-current=true]{background:light-dark(#eaf1ff,#293c5c);color:var(--blue);font-weight:700}main{padding:15px;min-width:0}.status{font-size:12px;color:var(--muted);line-height:1.6;margin:0 0 10px}iframe{width:100%;height:calc(100vh - 145px);min-height:600px;border:1px solid var(--border);border-radius:12px;background:var(--panel)}@media(max-width:750px){.layout{grid-template-columns:1fr}aside{border-right:0;border-bottom:1px solid var(--border)}nav{display:flex;overflow:auto}nav button{white-space:nowrap}iframe{height:800px}}
</style></head><body><header><h1>RecAIpt 全画面案</h1><p>スマートフォンとWebの画面をまとめて確認できます</p></header><div class="layout"><aside><label for="theme">確認用の表示色</label><select id="theme"><option value="system">端末に合わせる</option><option value="light">明るい</option><option value="dark">暗い</option></select><label for="zoom" style="margin-top:12px">確認用の拡大</label><select id="zoom"><option value="1">標準</option><option value="1.25">125%</option><option value="1.5">150%</option><option value="2">200%</option></select><label for="state" style="margin-top:12px">画面の状態</label><select id="state"></select><nav id="nav" aria-label="画面一覧"></nav></aside><main><p class="status" id="status"></p><iframe id="view" title="画面案" sandbox="allow-scripts"></iframe></main></div><script>
const screens=__SCREENS__;
const nav=document.getElementById('nav'), theme=document.getElementById('theme'), zoom=document.getElementById('zoom'), state=document.getElementById('state'), view=document.getElementById('view'), status=document.getElementById('status');
let selected=0;
function statesForScreen(){
 state.replaceChildren();
 const normal=document.createElement('option'); normal.value='normal'; normal.textContent='通常'; state.appendChild(normal);
 screens[selected].states.forEach((s,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=s.label;state.appendChild(o)});
 state.value='normal';
}
function draw(){
 const item=screens[selected], mode=theme.value, scheme=mode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode;
 const variant=state.value==='normal'?null:item.states[Number(state.value)];
 let source=variant?variant.source:item.source;
 if(!variant && item.standalone){
  source=source.replace(/<html\b[^>]*>/i,'<html lang="ja" data-theme="'+scheme+'">');
  source=source.replace('</head>','<style>:root{color-scheme:'+scheme+' !important}</style></head>');
 }else{
  source='<!doctype html><html lang="ja" data-theme="'+scheme+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{color-scheme:'+scheme+'}body{margin:0;padding:18px;background:light-dark(#fff,#181818);color:light-dark(#17233a,#f2f5fa);font-family:system-ui,sans-serif}</style></head><body>'+source+'</body></html>';
 }
 source=source.replace('</head>','<style>body{zoom:'+zoom.value+'}</style></head>');
 view.srcdoc=source; view.title=item.title+(variant?'：'+variant.label:''); status.textContent='画面案：'+item.title+(variant?'（'+variant.label+'）':'')+'。ボタンは見た目の例です。'+(item.note?' '+item.note:'');
 [...nav.children].forEach((b,i)=>b.setAttribute('aria-current',String(i===selected)));
}
screens.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.textContent=s.title;b.addEventListener('click',()=>{selected=i;statesForScreen();draw()});nav.appendChild(b)});
theme.addEventListener('change',draw);zoom.addEventListener('change',draw);state.addEventListener('change',draw);matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(theme.value==='system')draw()});statesForScreen();draw();
</script></body></html>'''

data = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")
output = root / "final-draft" / "all-screens-review-complete.html"
output.write_text(document.replace("__SCREENS__", data), encoding="utf-8")
print(f"Created {output.name}: {len(payload)} screens")
