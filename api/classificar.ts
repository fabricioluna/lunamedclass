import { createRateLimiter } from './_lib/rateLimit.js';
import { roteiroAiGate } from './_lib/roteiroGate.js';
import { generate, LlmConfigError } from './_lib/llm.js';
import { buildClassifyMessage, buildClassifySystem, parseClassifyResponse, sanitizeClassifyRequest } from './_lib/classifyPrompt.js';
import { estimateCostUsd } from '../utils/aiModels.js';

// /api/classificar: a IA sugere a subárea de até 25 questões por vez. SÓ admin, e só sugere: quem
// grava é a tela do admin, depois da conferência.

// Qualidade primeiro: é um serviço feito uma vez por questão e o resultado fica gravado no banco.
const MODEL = 'claude-sonnet-5-5';

const isLimited = createRateLimiter({ shortWindowMs: 60_000, shortMax: 30, longWindowMs: 3_600_000, longMax: 300, maxTracked: 100 });

interface ClassifyApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body: unknown;
}

interface ClassifyApiResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

export default async function handler(req: ClassifyApiRequest, res: ClassifyApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });

  const denied = 'Só administradores classificam questões.';
  const gate = await roteiroAiGate(req.headers, denied);
  if (!gate.ok) return res.status(gate.status).json(gate.body);
  if (!gate.admin) return res.status(403).json({ error: denied, code: 'ai-access' });
  if (isLimited(gate.uid)) return res.status(429).json({ error: 'Muitos pedidos seguidos. Aguarde um minuto e continue.' });

  const request = sanitizeClassifyRequest(req.body);
  if (!request) return res.status(400).json({ error: 'Pedido inválido.' });

  try {
    const result = await generate({
      modelId: MODEL, role: 'classify',
      system: buildClassifySystem(request.subareas),
      messages: [{ role: 'user', text: buildClassifyMessage(request) }],
    });
    return res.status(200).json({
      suggestions: parseClassifyResponse(result.text, request),
      costUsd: estimateCostUsd(MODEL, result.usage),
    });
  } catch (error) {
    console.error('Erro ao sugerir classificação:', error);
    if (error instanceof LlmConfigError) return res.status(500).json({ error: error.message });
    return res.status(502).json({ error: 'A IA não respondeu agora. Tente de novo em instantes.' });
  }
}
