// כללי האיכות של הבוט, כקוד. כל הודעה ללקוח נבדקת מולם בבדיקות ובסימולציה של 1,000 השיחות.

import { NODES, RELATED_TOPICS, topicOf, ACTION_BUTTONS } from './content.js';
import { countEmoji, countSentences } from './text.js';

export const LIMITS = {
  buttonTitle: 20, // וואטסאפ: כפתור תשובה עד 20 תווים
  templateButtonTitle: 25, // וואטסאפ: כפתור בתבנית עד 25 תווים
  body: 1024,
  maxSentences: 2,
  maxEmoji: 1,
};

const BAD_TEXT = /undefined|null|NaN|\[object|\{\{|\s{2,}(?!\n)|\s[.,!?:](?!\d)/;

function targetOf(buttonId) {
  if (!buttonId) return null;
  if (NODES[buttonId] || ACTION_BUTTONS[buttonId]) return buttonId;
  return null; // כפתורי שלב בהזמנה (pkg:, terms_ok: וכו')
}

export function checkCustomerMessage(msg) {
  const problems = [];
  const body = msg.body || '';
  if (!body.trim()) problems.push('הודעה ריקה');
  if (body.length > LIMITS.body) problems.push(`הודעה ארוכה מדי (${body.length} תווים)`);
  for (const line of body.split('\n')) {
    if (BAD_TEXT.test(line)) problems.push(`טקסט פגום: "${line}"`);
  }
  const emoji = countEmoji(body);
  if (emoji > LIMITS.maxEmoji) problems.push(`יותר מאימוג'י אחד (${emoji})`);
  if (!msg.meta?.long) {
    const sentences = countSentences(body);
    if (sentences > LIMITS.maxSentences) problems.push(`יותר משני משפטים (${sentences}): "${body}"`);
  }

  if (msg.kind !== 'buttons' && msg.kind !== 'template') {
    problems.push(`הודעה ללקוח בלי כפתורים (${msg.kind})`);
    return problems;
  }
  const btns = msg.buttons || [];
  if (btns.length !== 3) problems.push(`צריך בדיוק 3 כפתורים, יש ${btns.length}`);
  const titles = new Set();
  for (const b of btns) {
    const limit = msg.kind === 'template' ? LIMITS.templateButtonTitle : LIMITS.buttonTitle;
    if (!b.title || b.title.length > limit) problems.push(`כיתוב כפתור לא תקין: "${b.title}" (${b.title?.length})`);
    if (titles.has(b.title)) problems.push(`כפתור כפול: "${b.title}"`);
    titles.add(b.title);
    if (BAD_TEXT.test(b.title || '')) problems.push(`כיתוב כפתור פגום: "${b.title}"`);
  }

  // שאלות ההמשך קשורות לנושא של התשובה
  const nodeId = msg.meta?.nodeId;
  if (nodeId && NODES[nodeId]) {
    const allowed = RELATED_TOPICS[NODES[nodeId].topic];
    for (const b of btns) {
      const target = targetOf(b.id);
      if (target === nodeId) problems.push(`כפתור שחוזר לאותה שאלה: ${b.id}`);
      if (target && !allowed.includes(topicOf(target))) {
        problems.push(`שאלת המשך לא קשורה: ${nodeId} (${NODES[nodeId].topic}) → ${target} (${topicOf(target)})`);
      }
    }
  }
  return problems;
}

export function checkAdminMessage(msg) {
  const problems = [];
  if (!msg.body || !msg.body.trim()) problems.push('הודעה ריקה לצלמת');
  if (/undefined|NaN|\[object/.test(msg.body || '')) problems.push(`טקסט פגום לצלמת: ${msg.body}`);
  if (msg.kind === 'buttons') {
    if (!msg.buttons.length || msg.buttons.length > 3) problems.push('מספר כפתורים לא תקין לצלמת');
    for (const b of msg.buttons) if (b.title.length > LIMITS.buttonTitle) problems.push(`כפתור ארוך לצלמת: ${b.title}`);
  }
  if (!msg.fallbackTemplate) problems.push('אין תבנית גיבוי להודעה לצלמת');
  return problems;
}

// בדיקה סטטית של כל גרף השאלות.
export function checkGraph() {
  const problems = [];
  for (const [id, node] of Object.entries(NODES)) {
    if (!node.button || node.button.length > LIMITS.buttonTitle) problems.push(`${id}: כיתוב כפתור לא תקין`);
    if (node.followups.length !== 3) problems.push(`${id}: צריך 3 שאלות המשך`);
    if (new Set(node.followups).size !== 3) problems.push(`${id}: שאלות המשך כפולות`);
    for (const f of node.followups) {
      if (!NODES[f] && !ACTION_BUTTONS[f]) problems.push(`${id}: שאלת המשך לא קיימת ${f}`);
      else if (f === id) problems.push(`${id}: מפנה לעצמו`);
      else if (!RELATED_TOPICS[node.topic].includes(topicOf(f))) problems.push(`${id} → ${f}: לא קשור`);
    }
  }
  return problems;
}
