{
/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const A = 'assets/';
const svg = d => `<svg class="i" viewBox="0 0 24 24">${d}</svg>`;
const IC = {
  back: svg('<path d="M15 6 9 12l6 6"/>'),
  down: svg('<path d="m6 9 6 6 6-6"/>'),
  grid: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>'),
  box: svg('<path d="M4 8.5 12 4.5l8 4v8L12 20.5l-8-4Z"/><path d="m4 8.5 8 4 8-4M12 12.5v8"/>'),
  pin: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>'),
  bell: svg('<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5Z"/><path d="M10 20.5h4"/>'),
  mail: svg('<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/>'),
  locker: svg('<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M12 3.5v17M8 8h1M15 8h1M8 13h1M15 13h1"/>'),
  doc: svg('<path d="M7 3.5h7l4 4v13H7Z"/><path d="M14 3.5v4h4M10 12h5M10 15.5h5"/>'),
  globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 2.6 14.6 0 17M12 3.5c-2.6 2.4-2.6 14.6 0 17"/>'),
  briefcase: svg('<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M9 7.5V5.5h6v2M3.5 12.5h17"/>'),
  ret: svg('<path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5H15a4.5 4.5 0 0 1 0 9h-3"/>'),
  stamp: svg('<path d="M6 4.5h12v15H6Z"/><path d="M6 7h-1.5M6 10h-1.5M6 13h-1.5M6 16h-1.5M18 7h1.5M18 10h1.5M18 13h1.5M18 16h1.5"/><circle cx="12" cy="12" r="3"/>'),
  user: svg('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.3-3.6 4-5.3 7.5-5.3s6.2 1.7 7.5 5.3"/>'),
  clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
};

const toastEl = $('#toast'); let tt;
const toast = m => { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), 3200); };

/* ---------- preferences (one viewer only) ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('pc-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('pc-' + k, JSON.stringify(v)); } catch (e) {} },
};
const prefs = { fs: store.get('fs', 1), hc: store.get('hc', false), nm: store.get('nm', false) };
const applyPrefs = () => {
  document.documentElement.style.setProperty('--fs', prefs.fs);
  document.documentElement.classList.toggle('hc', prefs.hc);
  document.documentElement.classList.toggle('nomotion', prefs.nm);
};
applyPrefs();

/* ---------- dates (local) ---------- */
const now = new Date();
const addDays = n => { const d = new Date(now); d.setDate(d.getDate() + n); return d; };
const dm = d => `${d.getDate()}.${d.getMonth() + 1}`;
const h = now.getHours();
$('#greet').textContent = h < 5 ? 'לילה טוב,' : h < 12 ? 'בוקר טוב,' : h < 17 ? 'צהריים טובים,' : h < 21 ? 'ערב טוב,' : 'לילה טוב,';
$('#pm-date').textContent = dm(addDays(-1));

/* ---------- shipment timeline ---------- */
const STEPS = [
  ['d', 'נשלחה מהשולח', `${dm(addDays(-3))}, 16:40 · תל אביב`],
  ['d', 'עברה מיון', `${dm(addDays(-1))}, 07:15 · מרכז מיון`],
  ['n', 'יצאה למסירה', 'צפי: מחר, 10:00–14:00'],
  ['f', 'נמסרה', ''],
];
const timeline = (steps, pending = false) => steps.map(([c, b, s]) =>
  `<li class="${pending ? 'f' : c}" data-c="${c}"${c === 'n' ? ' aria-current="step"' : ''}><span class="dot" aria-hidden="true"></span><div><b>${esc(b)}</b>${s ? `<small>${esc(s)}</small>` : ''}</div></li>`).join('');
const tlEl = $('#timeline');
tlEl.innerHTML = timeline(STEPS, true);

/* barcode drawn from the tracking number */
const barcode = (el, code) => {
  let x = 0, s = '';
  const seq = [...code].map(c => c.charCodeAt(0));
  for (let k = 0; k < 46; k++) {
    const v = seq[k % seq.length] * (k + 3) % 7;
    const w = v < 3 ? 1.2 : v < 5 ? 2.2 : 3.2;
    if (k % 2 === 0) s += `<rect x="${x.toFixed(1)}" y="0" width="${w}" height="34" fill="#1D1517"/>`;
    x += w + 1.1;
  }
  el.setAttribute('viewBox', `0 0 ${x.toFixed(1)} 34`);
  el.setAttribute('preserveAspectRatio', 'none');
  el.innerHTML = s;
};
barcode($('#barcode'), 'RR123456789IL');

