"""Gathers world and market news into page/data/world.json: [{topic, title, source, at, summary, url, image}], newest first.
Usage: world-news.py   (after market-pack.py, whose company news is searched too). Hebrew titles come from page/world-he.json.
It lists the headlines worth translating in page/data-parts/titles.txt as "number|headline".
world-news.py --hebrew FILE   takes the answers, "number|Hebrew headline" a line, into world-he.json and world.json."""
import glob, hashlib, json, os, re, runpy, sys, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(HERE, '../page')
HE, ASKED = os.path.join(PAGE, 'world-he.json'), os.path.join(PAGE, 'data-parts/titles.json')
def save(path, v, **k): json.dump(v, open(path, 'w'), ensure_ascii=False, **k)

def hebrew(answers):
    asked, he, bad = json.load(open(ASKED)), json.load(open(HE)) if os.path.exists(HE) else {}, 0
    for line in open(answers):
        i, _, text = line.strip().partition('|')
        if i.isdigit() and int(i) < len(asked) and re.search('[א-ת]', text) and len(text) < 250: he[asked[int(i)]] = text.strip()
        elif line.strip(): bad += 1
    f = os.path.join(PAGE, 'data/world.json'); w = json.load(open(f))
    for n in w['news']:
        if n['url'] in he: n['he'] = he[n['url']]
    save(f, w, separators=(',', ':'))
    # Only stories still on the page are worth keeping.
    save(HE, {n['url']: he[n['url']] for n in w['news'] if n['url'] in he}, indent=0)
    print('in Hebrew', sum('he' in n for n in w['news']), 'of', len(w['news']), 'lines not understood', bad)
if '--hebrew' in sys.argv: hebrew(sys.argv[-1]); sys.exit()
sys.argv = ['x', '/none', '60']
m = runpy.run_path(os.path.join(HERE, 'market-pack.py'), run_name='lib')
OUT, KEEP, get, j = m['OUT'], m['KEEP'], m['get'], m['j']

PAGES = ['news', 'economy', 'topic/latest-news', 'topic/stock-market-news', 'topic/tech', 'topic/crypto', 'topic/earnings', 'topic/housing-market', 'topic/yahoo-finance-originals',
         *('sectors/' + s for s in ('energy', 'technology', 'healthcare', 'industrials', 'real-estate', 'utilities', 'financial-services', 'basic-materials', 'consumer-cyclical', 'consumer-defensive', 'communication-services'))]
