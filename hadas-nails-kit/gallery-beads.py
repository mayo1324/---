# one-off edit: replace the collage gallery with Bar's beads on a wave
import os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'hadas-nails'))
h = open('index.html').read()
old = '''  <div class="collage" id="collage" role="list" aria-label="עבודות של הדס. לחיצה על תמונה פותחת אותה בגדול"></div>
  <div class="gallery-cta wrap"><a class="btn btn-cream" href="https://www.instagram.com/hadas_peretz_nails" target="_blank" rel="noopener">לכל העבודות באינסטגרם<i class="arr" aria-hidden="true"></i></a></div>'''
new = '''  <svg class="gallery-wave" id="gWave" aria-hidden="true"></svg>
  <div class="beads" id="beads" role="list" aria-label="עבודות של הדס. לחיצה על תמונה פותחת אותה בגדול"></div>
  <div class="gallery-cta"><a class="btn btn-dark" href="https://www.instagram.com/hadas_peretz_nails" target="_blank" rel="noopener">לכל העבודות באינסטגרם<i class="arr" aria-hidden="true"></i></a></div>
  <svg class="arc-b" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60 V52 C360 -2 1080 -2 1440 52 V60 Z" fill="#2A1418"/></svg>'''
assert old in h
h = h.replace(old, new)
open('index.html', 'w').write(h)

s = open('art.js').read()
a = s.index('  /* ---------- gallery collage ---------- */')
b = s.index('  function placeHl()')
js = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gallery-beads.js')).read()
s = s[:a] + js + s[b:]
s = s.replace("function drawAll() { buildCollage();", "function drawAll() { buildGallery();")
s = s.replace("hero: hero, method: method, steps: steps, IM: IM,", "hero: hero, method: method, steps: steps, IM: IM, gal: gal, galFrame: galFrame,")
open('art.js', 'w').write(s)
print('ok')