/* ---------- actions ---------- */
const TILES = [
  ['track', 'מעקב משלוח', 'track'],
  ['branch', 'סניפים ותורים', 'branches'],
  ['send', 'שליחת חבילה', 'send'],
  ['calc', 'מחשבון תעריפים', 'calc'],
  ['customs', 'מכס ושחרור', 'customs'],
  ['zip', 'איתור מיקוד', 'zip'],
  ['courier', 'שליח עד הבית', 'courier'],
];
$('#tiles').innerHTML = TILES.map(([k, t, v], i) =>
  `<li class="tile${i === 0 ? ' hot' : ''}"><button type="button" data-open="${v}"><span class="bx"><img src="${A}ic-${k}.webp" alt="" width="120" height="120" loading="lazy"></span>${t}</button></li>`).join('')
  + `<li class="tile all"><button type="button" data-open="all"><span class="bx">${IC.grid}</span>כל הפעולות</button></li>`;

/* ---------- promos ---------- */
const PROMOS = [
  ['ph-cards.webp', '', 'כרטיס נטען', 'מזמינים אונליין, מקבלים הביתה', 'חדש', 'promo-card'],
  ['ph-app.webp', '', 'הכל באפליקציה', 'כל משלוח, בהתראה אחת', 'חינם', 'promo-app'],
  ['ill-car.webp', 'light', 'ביטוח רכב', 'משווים הצעות בשיחה אחת', 'הצעה מהירה', 'promo-car'],
];
const prEl = $('#promos');
prEl.innerHTML = PROMOS.map(([src, l, w, sub, chip, v]) =>
  `<a href="#" class="pi ${l}" data-open="${v}" aria-label="${w}, ${sub}"><img src="${A}${src}" alt="" loading="lazy"><span class="chip">${chip}</span><span class="w"><b>${w}</b><span>${sub}</span></span><span class="ar" aria-hidden="true">${IC.back}</span></a>`).join('');
const navBtns = $$('.pr-nav');
const prStep = () => (prEl.querySelector('.pi')?.offsetWidth || 300) + 12;
navBtns.forEach(b => b.addEventListener('click', () => {
  /* RTL: "next" moves toward the end of the row, which is to the left */
  prEl.scrollBy({ left: b.dataset.dir === 'next' ? -prStep() : prStep(), behavior: 'smooth' });
}));
const prState = () => {
  const max = prEl.scrollWidth - prEl.clientWidth;
  const pos = Math.abs(prEl.scrollLeft);
  navBtns[0].disabled = pos < 4;
  navBtns[1].disabled = pos > max - 4;
};
prEl.addEventListener('scroll', prState, { passive: true });
prEl.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') { e.preventDefault(); prEl.scrollBy({ left: -prStep(), behavior: 'smooth' }); }
  if (e.key === 'ArrowRight') { e.preventDefault(); prEl.scrollBy({ left: prStep(), behavior: 'smooth' }); }
});
new ResizeObserver(prState).observe(prEl);

/* ---------- services ---------- */
const SERVICES = {
  'לשלוח': [['דואר בקליק', 'מכינים את המשלוח מהבית ומשלמים מראש', 'send'], ['שליחות מדלת לדלת', 'איסוף מהבית, בלי דמי מנוי', 'courier'], ['דואר רשום', 'עם אישור מסירה', 'send'], ['משלוח לחו״ל', 'EMS, ECO POST ודואר אוויר', 'calc']],
  'לקבל': [['מעקב משלוח', 'איפה החבילה ומתי היא מגיעה', 'track'], ['לוקרים ונקודות איסוף', 'אוספים כשנוח, גם אחרי שעות הסניף', 'branches'], ['שחרור מהמכס', 'תשלום מסים ושחרור חבילה מחו״ל', 'customs'], ['הפניית דואר', 'עברתם דירה? הדואר יגיע לכתובת החדשה', 'forward']],
  'לעסקים': [['חשבון עסקי', 'תנאים ותשלום מרוכז לעסק', 'business'], ['משלוחי אונליין', 'חיבור החנות שלכם למשלוחים', 'business'], ['דיוור כמותי', 'מכתבים ועלונים בכמויות גדולות', 'business'], ['החזרות מלקוחות', 'מדבקת החזרה מוכנה ללקוח', 'business']],
};
const segEl = $('#seg'), rowsEl = $('#rows');
const keys = Object.keys(SERVICES);
segEl.innerHTML = keys.map((k, i) => `<button type="button" role="tab" id="tab-${i}" aria-controls="rows" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${k}</button>`).join('');
const showTab = i => {
  $$('[role=tab]', segEl).forEach((b, j) => { b.setAttribute('aria-selected', j === i); b.tabIndex = j === i ? 0 : -1; });
  rowsEl.setAttribute('aria-labelledby', 'tab-' + i);
  rowsEl.innerHTML = SERVICES[keys[i]].map(([a, b, v]) => `<a href="#" data-open="${v}"><div><strong>${a}</strong><small>${b}</small></div>${IC.back}</a>`).join('');
  rowsEl.classList.remove('swap'); void rowsEl.offsetWidth; rowsEl.classList.add('swap');
};
showTab(0);
segEl.addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) showTab($$('[role=tab]', segEl).indexOf(b)); });
segEl.addEventListener('keydown', e => {
  const cur = $$('[role=tab]', segEl).findIndex(b => b.getAttribute('aria-selected') === 'true');
  const d = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (d === undefined) return;
  e.preventDefault();
  const n = (cur + d + keys.length) % keys.length;
  showTab(n); $$('[role=tab]', segEl)[n].focus();
});

