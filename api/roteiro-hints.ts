import { GoogleGenerativeAI } from '@google/generative-ai';
import { getClientIp, isRateLimited } from './_lib/rateLimit.js';
import {
  buildHintsPrompt, hintCacheKey, hintsFromFields, hintsToFields, parseHintsResponse, sanitizeHintRequest,
  type GeneratedHints,
} from './_lib/roteiroAi.js';
import { consumeAiQuota, QUOTA_MESSAGE, rest, roteiroAiGate } from './_lib/roteiroGate.js';
import { parsePromptArea } from './_lib/roteiroAreaPrompt.js';

// /api/roteiro-hints — pergunta + 3 dicas por estrutura, no tipo pedido (item 6.26, Fase 6).
// 1 chamada por seção (até 40 itens). Antes da IA, o cache compartilhado: o que algum aluno já
// gerou para a mesma estrutura e os mesmos tipos volta sem gastar nada. Só os que faltam vão à
// IA, e aí gasta 1 uso do teto mensal.

const MODEL = 'gemini-3.6-flash';

interface HintsRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body: { items?: unknown; roteiroTitle?: unknown; sectionTitle?: unknown; area?: unknown };
}

interface HintsResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

export default async function handler(req: HintsRequest, res: HintsResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });
  if (isRateLimited(getClientIp(req.headers))) {
    return res.status(429).json({ error: 'Muitas requisições. Aguarde um minuto e tente novamente.' });
  }

  const gate = await roteiroAiGate(req.headers, 'Dicas com IA são exclusivas para usuários VIP.');
  if (!gate.ok) return res.status(gate.status).json(gate.body);

  const items = sanitizeHintRequest(req.body?.items);
  if (!items) return res.status(400).json({ error: 'Pedido inválido: envie de 1 a 40 estruturas com nome.' });
  const context = {
    roteiroTitle: typeof req.body?.roteiroTitle === 'string' ? req.body.roteiroTitle : '',
    sectionTitle: typeof req.body?.sectionTitle === 'string' ? req.body.sectionTitle : '',
    area: parsePromptArea(req.body?.area),
  };

  try {
    const keys = items.map((i) => hintCacheKey(i.answer, i.hintTypes, context.area));
    const results: (GeneratedHints | null)[] = items.map(() => null);
    const cached = await rest.batchGet(gate.idToken, keys.map((k) => `roteiroDicasCache/${k}`)).catch((error: unknown) => {
      console.error('Cache de dicas indisponível:', error);
      return new Map();
    });
    keys.forEach((k, i) => {
      const fields = cached.get(`roteiroDicasCache/${k}`);
      if (fields) results[i] = hintsFromFields(fields, items[i].hintTypes);
    });
    const fromCache = results.filter(Boolean).length;

    const missing = items.map((item, i) => ({ item, i })).filter(({ i }) => !results[i]);
    if (missing.length > 0) {
      if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'Chave de API não configurada no servidor Vercel.' });
      if ((await consumeAiQuota(gate)) === 'limit') return res.status(429).json({ error: QUOTA_MESSAGE, code: 'ai-quota' });

      const model = new GoogleGenerativeAI(process.env.GEMINI_API_KEY).getGenerativeModel({
        model: MODEL,
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      });
      const missingItems = missing.map((m) => m.item);
      const response = await model.generateContent(buildHintsPrompt(missingItems, context));
      const generated = parseHintsResponse(response.response.text(), missingItems);

      const toCache: { path: string; fields: ReturnType<typeof hintsToFields> }[] = [];
      generated.forEach((hints, j) => {
        const { item, i } = missing[j];
        results[i] = hints;
        toCache.push({ path: `roteiroDicasCache/${keys[i]}`, fields: hintsToFields(item.answer, hints, gate.uid, Date.now()) });
      });
      await rest.createDocs(gate.idToken, toCache);
    }

    return res.status(200).json({ results, fromCache, generated: results.filter(Boolean).length - fromCache, modelUsed: MODEL });
  } catch (error) {
    console.error('Erro ao gerar dicas:', error);
    return res.status(502).json({ error: 'A IA não respondeu agora. Tente de novo em instantes.' });
  }
}
