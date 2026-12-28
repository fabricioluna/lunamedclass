import { createRateLimiter } from './_lib/rateLimit.js';
import { roteiroAiGate } from './_lib/roteiroGate.js';
import { generate, LlmConfigError } from './_lib/llm.js';
import { buildDraftMessage, DRAFT_SYSTEM, parseDraftResponse, sanitizeDraftRequest } from './_lib/bankDraftPrompt.js';
import { estimateCostUsd } from '../utils/aiModels.js';

// /api/banco-rascunho: a IA escreve até 5 rascunhos de questões para o banco VIP. SÓ admin. Só
// devolve o texto: quem grava, como rascunho, é a tela do admin, e publicar exige a revisão dele.

// O modelo mais forte: erro de gabarito custa muito mais que a diferença de preço.
const MODEL = 'claude-opus-5-5';

const isLimited = createRateLimiter({ shortWindowMs: 60_000, shortMax: 6, longWindowMs: 3_600_000, longMax: 60, maxTracked: 100 });

interface DraftApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body: unknown;
}

interface DraftApiResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

export default async function handler(req: DraftApiRequest, res: DraftApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });

  const denied = 'Só administradores criam questões.';
  const gate = await roteiroAiGate(req.headers, denied);
  if (!gate.ok) return res.status(gate.status).json(gate.body);
  if (!gate.admin) return res.status(403).json({ error: denied, code: 'ai-access' });
  if (isLimited(gate.uid)) return res.status(429).json({ error: 'Muitos pedidos seguidos. Aguarde um minuto e continue.' });

  const request = sanitizeDraftRequest(req.body);
  if (!request) return res.status(400).json({ error: 'Escolha a subárea e informe o tema.' });

  try {
    const result = await generate({
      modelId: MODEL, role: 'draft', system: DRAFT_SYSTEM,
      messages: [{ role: 'user', text: buildDraftMessage(request) }],
    });
    return res.status(200).json({ drafts: parseDraftResponse(result.text), costUsd: estimateCostUsd(MODEL, result.usage) });
  } catch (error) {
    console.error('Erro ao rascunhar questões:', error);
    if (error instanceof LlmConfigError) return res.status(500).json({ error: error.message });
    return res.status(502).json({ error: 'A IA não respondeu agora. Tente de novo em instantes.' });
  }
}
