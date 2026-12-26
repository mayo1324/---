"""Builds demo/data.json (not committed): real daily prices plus clearly invented notes and trades."""
import json, os, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
STOCKS = {'NVDA': ('NVIDIA', 'Semiconductors', 'nvidia', '#76B900'), 'AAPL': ('Apple', 'Technology', 'apple', '#111'),
          'LLY': ('Eli Lilly', 'Pharmaceuticals', None, None), 'XOM': ('Exxon Mobil', 'Energy', None, None),
          'NKE': ('Nike', 'Textiles, Apparel & Luxury Goods', 'nike', '#111'), 'LMT': ('Lockheed Martin', 'Aerospace & Defense', None, None),
          'KO': ('Coca-Cola', 'Beverages', 'cocacola', '#D00013'), 'JPM': ('JPMorgan Chase', 'Banking', 'chase', '#117ACA'),
          'BA': ('Boeing', 'Aerospace & Defense', 'boeing', '#1D439C'), 'PFE': ('Pfizer', 'Pharmaceuticals', None, None)}

def fetch(t):
    req = urllib.request.Request(f'https://query1.finance.yahoo.com/v8/finance/chart/{t}?range=3y&interval=1d', headers={'User-Agent': 'Mozilla/5.0'})
    d = json.load(urllib.request.urlopen(req, timeout=20))['chart']['result'][0]
    q = d['indicators']['quote'][0]
    rows = [[datetime.fromtimestamp(s, timezone.utc).strftime('%Y-%m-%d'), *(round(q[k][i], 2) for k in ('open', 'high', 'low', 'close')), q['volume'][i]]
            for i, s in enumerate(d['timestamp']) if q['close'][i]][-655:]
    return t, rows, d['meta']['regularMarketTime'] * 1000

def logo(slug, color):
    p = os.path.join(ROOT, 'node_modules/simple-icons/icons', f'{slug}.svg')
    if not slug or not os.path.exists(p): return None
    import base64, re
    d = re.search(r'<path d="([^"]+)"', open(p).read()).group(1)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 36 36"><path fill="{color}" d="{d}"/></svg>'
    return 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode()).decode()

stocks = {}
with ThreadPoolExecutor(5) as ex:
    for t, rows, at in ex.map(fetch, STOCKS):
        n, ind, slug, col = STOCKS[t]
        stocks[t] = dict(name=n, industry=ind, logo=logo(slug, col), at=at, rows=rows)

recs, n = [], 0
ms = lambda d: int(datetime.fromisoformat(d + 'T18:00:00+00:00').timestamp() * 1000)
def add(kind, t, data, at, id=None):
    global n; n += 1
    recs.append(dict(id=id or f'{kind}:demo-{n}', kind=kind, ticker=t, data=data, updatedAt=at, deleted=False))
def close(t, back): r = stocks[t]['rows'][-back]; return r[0], r[4]
SECT = {'NVDA': 'שבבים', 'LLY': 'בריאות', 'XOM': 'אנרגיה', 'NKE': 'צריכה מחזורית', 'LMT': 'תעופה וביטחון', 'KO': 'צריכה בסיסית'}
NOTES = {
 'NVDA': [(3, 'דוגמה: מחכה לראות אם הביקוש ממרכזי הנתונים ממשיך גם ברבעון הבא.\nמה שמטריד אותי: רוב ההכנסות מגיעות ממעט לקוחות.'), (24, 'דוגמה: נכנסתי אחרי שהמחיר החזיק מעל האזור שבו נעצר פעמיים.')],
 'LLY': [(6, 'דוגמה: התרופות להרזיה הן הסיפור. לבדוק מה קורה עם התחרות.')],
 'XOM': [(9, 'דוגמה: תלויה במחיר הנפט יותר מאשר בעצמה.')],
 'NKE': [(5, 'דוגמה: המלאי יורד, אבל עוד לא ראיתי שהמכירות חוזרות.'), (31, 'דוגמה: עדיין עושה שפלים. לא נוגע.')],
 'LMT': [(12, 'דוגמה: צבר הזמנות גדול. לבדוק את התזרים בדוח הבא.')], 'KO': []}
for i, t in enumerate(SECT):
    d0, _ = close(t, 60)
    add('stock', t, dict(name=stocks[t]['name'], sector=SECT[t], logo=stocks[t]['logo'], addedAt=ms(d0) + i), ms(d0), 'stock:' + t)
    for back, body in NOTES[t]:
        d, _ = close(t, back); add('note', t, dict(body=body, images=[], createdAt=ms(d)), ms(d))
def state(t, s, back): d, c = close(t, back); add('state', t, dict(state=s, at=ms(d), price=c), ms(d))
def trade(t, side, back, q, fee=1): d, c = close(t, back); add('trade', t, dict(side=side, date=d, price=c, qty=q, fee=fee, createdAt=ms(d)), ms(d))
state('NVDA', 'broken', 40); state('NVDA', 'smiling', 24); state('LLY', 'moving', 20); state('XOM', 'smiling', 15); state('NKE', 'broken', 45); state('NKE', 'smiling', 5); state('LMT', 'broken', 12)
trade('NVDA', 'buy', 24, 10); trade('NVDA', 'buy', 15, 5.5); trade('NVDA', 'sell', 6, 6)
trade('LLY', 'buy', 18, 0.75); trade('NKE', 'buy', 40, 20); trade('NKE', 'sell', 28, 20)
add('plan', 'NVDA', dict(body='דוגמה: להחזיק כל עוד היא מעל ממוצע 150. אם הדוח הבא מראה האטה, לבדוק מחדש למה נכנסתי.'), ms(close('NVDA', 3)[0]), 'plan:NVDA')
os.makedirs(os.path.join(ROOT, 'demo'), exist_ok=True)
json.dump(dict(stocks=stocks, records=recs), open(os.path.join(ROOT, 'demo/data.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print({t: (len(s['rows']), s['rows'][-1][0], bool(s['logo'])) for t, s in stocks.items()})
