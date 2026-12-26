"""Builds page/data: prices, reports, articles, analysts and logos for the largest US-listed stocks.
Usage: market-pack.py LOGO_DIR [COUNT]   (LOGO_DIR = dist/webp of the npm package us-stock-logos)
index.json lists every stock; s/N.json holds 30 stocks each and p/N.json the article pictures of 40."""
import base64, hashlib, html, io, json, os, re, shutil, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from http.cookiejar import CookieJar
from PIL import Image

LOGOS, COUNT = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1500
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT, KEEP = os.path.join(ROOT, 'page/data'), os.path.join(ROOT, 'page/data-parts')
os.makedirs(KEEP, exist_ok=True)
Y = 'https://query1.finance.yahoo.com'
jar = CookieJar()
op, COOKIE = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar)), ''
def get(u, data=None):
    # Yahoo answers 429 when asked too fast: then the pause is long, and only five requests run at once.
    for wait in (2, 20, 60, None):
        try: return op.open(urllib.request.Request(u, data=data, headers={'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/json', **({'Cookie': COOKIE} if COOKIE else {})}), timeout=12).read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503) or wait is None: raise
        except OSError:
            if wait is None: raise
        time.sleep(wait)
try: op.open(urllib.request.Request('https://fc.yahoo.com', headers={'User-Agent': 'Mozilla/5.0'}), timeout=15)
except Exception: pass
CRUMB = '&crumb=' + get(Y + '/v1/test/getcrumb').decode()
# The jar is not safe to share between many threads: from here on its cookies travel as a plain header.
COOKIE = '; '.join(f'{c.name}={c.value}' for c in jar)
op = urllib.request.build_opener()
j = lambda u: json.loads(get(u))
raw = lambda d, k: (d.get(k) or {}).get('raw')
r2 = lambda v: v if v is None else round(v, 2)

def largest():
    out, seen = [], set()
    for off in range(0, COUNT, 250):
        q = dict(size=250, offset=off, sortField='intradaymarketcap', sortType='DESC', quoteType='EQUITY', userId='', userIdType='guid', query=dict(operator='AND', operands=[
            dict(operator='eq', operands=['region', 'us']), dict(operator='or', operands=[dict(operator='EQ', operands=['exchange', x]) for x in ('NMS', 'NYQ', 'NGM', 'NCM', 'ASE')])]))
        for x in json.loads(get(Y + '/v1/finance/screener?x=1' + CRUMB, json.dumps(q).encode()))['finance']['result'][0]['quotes']:
            if x['symbol'] not in seen: seen.add(x['symbol']); out.append((x['symbol'], x.get('longName') or x.get('shortName') or x['symbol']))
    return out[:COUNT]

def clean(n):
    n = re.sub(r'\s*\((The|Delaware)\)', '', n)
    return re.sub(r'\s+and$', '', re.sub(r',?\s+(Inc\.?|Incorporated|Corporation|Corp\.?|Company|Co\.|Ltd\.?|Limited|plc|PLC|N\.V\.|S\.A\.|SE|AG|& Co\.?)$', '', re.sub(r'^The ', '', n)).strip(' ,&')) or n