/* ---------- footer ---------- */
const FOOT = [
  ['שירותים', ['מעקב משלוח', 'סניפים ותורים', 'מחשבון תעריפים', 'מכס ושחרור']],
  ['לעסקים', ['חשבון עסקי', 'משלוחי אונליין', 'דיוור כמותי', 'החזרות']],
  ['אודות', ['על החברה', 'דרושים', 'סוכני דואר וזכיינים', 'מכרזים']],
  ['מידע', ['הצהרת נגישות', 'מדיניות פרטיות', 'תנאי שימוש', 'מפת האתר']],
];
$('#fcols').innerHTML = FOOT.map(([t, l]) => `<details><summary>${t}${IC.down}</summary><ul>${l.map(x => `<li><a href="#" data-open="${x === 'הצהרת נגישות' ? 'a11y' : 'stub'}">${x}</a></li>`).join('')}</ul></details>`).join('');
const mqDesk = matchMedia('(min-width:1000px)');
const syncFoot = () => $$('#fcols details').forEach(d => { d.open = mqDesk.matches; });
syncFoot(); mqDesk.addEventListener('change', syncFoot);

/* ---------- sheet ---------- */
const sheet = $('#sheet'), sTitle = $('#sheet-title'), sBody = $('#sheet-body');
let lastFocus = null;
const closeSheet = () => {
  if (!sheet.open) return;
  if (document.documentElement.classList.contains('nomotion') || matchMedia('(prefers-reduced-motion:reduce)').matches) { sheet.close(); return; }
  sheet.classList.add('closing');
  setTimeout(() => { sheet.classList.remove('closing'); sheet.close(); }, 230);
};
sheet.addEventListener('close', () => { lastFocus?.focus?.(); });
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
sheet.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); });

const li = (icon, title, sub, tag = '', ok = false, attrs = '') =>
  `<button type="button" class="li" ${attrs}><span class="li-ic">${icon}</span><span><strong>${esc(title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${tag ? `<span class="tag${ok ? ' ok' : ''}">${esc(tag)}</span>` : ''}</button>`;
const img = k => `<img src="${A}ic-${k}.webp" alt="">`;
const TRACK_RE = /^[A-Z]{2}\d{9}[A-Z]{2}$/;
const normal = v => v.toUpperCase().replace(/[\s-]/g, '');

const trackForm = (prefill = '') => `
  <p class="hint">מספר המשלוח מופיע ב־SMS או על הקבלה. למשל RR123456789IL</p>
  <form class="field" id="trk" novalidate>
    <label class="sr" for="trk-in" style="position:absolute;clip:rect(0 0 0 0)">מספר משלוח</label>
    <input id="trk-in" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="RR123456789IL" value="${esc(prefill)}" aria-describedby="trk-err">
    <button class="btn s" type="submit">חיפוש</button>
  </form>
  <p class="err" id="trk-err" aria-live="polite"></p>
  <div id="trk-res"></div>`;