TICKERS = ['NG=F', 'GC=F', 'SI=F', 'HG=F', 'ZW=F', 'BZ=F', '^GSPC', '^IXIC', '^DJI', '^VIX', '^TNX', 'EURUSD=X', 'ILS=X', 'JPY=X', 'USO', 'GLD', 'TLT', 'XLE', 'SPY', 'QQQ', 'FXI', 'EEM', 'ITA', 'IBIT', 'COIN', 'EIS', 'UNG', 'BNO', 'XOP', 'OIH', 'DBC', 'DBA', 'GDX', 'SLV', 'KRE', 'XHB', 'TSM', 'ASML', 'EWJ', 'VGK', 'INDA', 'UUP', 'URA', 'NLR', 'ETHA', 'SMH', 'IGV', 'LNG', 'XOM', 'CVX', 'LMT', 'RTX', 'HYG', 'EWY', 'EWZ']
# The first match names the topic, so the narrow ones come first.
TOPICS = [
    ('israel', r"\bIsrael|Tel Aviv|\bGaza|Hezbollah|\bshekel"),
    ('world', r"\bIran|\bRussia|Ukrain|\bwar\b|ceasefire|sanction|\bNATO\b|missile|Pentagon|Venezuel|\bOPEC\W.*(war|strike)|geopolit|Middle East|Hormuz|Taiwan Strait|tariff|trade deal|export (ban|control|curb)|White House|Congress|Senate|\bTrump\b|military|defen[sc]e budget"),
    ('oil', r"\boil\b|crude|\bOPEC|\bgas price|natural gas|\bLNG\b|gasoline|diesel|refiner|drill|barrel|pipeline|nuclear|uranium|power grid|electricity"),
    ('crypto', r"bitcoin|crypto|ethereum|stablecoin|blockchain|\bXRP\b|solana"),
    ('metals', r"\bgold\b|\bsilver\b|copper|lithium|rare earth|\bsteel\b|alumin|wheat|\bcorn\b|soybean|coffee|cocoa|commodit|platinum"),
    ('asia', r"\bChina|chinese|Beijing|Hong Kong|\bJapan|Nikkei|\bIndia\b|\bKorea|Taiwan|\byen\b"),
    ('europe', r"\bEurope|\bECB\b|\bEU\b|Germany|\bUK\b|Britain|France|\bFTSE|\bDAX\b|\beuro\b"),
    ('economy', r"\bFed\b|Federal Reserve|inflation|interest rate|\brates?\b (cut|hike)|\bCPI\b|\bPCE\b|\bGDP\b|jobs? (report|market)|unemploy|recession|econom|treasur|bond|yield|mortgage|consumer (spending|confidence)|\bdollar\b|holiday sales|housing|home (price|sale)"),
    ('tech', r"\bAI\b|artificial intelligence|\bchips?\b|semiconductor|OpenAI|Anthropic|data cent|robot|software|quantum|Nvidia|Apple|Google|Microsoft|Meta\b|Tesla|SpaceX|Amazon"),
    ('markets', r"stock market|\bstocks\b|S&P 500|Nasdaq|Dow\b|Wall Street|\bIPO\b|\bETFs?\b|rally|sell-?off|investors"),
]
TOPICS = [(k, re.compile(p, re.I if k != 'world' else 0)) for k, p in TOPICS]
SKIP = re.compile(r"\$[\d,]+ (in|a|per|invested|portfolio|month)|retire|401\(k\)|social security|my (husband|wife|mom|dad)|dividend (stock|king|aristocrat)|better buy|stocks? to buy|credit card|savings account|CD rates|(stock|shares?) (may|might|could) (trade|be)|class action|horoscope|should you (buy|sell)|\bhere'?s (why|how) (i|you)\b|grandchild|roth ira|estate planning|prenup|\b\d+ [\w&.\- ]{0,40}\b(stocks|funds)\b|make you rich|better value|cash distributions|exchange-traded funds?,? |Sector Update|^BC-|(laps|outpace[sd]?|beats?) (the )?stock market|Stock (Looks|Still Looks|Slides as|Declines While)|Investment Case|(Fairly|Over|Under)valued|TSXV?:|\bASX\b|first quarter|flow-through|assays?|\bGold IRA|unusually active options|a good buy|stock to own|\bPrivate Placement|which .* open on|Grandparent|wedding day|(Moves|Update) \|", re.I)

def page(p):
    b = get(f'https://finance.yahoo.com/{p}/').decode(errors='ignore')
    out = []
    for raw in re.findall(r'<script type="application/json"[^>]*data-sveltekit-fetched[^>]*>(.*?)</script>', b, re.S):
        try: body = json.loads(json.loads(raw)['body'])
        except (ValueError, KeyError, TypeError): continue
        walk(body, out)
    return out

def walk(x, out):
    if isinstance(x, list): [walk(y, out) for y in x]
    elif isinstance(x, dict):
        c = x.get('contentAttributes')
        if x.get('title') and isinstance(c, dict) and c.get('canonicalUrl') and c.get('pubDate'):
            res = [r for r in ((c.get('thumbnail') or {}).get('resolutions') or []) if r['url'].startswith('https://s.yimg.com/')]
            out.append(dict(title=x['title'], source=(c.get('provider') or {}).get('displayName') or 'Yahoo Finance', at=int(datetime.fromisoformat(c['pubDate'].replace('Z', '+00:00')).timestamp() * 1000),
                            summary=re.sub(r'<[^>]+>|\s+', ' ', c.get('summary') or '').strip()[:260], url=c['canonicalUrl'], image=min(res, key=lambda r: abs(r['width'] - 500))['url'] if res else None))
        else: [walk(y, out) for y in x.values()]

def ticker(t):
    out = []
    for n in j(f"{m['Y']}/v1/finance/search?q={urllib.parse.quote(t)}&newsCount=30&quotesCount=0{m['CRUMB']}").get('news', []):
        res = (n.get('thumbnail') or {}).get('resolutions') or []
        out.append(dict(title=n['title'], source=n['publisher'], at=n['providerPublishTime'] * 1000, summary='', url=n['link'], image=min(res, key=lambda s: abs(s['width'] - 400))['url'] if res else None))
    return out