def bars(t):
    d = j(f'{Y}/v8/finance/chart/{urllib.parse.quote(t)}?range=3y&interval=1d')['chart']['result'][0]
    q, rows = d['indicators']['quote'][0], []
    for i, s in enumerate(d.get('timestamp', [])):
        o, h, l, c, v = (q[k][i] for k in ('open', 'high', 'low', 'close', 'volume'))
        if None not in (o, h, l, c): rows.append((s // 86400, *(round(x * 100) for x in (o, h, l, c)), round((v or 0) / 1000)))
    rows = rows[-655:]
    # Small differences instead of full numbers make the file a third of the size. lib/pack.ts reads them back.
    b, pd, pc = [], 0, 0
    for s, o, h, l, c, v in rows: b += [s - pd, c - pc, o - c, h - c, c - l, v]; pd, pc = s, c
    return b, d['meta']['regularMarketTime'] * 1000

QUARTER = dict(revenue='TotalRevenue', income='NetIncome', cash='OperatingCashFlow', free='FreeCashFlow', gross='GrossProfit', operating='OperatingIncome')
NOW = dict(cash='CashAndCashEquivalents', debt='TotalDebt', inventory='Inventory')
def report(t):
    kinds = ','.join('quarterly' + k for k in {*QUARTER.values(), *NOW.values()})
    data = {}
    for x in j(f'{Y}/ws/fundamentals-timeseries/v1/finance/timeseries/{urllib.parse.quote(t)}?type={kinds}&period1={int(time.time()) - 86400 * 600}&period2={int(time.time())}{CRUMB}')['timeseries']['result']:
        k = x['meta']['type'][0]
        for v in x.get(k) or []:
            if v: data.setdefault(k[9:], {})[v['asOfDate']] = v['reportedValue']['raw']; data.setdefault('cur', v.get('currencyCode'))
    ends = sorted({*data.get('TotalRevenue', {}), *data.get('NetIncome', {})})[-6:]
    if not ends: return None
    at = lambda k, e: data.get(k, {}).get(e)
    def amount(k):
        now = at(k, ends[-1]); year = [e for e in data.get(k, {}) if 340 < (datetime.fromisoformat(ends[-1]) - datetime.fromisoformat(e)).days < 390]
        return None if now is None else dict(now=now, before=at(k, year[0]) if year else None)
    return dict(quarters=[dict(end=e, **{f: at(k, e) for f, k in QUARTER.items()}) for e in ends], filed=ends[-1], currency=data.get('cur') or 'USD', **{f: amount(k) for f, k in NOW.items()})

def facts(t):
    q = j(f'{Y}/v10/finance/quoteSummary/{urllib.parse.quote(t)}?modules=assetProfile,calendarEvents,summaryDetail,recommendationTrend,earningsHistory,secFilings{CRUMB}')['quoteSummary']['result'][0]
    s, p, e = q.get('summaryDetail', {}), q.get('assetProfile', {}), q.get('calendarEvents', {}).get('earnings', {})
    trend = (q.get('recommendationTrend', {}).get('trend') or [None])[0]
    dates = [d['fmt'] for d in e.get('earningsDate') or [] if d.get('fmt', '') >= datetime.now().strftime('%Y-%m-%d')]
    filing = max((f for f in q.get('secFilings', {}).get('filings') or [] if f['type'] in ('10-Q', '10-K', '20-F', '6-K')), key=lambda f: f['date'], default=None)
    doc = filing and next((x['url'] for x in filing.get('exhibits') or [] if x['type'] == filing['type']), filing.get('edgarUrl'))
    y = raw(s, 'dividendYield')
    return p.get('industry') or p.get('sector') or '', p.get('longBusinessSummary') or '', dict(
        numbers=dict(marketCap=raw(s, 'marketCap'), pe=r2(raw(s, 'trailingPE')), dividend=y and round(y * 100, 2), beta=r2(raw(s, 'beta')), high52=r2(raw(s, 'fiftyTwoWeekHigh')), low52=r2(raw(s, 'fiftyTwoWeekLow'))),
        ratings=trend and dict(buy=trend['strongBuy'] + trend['buy'], hold=trend['hold'], sell=trend['sell'] + trend['strongSell']),
        surprises=[dict(period=h['quarter']['fmt'], actual=raw(h, 'epsActual'), estimate=raw(h, 'epsEstimate')) for h in q.get('earningsHistory', {}).get('history') or [] if raw(h, 'epsActual') is not None and raw(h, 'epsEstimate') is not None and h.get('quarter', {}).get('fmt')],
        next=dict(date=dates[0], eps=raw(e, 'earningsAverage')) if dates else None,
        filing=dict(cik=(re.search(r'/sec-filings/(\d{10})/', doc) or [0, ''])[1], filed=filing['date'], form=filing['type'], url=doc) if doc and doc.startswith('https://') else None)

NOISE = re.compile(r'class action|shareholder alert|law (firm|offices)|investors? (who|with) loss|deadline|market size', re.I)
REPORTERS = re.compile(r'Reuters|MT Newswires|Bloomberg|Associated Press|Wall Street Journal|Barron|Financial Times|CNBC|Fortune|Investing\.com|Business Daily|Benzinga|TheStreet|Yahoo Finance|FreightWaves|Dive|Oilprice|Proactive', re.I)
COLUMNS = re.compile(r'Motley Fool|Zacks|Simply Wall|24/7 Wall|Insider Monkey|GuruFocus|MarketBeat|Trefis|TIKR|Barchart|StockStory|Moby|TipRanks|Moneywise|Stocktwits', re.I)
def news(t, name):
    out, first = [], name.split()[0].lower()
    for n in j(f'{Y}/v1/finance/search?q={urllib.parse.quote(t)}&newsCount=20&quotesCount=0{CRUMB}').get('news', []):
        # Yahoo tags many articles loosely, so the title has to name the company or the article be about few stocks.
        about = first in n['title'].lower() or re.search(rf'\b{re.escape(t)}\b', n['title']) or (t in n.get('relatedTickers', []) and len(n['relatedTickers']) <= 2)
        if not about or NOISE.search(n['title']) or not n['link'].startswith('https://'): continue
        sizes = (n.get('thumbnail') or {}).get('resolutions') or []
        out.append(dict(title=html.unescape(n['title']), source=n['publisher'], at=n['providerPublishTime'] * 1000, summary='', url=n['link'], image=min(sizes, key=lambda s: abs(s['width'] - 400))['url'] if sizes else None))
    # The eight worth reading: reporting before company notices before opinion columns, then by date.
    grade = lambda n: 0 if REPORTERS.search(n['source']) else 2 if COLUMNS.search(n['source']) else 1
    return sorted(sorted(out, key=lambda n: (grade(n), -n['at']))[:8], key=lambda n: -n['at'])

def fetch_pictures(urls):
    """curl downloads many at once and gives up on a slow one. Files stay in KEEP, so a second run only gets what is new."""
    d = os.path.join(KEEP, 'pics'); os.makedirs(d, exist_ok=True)
    path = {u: os.path.join(d, hashlib.md5(u.encode()).hexdigest()) for u in urls}
    conf = '\n'.join(f'url = "{u}"\noutput = "{p}"' for u, p in path.items() if not os.path.exists(p) and '"' not in u)
    if conf: subprocess.run(['curl', '-sfL', '-A', 'Mozilla/5.0', '--max-time', '12', '--parallel', '--parallel-max', '30', '-K', '-'], input=conf, text=True, stderr=subprocess.DEVNULL)
    with ThreadPoolExecutor(4) as ex: return dict(zip(path, ex.map(shrink, path.values())))

def shrink(p, size=(256, 160), quality=52):
    try:
        im = Image.open(p).convert('RGB')
        w, h = im.size; s = min(w, h * 16 / 10); im = im.crop((int((w - s) / 2), int((h - s / 1.6) / 2), int((w + s) / 2), int((h + s / 1.6) / 2))).resize(size)
        o = io.BytesIO(); im.save(o, 'WEBP', quality=quality); return 'data:image/webp;base64,' + base64.b64encode(o.getvalue()).decode()
    except Exception: return None

def written(url):
    """An article Claude has read and summarised: its own page gives the title, source, date and picture."""
    b = get(url).decode()
    m = lambda p: html.unescape((re.search(rf'<meta[^>]+(?:property|name)="{p}"[^>]+content="([^"]*)"', b) or [0, ''])[1])
    who, when = re.search(r'"provider":\{[^}]*"name":"([^"]+)"', b), re.search(r'"datePublished":"([^"]+)"', b)
    return dict(title=m('og:title'), source=who[1] if who else 'Yahoo Finance', at=int(datetime.fromisoformat(when[1].replace('Z', '+00:00')).timestamp() * 1000), summary='', url=url, image=m('og:image') or None)

BRIEFS = json.load(open(os.path.join(ROOT, 'page/briefs.json')))
def one(x):
    t, full = x; name = clean(full)
    try:
        b, at = bars(t)
        if len(b) < 12: return None
        d = dict(t=t, name=name, b=b, at=at)
        for k, f in (('facts', lambda: facts(t)), ('report', lambda: report(t)), ('news', lambda: news(t, name))):
            try: d[k] = f()
            except Exception as e: d[k] = None; bad.append((t, k, str(e)[:60]))
        ind, about, inf = d.pop('facts') or ('', '', dict(numbers=dict.fromkeys(('marketCap', 'pe', 'dividend', 'beta', 'high52', 'low52')), ratings=None, surprises=[], next=None, filing=None))
        items = d.pop('news') or []
        if t in BRIEFS:
            own = [written(u) for u in BRIEFS[t]['news']]
            items = sorted(own + [n for n in items if n['url'] not in BRIEFS[t]['news'] and n['title'] not in {o['title'] for o in own}][:4], key=lambda n: -n['at'])
            of = {n['url']: n for n in own}
            d['brief'] = dict(BRIEFS[t], sources=[dict(s, name=of[s['url']]['source'], date=datetime.fromtimestamp(of[s['url']]['at'] / 1000, timezone.utc).strftime('%Y-%m-%d')) if s['url'] in of else s for s in BRIEFS[t]['sources']], writtenAt=int(time.time() * 1000))
        d.update(industry=ind, about=about[:900], info=dict(inf, news=items, fetchedAt=int(time.time() * 1000)))
        p = os.path.join(LOGOS, t + '.webp'); alt = os.path.join(LOGOS, t.replace('-', '.') + '.webp')
        p = p if os.path.exists(p) else alt
        d['logo'] = 'data:image/webp;base64,' + base64.b64encode(open(p, 'rb').read()).decode() if os.path.exists(p) else None
        return d
    except Exception as e: bad.append((t, 'all', str(e)[:60])); return None

def lead(q, words, seen):
    """News about a market instead of a company: the title has to say one of its words."""
    out = []
    for n in j(f'{Y}/v1/finance/search?q={urllib.parse.quote(q)}&newsCount=40&quotesCount=0{CRUMB}').get('news', []):
        if n['link'] in seen or not n['link'].startswith('https://') or NOISE.search(n['title']) or not any(re.search(r'\b' + re.escape(w), n['title'], re.I) for w in words): continue
        seen.add(n['link']); sizes = (n.get('thumbnail') or {}).get('resolutions') or []
        out.append(dict(title=html.unescape(n['title']), source=n['publisher'], at=n['providerPublishTime'] * 1000, summary='', url=n['link'], image=min(sizes, key=lambda s: abs(s['width'] - 400))['url'] if sizes else None))
    return out

SECTOR_HE = dict(technology='טכנולוגיה', financial_services='פיננסים', healthcare='בריאות', consumer_cyclical='צריכה מחזורית', communication_services='תקשורת ומדיה', industrials='תעשייה', consumer_defensive='צריכה בסיסית', energy='אנרגיה', utilities='תשתיות', realestate='נדל"ן', basic_materials='חומרי גלם')
def basket(etf):
    q = (j(f'{Y}/v10/finance/quoteSummary/{etf}?modules=topHoldings{CRUMB}')['quoteSummary']['result'] or [{}])[0].get('topHoldings', {})
    top = [dict(t=h.get('symbol') or '', name=clean(h.get('holdingName') or h.get('symbol') or ''), pct=round(raw(h, 'holdingPercent') * 100, 2)) for h in q.get('holdings') or [] if raw(h, 'holdingPercent')]
    sec = sorted(([SECTOR_HE.get(k, k), round(v['raw'] * 100, 1)] for x in q.get('sectorWeightings') or [] for k, v in x.items() if v.get('raw')), key=lambda x: -x[1])
    return dict(source=etf, top=top[:10], sectors=sec[:8]) if top else None

HUE = {'ארה"ב': 222, 'סקטורים': 262, 'תנודתיות ופחד': 338, 'ריבית ודולר': 168, 'ישראל': 212, 'אירופה': 236, 'אסיה': 14, 'שאר העולם': 190, 'סחורות וקריפטו': 38}
def badge(t, hue):
    """Indices have no logo: a small drawn sign with the symbol instead."""
    size = 31 if len(t) <= 3 else 25 if len(t) == 4 else 21 if len(t) == 5 else 17 if len(t) <= 7 else 13
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 88"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="hsl({hue} 62% 46%)"/><stop offset="1" stop-color="hsl({hue + 24} 64% 22%)"/></linearGradient></defs><path fill="url(#g)" d="M0 0h88v88H0z"/><path d="M0 70l18-9 14 5 18-15 14 6 24-19v50H0z" fill="#fff" opacity=".16"/><text x="44" y="47" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="{size}" fill="#fff">{t}</text></svg>'
    return 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode()).decode()

def market(row):
    t, y, group, name, words, etf, what = row
    try:
        b, at = bars(y); words = [w for w in words.split(',') if w.isascii()]; seen = set()
        _, _, info = facts(y); found = lead(y, words, seen)
        if etf and len(found) < 8: found += lead(etf, words, seen)
        if len(found) < 5: found += lead(words[0], words, seen)
        have = basket(etf) if etf else None
        info.update(what=what, basket=have, news=sorted(sorted(found, key=lambda n: (bool(COLUMNS.search(n['source'])), -n['at']))[:12], key=lambda n: -n['at']), fetchedAt=int(time.time() * 1000), ratings=None, surprises=[], next=None, filing=None)
        info['numbers'].update(marketCap=None, pe=None, beta=None)
        return dict(t=t, name=name, b=b, at=at, report=None, industry='index:' + group, about=what, info=info, logo=badge(t, HUE[group]))
    except Exception as e: print('market', t, repr(e)[:90]); return None

def fund(row):
    t, name = row
    try:
        b, at = bars(t); _, about, info = facts(t); seen = set()
        words = [t, *[w for w in re.findall(r'[A-Za-z&]+ ?\d*', name) if len(w) > 3 and w not in ('iShares', 'Vanguard', 'VanEck', 'Amplify')]]
        info.update(what=f'קרן סל שעוקבת אחרי: {name}.', basket=basket(t), news=lead(t, words, seen)[:12], fetchedAt=int(time.time() * 1000), ratings=None, surprises=[], next=None, filing=None)
        p = os.path.join(LOGOS, t + '.webp')
        return dict(t=t, name=name, b=b, at=at, report=None, industry='ETF', about=about, info=info, logo='data:image/webp;base64,' + base64.b64encode(open(p, 'rb').read()).decode() if os.path.exists(p) else badge(t, 205))
    except Exception as e: print('fund', t, repr(e)[:90]); return None

def markets():
    f = os.path.join(KEEP, 'markets.done')
    if os.path.exists(f) and time.time() - os.path.getmtime(f) < 6 * 3600: return json.load(open(f))
    rows = [l.rstrip('\n').split('|') for l in open(os.path.join(ROOT, 'page/markets.txt')) if l.strip() and l[0] != '#']
    funds = [x.split(' ', 1) for l in open(os.path.join(ROOT, 'page/funds.txt')) for x in l.strip().split('|') if x]
    with ThreadPoolExecutor(5) as ex: out = [d for d in [*ex.map(market, rows), *ex.map(fund, funds)] if d]
    json.dump(out, open(f, 'w')); return out

def sec_reports(all_):
    """Quarterly reports from the SEC's own data, read with the site's arithmetic. Files are megabytes each: read, kept small, deleted."""
    d, raw_dir = os.path.join(KEEP, 'reports'), os.path.join(KEEP, f'raw-{os.getpid()}')
    os.makedirs(d, exist_ok=True)
    want = {f['cik']: f['filed'] for x in all_ if (f := x['info']['filing']) and f['cik']}
    left = [c for c, filed in want.items() if not os.path.exists(os.path.join(d, f'{c}-{filed}.json'))]
    t0 = time.time()
    for i in range(0, len(left), 60):
        shutil.rmtree(raw_dir, ignore_errors=True); os.makedirs(raw_dir)
        conf = '\n'.join(f'url = "https://data.sec.gov/api/xbrl/companyfacts/CIK{c}.json"\noutput = "{raw_dir}/{c}.json"' for c in left[i:i + 60])
        # The SEC allows ten requests a second; four at a time stays well under it.
        subprocess.run(['curl', '-sf', '--compressed', '-A', 'stock-research-app/0.1', '--max-time', '30', '--parallel', '--parallel-max', '4', '-K', '-'], input=conf, text=True, stderr=subprocess.DEVNULL)
        got = json.loads(subprocess.run(['node', '--no-warnings', os.path.join(ROOT, 'scripts/read-reports.mjs'), raw_dir], capture_output=True, text=True, check=True).stdout)
        for c, r in got.items(): json.dump(r, open(os.path.join(d, f'{c}-{want[c]}.json'), 'w'))
        if i % 240 == 0: print('reports', i + 60, 'of', len(left), round(time.time() - t0), 's', flush=True)
    shutil.rmtree(raw_dir, ignore_errors=True)
    used = 0
    for x in all_:
        f = x['info']['filing']; p = f and os.path.join(d, f"{f['cik']}-{f['filed']}.json")
        r = json.load(open(p)) if p and os.path.exists(p) else None
        # A company that moved to a new SEC number, or files in another format, has old or no data there.
        if r and r['quarters'][-1]['end'] < time.strftime('%Y-%m-%d', time.gmtime(time.time() - 400 * 86400)): r = None
        if r and (not x['report'] or r['quarters'][-1]['end'] >= x['report']['quarters'][-1]['end'][:7]): x['report'] = r; used += 1
    print('reports from the SEC', used, flush=True)

if __name__ == '__main__':
    bad, t0 = [], time.time()
    for sub in ('s', 'p'):
        os.makedirs(os.path.join(OUT, sub), exist_ok=True)
        for f in os.listdir(os.path.join(OUT, sub)): os.remove(os.path.join(OUT, sub, f))
    # Batches are kept for six hours, so a run that was cut off continues where it stopped.
    all_, todo = [], largest()
    for i in range(0, len(todo), 100):
        f = os.path.join(KEEP, f'{i}.json')
        if os.path.exists(f) and time.time() - os.path.getmtime(f) < 6 * 3600: all_ += json.load(open(f)); continue
        with ThreadPoolExecutor(5) as ex: part = [d for d in ex.map(one, todo[i:i + 100]) if d]
        if len(part) < len(todo[i:i + 100]) * .9: sys.exit(f'batch {i}: only {len(part)} stocks answered. Run again to continue. {bad[-3:]}')
        json.dump(part, open(f, 'w')); all_ += part
        print(i + 100, round(time.time() - t0), 's, problems', len(bad), bad[-1:], flush=True)
    print('stocks', len(all_), 'seconds', round(time.time() - t0), 'problems', len(bad), bad[:6], flush=True)
    # Preferred shares are not what anyone looks up here, and a second share class borrows the first one's logo.
    all_ = [d for d in all_ if not re.search(r'-P[A-Z]?$', d['t'])]
    by = {re.sub(r'(-[A-Z]|(?<=GOOG)L|(?<=FOX)A|(?<=NWS)A)$', '', d['t']): d['logo'] for d in all_ if d['logo']}
    for d in all_: d['logo'] = d['logo'] or by.get(re.sub(r'(-[A-Z]|(?<=GOOG)L|(?<=FOX)A|(?<=NWS)A)$', '', d['t']))
    sec_reports(all_)
    more = markets(); taken = {d['t'] for d in all_}
    print('markets', len(more), 'clash', [d['t'] for d in more if d['t'] in taken], flush=True)
    all_ += [d for d in more if d['t'] not in taken]
    urls = list({n['image'] for d in all_ for n in d['info']['news'][:4] if (n['image'] or '').startswith('https://s.yimg.com/')})
    pic = fetch_pictures(urls)
    dump = lambda p, v: open(os.path.join(OUT, p), 'w').write(json.dumps(v, ensure_ascii=False, separators=(',', ':')))
    for i in range(0, len(all_), 40):
        shown = {}
        for d in all_[i:i + 40]:
            for n in d['info']['news'][:4]:
                if pic.get(n['image']): shown[n['url']] = pic[n['image']]
        dump(f'p/{i // 40}.json', [shown])
    for d in all_:
        for n in d['info']['news']: n['image'] = None
    for i in range(0, len(all_), 30): dump(f's/{i // 30}.json', all_[i:i + 30])
    words = {l.split('|')[0]: l.split('|')[4] for l in open(os.path.join(ROOT, 'page/markets.txt')) if '|' in l and l[0] != '#'}
    dump('index.json', [[d['t'], d['name'], *([d['industry'].replace('index:', ''), words.get(d['t'], '') if d['industry'] != 'ETF' else ''] if d['industry'] == 'ETF' or d['industry'].startswith('index:') else [])] for d in all_])
    print('pictures', sum(v is not None for v in pic.values()), 'of', len(urls), 'no logo', sum(d['logo'] is None for d in all_), 'no news', sum(not d['info']['news'] for d in all_), 'no report', sum(not d['report'] for d in all_), 'seconds', round(time.time() - t0))