const trackResult = code => `<div class="result">
  <p class="hint" style="margin:0">משלוח <bdi class="num">${esc(code)}</bdi> · נתוני הדגמה</p>
  <h3>בדרך אליך, מגיע מחר</h3>
  <ol class="tl">${timeline(STEPS)}</ol>
  <div class="chips"><button type="button" data-toast="בגרסה אמיתית אפשר לבחור כאן מועד אחר למסירה.">שינוי מועד מסירה</button><button type="button" data-toast="בגרסה אמיתית אפשר להפנות את החבילה ללוקר קרוב.">איסוף מלוקר</button><button type="button" data-toast="ההתראות הופעלו (הדגמה).">התראות SMS</button></div>
</div>`;
const bindTrack = () => {
  const f = $('#trk'); if (!f) return;
  f.addEventListener('submit', e => {
    e.preventDefault();
    const inp = $('#trk-in'), err = $('#trk-err'), v = normal(inp.value);
    if (!v) { err.textContent = 'צריך להקליד מספר משלוח.'; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
    if (!TRACK_RE.test(v)) { err.textContent = 'המספר לא נראה תקין. הוא בנוי משתי אותיות, 9 ספרות ועוד שתי אותיות, כמו RR123456789IL.'; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
    inp.removeAttribute('aria-invalid'); err.textContent = '';
    $('#trk-res').innerHTML = trackResult(v);
  });
};

const ORDERS = [
  [IC.box, 'חבילה מחנות אונליין', 'RR123456789IL · צפי מחר', 'בדרך אליך'],
  [IC.locker, 'חבילה קטנה', 'CP987654321IL · לוקר ברחוב הרצל', 'ממתין באיסוף'],
  [IC.mail, 'דואר רשום', 'RE555444333IL · נמסר אתמול', 'נמסר', true],
];
const ALL = [
  ...TILES.map(([k, t, v]) => [img(k), t, v]),
  [img('forward'), 'הפניית דואר', 'forward'],
  [IC.locker, 'לוקרים ונקודות איסוף', 'branches'],
  [IC.doc, 'דואר רשום', 'send'],
  [IC.globe, 'משלוח לחו״ל', 'calc'],
  [IC.stamp, 'בולים ומעטפות', 'stub'],
  [IC.ret, 'החזרת חבילה', 'send'],
  [IC.briefcase, 'שירותים לעסקים', 'business'],
];
const info = (lead, fields, cta, done) => `<p class="hint" style="font-size:.95rem;color:var(--ink)">${lead}</p>
  <form class="info-f" style="display:grid;gap:10px;margin-top:14px" novalidate>
    ${fields.map(([l, p, t = 'text']) => `<label style="display:grid;gap:6px;font-weight:600;font-size:.92rem">${l}<input type="${t}" placeholder="${p}" style="height:52px;border-radius:16px;border:1.5px solid var(--line);padding:0 16px;font:inherit;background:var(--ground)"></label>`).join('')}
    <button class="btn s" type="submit" data-done="${esc(done)}" style="margin-top:6px">${cta}</button>
  </form>`;

const VIEWS = {
  track: el => ['מעקב משלוח', trackForm(el?.dataset.code || (el?.dataset.demo ? 'RR123456789IL' : ''))],
  scan: () => ['סריקת ברקוד', `<div class="scanbox" aria-hidden="true"><svg viewBox="0 0 120 40">${Array.from({ length: 30 }, (_, i) => `<rect x="${i * 4}" y="0" width="${i % 3 ? 1.5 : 2.6}" height="40" fill="#fff"/>`).join('')}</svg></div>
    <p class="hint">בגרסה אמיתית המצלמה נפתחת כאן. אפשר גם להקליד את המספר:</p>${trackForm()}`],
  search: () => ['חיפוש', `<form class="field" id="srch-f" role="search"><label for="q" style="position:absolute;clip:rect(0 0 0 0)">מה מחפשים?</label><input id="q" placeholder="שירות, סניף או מספר משלוח" autocomplete="off" style="direction:rtl;text-align:right"></form>
    <p class="hint" style="margin-top:14px">חיפושים נפוצים</p>
    <div class="chips">${['מעקב משלוח', 'שעות פתיחה', 'מכס', 'לוקרים', 'מחשבון תעריפים'].map(c => `<button type="button" data-q="${c}">${c}</button>`).join('')}</div>
    <div class="list" id="q-res"></div>`],
  branches: () => ['סניפים ותורים', `<form class="field" novalidate onsubmit="return false"><label for="city" style="position:absolute;clip:rect(0 0 0 0)">עיר או כתובת</label><input id="city" placeholder="עיר או כתובת" style="direction:rtl;text-align:right"><button class="btn s" type="button" data-toast="בגרסה אמיתית מופיעים כאן הסניפים הקרובים לכתובת.">חיפוש</button></form>
    <p class="hint" style="margin-top:14px">קרוב אליך · נתוני הדגמה</p>
    <div class="list">${[['סניף מרכז העיר', 'פתוח עכשיו · עד 19:00 · 450 מ׳', 'תור בעוד 12 דק׳'], ['סניף הפארק', 'פתוח עכשיו · עד 18:00 · 1.2 ק״מ', 'אין תור'], ['לוקר ברחוב הרצל', 'פתוח 24/7 · 300 מ׳', 'לוקר', true]].map(([a, b, t, ok]) => li(IC.pin, a, b, t, !!ok, 'data-toast="התור נקבע (הדגמה). תקבל תזכורת לפני שמגיע תורך."')).join('')}</div>`],
  orders: () => ['ההזמנות שלי', `<div class="list">${ORDERS.map(([i, a, b, t, ok]) => li(i, a, b, t, !!ok, 'data-open="track" data-demo="1"')).join('')}</div><p class="hint">נתוני הדגמה</p>`],
  notes: () => ['התראות', `<div class="list">${li(IC.bell, 'החבילה שלך יצאה למסירה', 'RR123456789IL · לפני שעה', 'חדש')}${li(IC.locker, 'חבילה ממתינה לך בלוקר', 'CP987654321IL · אתמול', 'חדש')}</div>`],
  account: () => ['פרטים אישיים', `<div class="list">${li(IC.user, 'ישראל ישראלי', 'שם מלא')}${li(IC.bell, '050-123-4567', 'טלפון להתראות')}${li(IC.pin, 'הרצל 1, תל אביב', 'כתובת למסירה')}</div>
    <div class="chips" style="margin-top:16px"><button type="button" data-toast="בגרסה אמיתית אפשר לערוך כאן את הפרטים.">עריכת פרטים</button><button type="button" data-toast="התנתקת (הדגמה).">התנתקות</button></div><p class="hint">פרטי הדגמה</p>`],
  all: () => ['כל הפעולות', `<div class="grid-all">${ALL.map(([i, t, v]) => `<button type="button" data-open="${v}"><span class="bx">${i}</span>${t}</button>`).join('')}</div>`],
  send: () => ['שליחת חבילה', info('מכינים את המשלוח מהבית, משלמים מראש ומורידים בסניף או בלוקר.', [['למי שולחים?', 'שם הנמען'], ['לאן?', 'כתובת מלאה'], ['משקל משוער (ק״ג)', '1.5', 'number']], 'המשך לתשלום', 'המשלוח נשמר (הדגמה). בגרסה אמיתית תעבור לתשלום.')],
  calc: () => ['מחשבון תעריפים', info('בודקים כמה יעלה המשלוח לפני שיוצאים מהבית.', [['יעד', 'ישראל או מדינה בחו״ל'], ['משקל (ק״ג)', '2', 'number']], 'חישוב מחיר', 'בגרסה אמיתית המחיר המדויק מופיע כאן.')],
  customs: () => ['מכס ושחרור', info('חבילה מחו״ל מחכה לשחרור? מזינים את המספר ומשלמים מסים אונליין.', [['מספר משלוח', 'LP123456789CN']], 'בדיקת סטטוס', 'בגרסה אמיתית מופיע כאן סכום המסים לתשלום.')],
  zip: () => ['איתור מיקוד', info('מזינים כתובת ומקבלים מיקוד.', [['עיר', 'תל אביב'], ['רחוב ומספר', 'הרצל 1']], 'איתור', 'בגרסה אמיתית המיקוד מופיע כאן.')],
  courier: () => ['שליח עד הבית', info('שליח אוסף את החבילה מהבית ומוסר אותה ליד של הנמען.', [['כתובת איסוף', 'רחוב, מספר ועיר'], ['מתי נוח?', 'מחר בבוקר']], 'הזמנת שליח', 'השליח הוזמן (הדגמה).')],
  forward: () => ['הפניית דואר', info('עברתם דירה? הדואר יגיע לכתובת החדשה.', [['כתובת ישנה', 'רחוב, מספר ועיר'], ['כתובת חדשה', 'רחוב, מספר ועיר']], 'הפעלת הפניה', 'ההפניה נשמרה (הדגמה).')],
  business: () => ['שירותים לעסקים', `<p class="hint" style="font-size:.95rem;color:var(--ink)">משלוחים, דיוור והחזרות לעסק שלך, עם חשבון ותשלום מרוכז.</p><div class="list">${li(IC.briefcase, 'חשבון עסקי', 'תנאים ותשלום מרוכז')}${li(IC.box, 'משלוחי אונליין', 'חיבור החנות שלכם')}${li(IC.mail, 'דיוור כמותי', 'מכתבים ועלונים')}${li(IC.ret, 'החזרות מלקוחות', 'מדבקת החזרה מוכנה')}</div>`],
  'promo-card': () => ['כרטיס נטען', `<img src="${A}ph-cards.webp" alt="" style="width:100%;border-radius:22px"><p style="margin-top:14px">מזמינים כרטיס נטען אונליין ומקבלים אותו עד הבית.</p><button class="btn s" style="width:100%;margin-top:14px" type="button" data-toast="בגרסה אמיתית תעבור כאן להזמנה.">להזמנת כרטיס</button>`],
  'promo-app': () => ['הכל באפליקציה', `<img src="${A}ph-app.webp" alt="" style="width:100%;border-radius:22px"><p style="margin-top:14px">כל המשלוחים במקום אחד, עם התראה ברגע שהחבילה יוצאת אליך.</p><button class="btn s" style="width:100%;margin-top:14px" type="button" data-toast="בגרסה אמיתית כאן יופיעו קישורים לחנויות האפליקציות.">להורדת האפליקציה</button>`],
  'promo-car': () => ['ביטוח רכב', `<img src="${A}ill-car.webp" alt="" style="width:100%;border-radius:22px;background:var(--tint);mix-blend-mode:multiply;padding:10px 30px"><p style="margin-top:14px">משווים כמה הצעות מחברות ביטוח בשיחה אחת, ואתם רק בוחרים.</p><button class="btn s" style="width:100%;margin-top:14px" type="button" data-toast="בגרסה אמיתית הכפתור הזה מחייג. בקונספט הוא לא מחייג.">לבדיקת מחיר</button>`],
  menu: () => ['תפריט', `<div class="list">${[['מעקב משלוח', 'track', IC.box], ['סניפים ותורים', 'branches', IC.pin], ['כל הפעולות', 'all', IC.grid], ['לעסקים', 'business', IC.briefcase], ['שאלות נפוצות', 'faq', IC.doc], ['נגישות', 'a11y', IC.user]].map(([t, v, i]) => li(i, t, '', '', false, `data-open="${v}"`)).join('')}</div><p class="hint" style="margin-top:14px">קונספט עיצוב מחדש לתיק עבודות. זה לא האתר הרשמי.</p>`],
  chat: () => ['צ׳אט', `<div class="chat" id="chat"><p class="msg them">היי, אני הנציגה הדיגיטלית. במה אפשר לעזור?</p></div>
    <div class="chips">${['איפה החבילה שלי?', 'שעות פתיחה', 'לדבר עם נציג'].map(c => `<button type="button" data-say="${c}">${c}</button>`).join('')}</div><p class="hint">צ׳אט להדגמה, התשובות קבועות מראש.</p>`],
  faq: () => ['שאלות נפוצות', `<div class="faq">${[
    ['איך עוקבים אחרי משלוח?', 'מקלידים את מספר המשלוח בשדה החיפוש או סורקים את הברקוד מהקבלה, ורואים איפה החבילה ומתי היא צפויה להגיע.'],
    ['מה עושים אם החבילה לא הגיעה?', 'בודקים קודם את סטטוס המשלוח. אם הוא לא התעדכן כמה ימים, פונים לשירות הלקוחות עם מספר המשלוח.'],
    ['אפשר לאסוף חבילה מלוקר?', 'כן. בעמוד המשלוח בוחרים איסוף מלוקר, ומקבלים קוד לפתיחה כשהחבילה מגיעה.'],
    ['איך משלמים מסים על חבילה מחו״ל?', 'בעמוד מכס ושחרור מזינים את מספר המשלוח, רואים את הסכום ומשלמים אונליין.'],
  ].map(([q, a]) => `<details><summary>${q}${IC.down}</summary><p>${a}</p></details>`).join('')}</div><p class="hint">תשובות כלליות לצורך הדגמה.</p>`],
  a11y: () => ['נגישות', `
    <div class="opt"><div><strong>גודל טקסט</strong><small>מגדיל את כל הטקסט בדף</small></div>
      <div class="stepper" role="group" aria-label="גודל טקסט">${[[1, 'א'], [1.15, 'א+'], [1.3, 'א++']].map(([v, l]) => `<button type="button" data-fs="${v}" aria-pressed="${prefs.fs === v}">${l}</button>`).join('')}</div></div>
    <div class="opt"><div><strong>ניגודיות גבוהה</strong><small>טקסט משני כהה יותר</small></div><button type="button" class="switch" role="switch" data-pref="hc" aria-checked="${prefs.hc}" aria-label="ניגודיות גבוהה"></button></div>
    <div class="opt"><div><strong>עצירת אנימציות</strong><small>בלי תנועה בדף</small></div><button type="button" class="switch" role="switch" data-pref="nm" aria-checked="${prefs.nm}" aria-label="עצירת אנימציות"></button></div>
    <p class="hint" style="margin-top:14px">הדף בנוי לניווט במקלדת ולקוראי מסך. ההגדרות נשמרות בדפדפן הזה בלבד.</p>`],
  stub: el => [el?.textContent?.trim() || 'מידע', `<p>בגרסה אמיתית יופיע כאן העמוד המלא.</p><p class="hint">הקונספט הזה מתמקד בדף הבית.</p>`],
};

const open = (name, el) => {
  const v = VIEWS[name]; if (!v) return;
  const [t, body] = v(el);
  sTitle.textContent = t;
  sBody.innerHTML = body;
  sBody.scrollTop = 0;
  if (!sheet.open) { lastFocus = document.activeElement; sheet.showModal(); }
  bindTrack();
  const first = $('#trk-in, #q, #city', sBody);
  if (first && matchMedia('(hover:hover)').matches) first.focus();
  if (name === 'search') bindSearch();
  if (name === 'track' && el?.dataset.code) $('#trk').requestSubmit();
};

/* search */
const INDEX = [
  ...ALL.map(([i, t, v]) => [i, t, v]),
  ...Object.values(SERVICES).flat().map(([t, s, v]) => [IC.doc, t, v, s]),
  [IC.clock, 'שעות פתיחה של סניפים', 'branches'],
  [IC.doc, 'שאלות נפוצות', 'faq'],
];
const bindSearch = () => {
  const q = $('#q'), res = $('#q-res');
  const run = () => {
    const raw = q.value.trim(), v = normal(raw);
    if (!raw) { res.innerHTML = ''; return; }
    let out = '';
    if (/^[A-Z]{2}\d{3,}/.test(v)) out += li(IC.box, `מעקב אחרי ${v}`, 'פתיחת מעקב משלוח', '', false, `data-open="track" data-code="${esc(v)}"`);
    const seen = new Set();
    INDEX.filter(([, t, , s]) => (t + ' ' + (s || '')).includes(raw)).forEach(([i, t, vv, s]) => { if (seen.has(t)) return; seen.add(t); out += li(i, t, s || '', '', false, `data-open="${vv}"`); });
    res.innerHTML = out || `<p class="hint">לא נמצאו תוצאות ל״${esc(raw)}״. נסו מילה אחרת, או פנו אלינו בצ׳אט.</p>`;
  };
  q.addEventListener('input', run);
  $('#srch-f').addEventListener('submit', e => { e.preventDefault(); run(); });
};

/* quick track (desktop) */
$('#qt')?.addEventListener('submit', e => {
  e.preventDefault();
  const inp = $('#qt-in');
  open('track', { dataset: { code: normal(inp.value) || 'RR123456789IL' } });
  inp.value = '';
});

/* ---------- global clicks ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-open],[data-close],[data-toast],[data-q],[data-fs],[data-pref],[data-say],[data-done]');
  if (!t) return;
  if (t.matches('[data-done]')) { e.preventDefault(); toast(t.dataset.done); return; }
  if (t.dataset.open) { e.preventDefault(); open(t.dataset.open, t); return; }
  if (t.matches('[data-close]')) { closeSheet(); return; }
  if (t.dataset.toast) { toast(t.dataset.toast); return; }
  if (t.dataset.q) { const q = $('#q'); q.value = t.dataset.q; q.dispatchEvent(new Event('input')); return; }
  if (t.dataset.fs) {
    prefs.fs = +t.dataset.fs; store.set('fs', prefs.fs); applyPrefs();
    $$('[data-fs]', sBody).forEach(b => b.setAttribute('aria-pressed', b === t)); return;
  }
  if (t.dataset.pref) {
    const k = t.dataset.pref; prefs[k] = !prefs[k]; store.set(k, prefs[k]); applyPrefs();
    t.setAttribute('aria-checked', prefs[k]); return;
  }
  if (t.dataset.say) {
    const chat = $('#chat'), q = t.dataset.say;
    const ans = { 'איפה החבילה שלי?': 'החבילה RR123456789IL יצאה למסירה, והיא צפויה להגיע מחר בין 10:00 ל־14:00.', 'שעות פתיחה': 'רוב הסניפים פתוחים א׳–ה׳ עד 19:00. בעמוד הסניפים רואים את השעות של כל סניף.', 'לדבר עם נציג': 'מעבירה אותך לנציג אנושי. זמן ההמתנה המשוער הוא כמה דקות (הדגמה).' }[q];
    chat.insertAdjacentHTML('beforeend', `<p class="msg me">${esc(q)}</p>`);
    setTimeout(() => { chat.insertAdjacentHTML('beforeend', `<p class="msg them">${esc(ans)}</p>`); sBody.scrollTop = sBody.scrollHeight; }, 500);
  }
});

/* ---------- sections drift in as they reach the viewport; normal scrolling, no snapping ---------- */
{
  const calm = prefs.nm || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const secs = $$('main .block, .foot');
  $$('#tiles .tile').forEach((t, i) => t.style.setProperty('--n', i));
  if (!calm && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    secs.forEach(s => { s.classList.add('rv'); io.observe(s); });
  }
}

/* ---------- entrance: reveal, stamp, fill the timeline ---------- */
const still = () => prefs.nm || matchMedia('(prefers-reduced-motion:reduce)').matches;
const fill = () => $$('#timeline li').forEach(li => { li.className = li.dataset.c; });
const enter = () => requestAnimationFrame(() => {
  document.body.classList.add('ready');
  if (still()) { $('.route').classList.add('stamped'); fill(); return; }
  setTimeout(() => {
    $('.route').classList.add('stamped');
    $$('#timeline li').forEach((li, i) => setTimeout(() => { li.className = li.dataset.c; }, 380 + i * 170));
  }, 650);
});

/* ---------- opening: plays the brand film if one is in assets, else the code reveal; always ends on the real logo ---------- */
const intro = $('#intro');
if (!document.documentElement.classList.contains('has-intro') || !intro) enter();
else {
  try { sessionStorage.setItem('intro-seen', '1'); } catch {}
  const vid = $('#intro-v');
  let done = false, timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const finish = () => {
    if (done) return; done = true;
    timers.forEach(clearTimeout); vid.pause(); three?.stop();
    intro.classList.add('out');
    setTimeout(() => { document.documentElement.classList.remove('has-intro'); intro.remove(); }, 850);
    setTimeout(enter, 250);
  };
  const reveal = () => {
    /* sparks shed by the laser as it passes: each one lights up when the scan line reaches its x */
    const st = $('.in-stage', intro);
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * 100, s = document.createElement('i');
      s.className = 'in-spark';
      s.style.cssText = `right:${x}%;top:${8 + Math.random() * 84}%;--dx:${(Math.random() - .5) * 60}px;--dy:${-20 - Math.random() * 50}px;--sz:${2 + Math.random() * 3}px;animation-delay:${(x / 100) * 1.05 + Math.random() * .08}s`;
      st.appendChild(s);
    }
    intro.classList.add('playing'); later(finish, 2900);
  };
  $('#intro-skip').addEventListener('click', finish);
  intro.addEventListener('click', e => { if (e.target === intro || e.target === vid) finish(); });
  addEventListener('keydown', e => { if (!done && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) finish(); });

  const src = matchMedia('(max-aspect-ratio:1/1)').matches ? 'assets/intro-9x16.mp4' : 'assets/intro-16x9.mp4';
  let decided = false;
  let three = null;
  const useCode = () => {
    if (decided) return; decided = true; vid.remove();
    if (window.PostIntro && PostIntro.supported()) {
      try {
        intro.classList.add('three');
        three = PostIntro.play($('#intro-c'), {
          onFlash: () => intro.classList.add('flash'),
          onEnd: () => { intro.classList.add('landed'); later(finish, 1100); },
        });
        later(finish, 11500);
        return;
      } catch (e) { intro.classList.remove('three'); }
    }
    intro.classList.add('flat'); $('#intro-c').remove(); reveal();
  };
  vid.addEventListener('error', useCode);
  vid.addEventListener('loadeddata', () => {
    if (decided) return; decided = true;
    intro.classList.add('vid');
    vid.play().catch(() => { intro.classList.remove('vid'); intro.classList.add('flat'); reveal(); });
    later(finish, 14000);
  });
  /* the film ends on white: drop the video and land on the real logo */
  vid.addEventListener('ended', () => { intro.classList.remove('vid'); intro.classList.add('flat'); reveal(); });
  later(useCode, 600);
  vid.src = src;
}
}