def safe(f):
    def g(x):
        try: return f(x)
        except Exception as e: print('failed', x, repr(e)[:80]); return []
    return g

def topic(n):
    for k, p in TOPICS:
        if p.search(n['title']): return k
    # A summary mentions many things in passing, so only the broad topics are read from it.
    return next((k for k, p in TOPICS if k in ('economy', 'tech', 'markets') and p.search(n['summary'])), None)

def main():
    with ThreadPoolExecutor(5) as ex: found = [n for l in [*ex.map(safe(page), PAGES), *ex.map(safe(ticker), TICKERS)] for n in l]
    print('from pages and symbols', len(found))
    # Reporting on single companies counts as world news when it is about one of the topics.
    known = {n['url'] for n in found}
    for f in glob.glob(os.path.join(KEEP, '*.json')):
        for d in json.load(open(f)):
            found += [n for n in d['info']['news'] if n['url'] not in known and m['REPORTERS'].search(n['source']) and not n['source'].startswith('MT ') and topic(n) in ('israel', 'world', 'oil', 'crypto', 'metals', 'economy')]
    now, seen, out, per, by = time.time() * 1000, set(), [], {}, {}
    # Straight reporting is preferred; opinion columns fill in after it.
    for n in sorted(found, key=lambda n: (bool(m['COLUMNS'].search(n['source'])), -n['at'])):
        key = re.sub(r'\W+', '', n['title'].lower())[:60]
        k = topic(n)
        if key in seen or n['url'] in seen or not k or now - n['at'] > 8 * 864e5 or not n['url'].startswith('https://') or SKIP.search(n['title']) or m['NOISE'].search(n['title']): continue
        # A column about one company is that company's news, and no single publisher fills the page.
        column = m['COLUMNS'].search(n['source'])
        if column and re.search(r'\([A-Z.:]{1,12}\)|\bETFs?\b', n['title']): continue
        if per.get(k, 0) >= 60 or by.get(n['source'], 0) >= (12 if column else 60): continue
        by[n['source']] = by.get(n['source'], 0) + 1
        seen |= {key, n['url']}; per[k] = per.get(k, 0) + 1; out.append(dict(n, topic=k, **({'c': 1} if column else {})))
    out.sort(key=lambda n: -n['at'])
    he = json.load(open(HE)) if os.path.exists(HE) else {}
    pics = m['fetch_pictures'](list({n['image'] for n in out if n['image'] and n['image'].startswith('https://s.yimg.com/')}))
    shown, lead = {}, {}
    # The story at the head of a topic is shown large, so its picture is kept larger.
    for n in sorted(out, key=lambda n: (bool(n.get('c')), n['url'] not in he)):
        if n['image'] in pics and lead.setdefault(n['topic'], 0) < 4: lead[n['topic']] += 1; n['lead'] = True
    file = lambda u: os.path.join(KEEP, 'pics', hashlib.md5(u.encode()).hexdigest())
    for n in out:
        if pics.get(n['image']): shown[n['url']] = m['shrink'](file(n['image']), (600, 375), 60) if n.pop('lead', 0) else pics[n['image']]
        n['image'] = None
        if n['url'] in he: n['he'] = he[n['url']]
    json.dump(dict(at=int(now), news=out), open(os.path.join(OUT, 'world.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(shown, open(os.path.join(OUT, 'world-pics.json'), 'w'), separators=(',', ':'))
    print(len(out), per, 'pictures', len(shown), 'Hebrew', sum('he' in n for n in out), 'KB', os.path.getsize(os.path.join(OUT, 'world.json')) // 1024)
    # Up to fourteen new ones from each topic, reporting before columns.
    ask, count = [], {}
    for n in sorted(out, key=lambda n: ('c' in n, -n['at'])):
        if 'he' not in n and count.get(n['topic'], 0) < 14: count[n['topic']] = count.get(n['topic'], 0) + 1; ask.append(n)
    save(ASKED, [n['url'] for n in ask])
    open(ASKED[:-4] + 'txt', 'w').write(''.join(f"{i}|{re.sub(chr(10), ' ', n['title'])}\n" for i, n in enumerate(ask)))
    print('to translate', len(ask))
if __name__ == '__main__': main()
