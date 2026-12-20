// גיבוי חכם לזיהוי שאלות: כשמילות המפתח לא זיהו את השאלה, Claude בוחר את הנושא המתאים מתוך רשימה סגורה.
// Claude לא כותב את התשובה ללקוח. התשובות תמיד מגיעות מהתוכן המאושר (content.js),
// כך שהעברית, האורך והעובדות נשארים בדיוק כמו שהוגדרו.

import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import * as z from 'zod/v4';
import { NODES, INTENT_IDS } from '../core/content.js';
import { defaultBusiness } from '../core/business.js';

function buildSystemPrompt(business) {
  const lines = INTENT_IDS.map((id) => {
    const node = NODES[id];
    const examples = node.phrases.filter((p) => !p.startsWith('~')).slice(0, 4).join(' / ');
    return `- ${id}: ${node.button}${examples ? ` (למשל: ${examples})` : ''}`;
  });
  return [
    `You route WhatsApp messages sent to the assistant of ${business.photographerFullName}, a photographer in Israel who shoots brit (circumcision ceremony) events and pregnancy (maternity) sessions.`,
    'Messages are usually in Hebrew, sometimes with typos or slang.',
    'Pick the single topic below that the customer is asking about. Topics starting with preg_ are about pregnancy sessions; the others are about brit shoots or both. If none fits, or the message is not a question about the photography service, answer "none".',
    'Topics:',
    ...lines,
  ].join('\n');
}

export function createClaudeClassifier({ apiKey, model, business = defaultBusiness, log = () => {} } = {}) {
  const client = new Anthropic(apiKey ? { apiKey } : {});
  const system = buildSystemPrompt(business);
  const schema = z.object({ intent: z.enum([...INTENT_IDS, 'none']) });

  return async function classify(text) {
    const response = await client.beta.messages.parse(
      {
        model: model || 'claude-opus-5-5',
        max_tokens: 2048,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low', format: betaZodOutputFormat(schema) },
        system,
        messages: [{ role: 'user', content: String(text).slice(0, 1000) }],
      },
      { timeout: 15_000 },
    );
    if (response.stop_reason === 'refusal') {
      log('claude_refusal', response.stop_details?.category ?? null);
      return null;
    }
    const intent = response.parsed_output?.intent;
    return intent && intent !== 'none' ? intent : null;
  };
}
