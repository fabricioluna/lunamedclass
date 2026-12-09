import { GoogleGenerativeAI } from '@google/generative-ai';
import { getClientIp, isRateLimited } from './_lib/rateLimit.js';
import { buildImportPrompt, MAX_IMPORT_CHARS } from './_lib/roteiroImportPrompt.js';
import { parsePromptArea } from './_lib/roteiroAreaPrompt.js';
import { consumeAiQuota, QUOTA_MESSAGE, roteiroAiGate } from './_lib/roteiroGate.js';

// /api/roteiro-import — organiza o texto de um roteiro (extraído do PDF no navegador) em seções e
// estruturas (item 6.26, Fase 5). Só VIP ou admin; cada chamada gasta 1 uso do teto mensal
// (Fase 6). O cliente valida e o aluno revisa o resultado antes de criar o roteiro.

const MODEL = 'gemini-3.6-flash';

interface ImportRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body: { text?: unknown; fileName?: unknown; area?: unknown };
}

interface ImportResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

export default async function handler(req: ImportRequest, res: ImportResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });

  if (isRateLimited(getClientIp(req.headers))) {
    return res.status(429).json({ error: 'Muitas requisições. Aguarde um minuto e tente novamente.' });
  }

  const gate = await roteiroAiGate(req.headers, 'Importar com IA é exclusivo para usuários VIP.');
  if (!gate.ok) return res.status(gate.status).json(gate.body);

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName : 'roteiro';
  if (!text) return res.status(400).json({ error: 'Nenhum texto para organizar.' });
  if (text.length > MAX_IMPORT_CHARS) return res.status(413).json({ error: 'Texto grande demais. Divida o material em partes.' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'Chave de API não configurada no servidor Vercel.' });

  try {
    if ((await consumeAiQuota(gate)) === 'limit') return res.status(429).json({ error: QUOTA_MESSAGE, code: 'ai-quota' });
    const model = new GoogleGenerativeAI(process.env.GEMINI_API_KEY).getGenerativeModel({
      model: MODEL,
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
    });
    const result = await model.generateContent(buildImportPrompt(text, fileName, parsePromptArea(req.body?.area)));
    return res.status(200).json({ raw: result.response.text(), modelUsed: MODEL });
  } catch (error) {
    console.error('Erro ao organizar roteiro:', error);
    return res.status(502).json({ error: 'A IA não respondeu agora. Tente de novo em instantes.' });
  }
}
