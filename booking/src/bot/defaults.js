// Suggested durations by business type and service name.

export const BUSINESS_TYPES = [
  { id: 'barber', title: 'מספרה / ברבר', base: 30 },
  { id: 'beauty', title: 'קוסמטיקה', base: 60 },
  { id: 'nails', title: 'ציפורניים', base: 60 },
  { id: 'hair', title: 'עיצוב שיער', base: 60 },
  { id: 'fitness', title: 'אימון / כושר', base: 60 },
  { id: 'clinic', title: 'טיפולים / קליניקה', base: 45 },
  { id: 'other', title: 'אחר', base: 30 },
];

const KEYWORDS = [
  [/זקן/, 15], [/שפם/, 10], [/תספורת ילד|ילדים/, 20], [/תספורת|קיצור/, 30], [/פן/, 30],
  [/החלקה/, 120], [/צבע|גוונים|הבהרה/, 90], [/תסרוקת/, 60],
  [/גבות|שפם|שעווה פנים/, 20], [/הסרת שיער|שעווה|לייזר/, 30],
  [/מניקור/, 45], [/פדיקור/, 60], [/ג'?ל|לק|בנייה/, 60], [/מילוי/, 60],
  [/טיפול פנים|ניקוי/, 60], [/איפור/, 60], [/ריסים/, 90],
  [/עיסוי|מסאז/, 60], [/אימון|שיעור|פילאטיס|יוגה/, 60], [/ייעוץ|פגישה/, 45], [/טיפול/, 45],
];

export function suggestDuration(name, type = 'other') {
  const parts = String(name).split(/\s+ו|\s*\+\s*|\s*&\s*/).filter(Boolean);
  if (parts.length > 1) {
    const sum = parts.map((p) => KEYWORDS.find(([re]) => re.test(p))?.[1]).filter(Boolean);
    if (sum.length === parts.length) return sum.reduce((a, b) => a + b, 0);
  }
  const hit = KEYWORDS.find(([re]) => re.test(name));
  if (hit) return hit[1];
  return BUSINESS_TYPES.find((t) => t.id === type)?.base || 30;
}

export function fmtDuration(min) {
  if (min === 60) return 'שעה';
  if (min === 30) return 'חצי שעה';
  if (min === 15) return 'רבע שעה';
  if (min === 90) return 'שעה וחצי';
  if (min === 120) return 'שעתיים';
  return `${min} דק׳`;
}
