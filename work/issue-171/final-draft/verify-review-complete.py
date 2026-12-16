import json, re, subprocess
from html.parser import HTMLParser
from pathlib import Path
p=Path(__file__).with_name('all-screens-review-complete.html').read_text(encoding='utf-8')
script=re.search(r'<script>\n(const screens=.*?)</script></body>',p,re.S).group(1)
screens=json.loads(re.search(r'^const screens=(.*?);\nconst nav=',script,re.S).group(1))
assert len(screens)==38 and len({s['title'] for s in screens})==38
for s in screens:
 class Counter(HTMLParser):
  def __init__(self): super().__init__(); self.tags=0
  def handle_starttag(self,tag,attrs): self.tags+=1
 parser=Counter();parser.feed(s['source']);assert parser.tags>10,s['title']
 assert 'data-lucide=' not in s['source'],s['title']
 assert 'Shared visual rules for the review illustrations' in s['source'],s['title']
 assert not re.search(r'(?:src|href)=["\']https?://',s['source']),s['title']
 assert not re.search(r'font-size\s*:\s*[5-9]px\b',s['source']),s['title']
checks={'手動レシート登録':('カテゴリ（任意）',4),'標準分類ルール':('編集　無効化',2),'家計':('商品分類の内訳',2),'その他':('端末に合わせる・明るい・暗い',2),'AI予算・通知':('管理者一覧',2),'表示設定':('端末に合わせる',2),'読み込み・空・エラー':('保存できない',2),'管理画面の編集例':('この版に上書き',2)}
for title,(term,n) in checks.items():
 source=next(s['source'] for s in screens if s['title']==title);assert source.count(term)>=n,(title,term,source.count(term))
for n in range(3,7):
 source=next(s['source'] for s in screens if s['title'].startswith(f'{n}人で分ける'))
 assert source.count('¥1,025')>=2
 amounts=[int(x.replace(',','')) for x in re.findall(r'<strong class="nums">¥([\d,]+)</strong>',source)]
 assert len(amounts)==4*n and sum(amounts[:n])==198 and sum(amounts[n:2*n])==1025,(n,amounts)
 assert sum(amounts[2*n:3*n])==198 and sum(amounts[3*n:])==1025,(n,amounts)
assert all('12月14日（日）' not in s['source'] and '12月13日（土）' not in s['source'] for s in screens)
Path('/tmp/issue171-complete-script.js').write_text(script)
subprocess.run(['node','--check','/tmp/issue171-complete-script.js'],check=True)
print('PASS: 38 distinct screen data; HTML parsed; icons local; key content in both views; 3–6 person arithmetic; dates; JavaScript syntax')
