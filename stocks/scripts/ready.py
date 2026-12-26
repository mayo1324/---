"""Checks page/data before it goes to the page and prints the two file lists to send. Any problem ends it with an error and no lists."""
import glob, json, os, sys, time
ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
D = os.path.join(ROOT, 'page/data')
load = lambda p: json.load(open(os.path.join(D, p)))
index, world, pics = load('index.json'), load('world.json'), load('world-pics.json')
s, p = (sorted(glob.glob(f'{D}/{k}/*.json'), key=lambda f: int(os.path.basename(f)[:-5])) for k in 'sp')
bad, at = [], 0
def need(ok, why):
    if not ok: bad.append(why)
need(len(s) == -(-len(index) // 30) and len(p) == -(-len(index) // 40), 'the number of files does not fit the index')
stocks = fresh = news = reports = markets = 0
for i, f in enumerate(s):
    part = json.load(open(f))
    need([x['t'] for x in part] == [r[0] for r in index[i * 30:i * 30 + 30]], f'{os.path.basename(f)} does not match the index')
    for x in part:
        need(len(x['b']) >= 12 and len(x['b']) % 6 == 0, f"{x['t']} has no price history")
        if x['industry'] == 'ETF' or x['industry'].startswith('index:'): markets += 1; continue
        stocks += 1; news += bool(x['info']['news']); reports += bool(x['report']); fresh += time.time() * 1000 - x['at'] < 5 * 864e5
for f in p: json.load(open(f))
need(stocks >= 2250, f'only {stocks} stocks'); need(markets >= 190, f'only {markets} indices and funds')
need(fresh >= stocks * .95, f'only {fresh} fresh prices'); need(news >= stocks * .85, f'only {news} with news'); need(reports >= stocks * .85, f'only {reports} with a report')
need(len(world['news']) >= 120, f"only {len(world['news'])} world stories"); need(len(pics) >= 60, f'only {len(pics)} pictures'); need(time.time() * 1000 - world['at'] < 6 * 36e5, 'the world news are old')
second = [os.path.join(D, x) for x in ('index.json', 'world.json', 'world-pics.json')] + s
for name, group in (('first', p), ('second', second)):
    size = sum(map(os.path.getsize, group)) / 2 ** 20
    need(size < 62 and len(group) <= 256, f'the {name} list is too big: {size:.0f} MB, {len(group)} files')
if bad: sys.exit('NOT READY: ' + '; '.join(bad[:8]))
print('READY', stocks, 'stocks', markets, 'indices and funds', len(world['news']), 'stories,', sum('he' in n for n in world['news']), 'in Hebrew')
for name, group in (('FIRST LIST', p), ('SECOND LIST', second)): print(name); print(json.dumps([{'as': os.path.relpath(f, os.path.join(ROOT, 'page')), 'path': f} for f in group]))
