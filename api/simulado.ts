import { createRateLimiter } from './_lib/rateLimit.js';
import { firestoreRestGetter } from './_lib/aiAccess.js';
import { roteiroAiGate } from './_lib/roteiroGate.js';
import { generate, LlmConfigError } from './_lib/llm.js';
import {
  buildPatientSystem, buildPreceptorSystem, findSimCase, formatTranscript, sanitizeHistory,
} from './_lib/simCase.js';
import { findAiModel, parseAiModelsConfig, type AiModelsConfig } from '../utils/aiModels.js';

// /api/simulado — simulados com pacientes virtuais (planejamento de 2026-12-14).
// Ações:
//   patient  → a fala do paciente para a última mensagem do aluno;
//   feedback → o feedback do preceptor sobre o atendimento inteiro.
// Por enquanto só o ADMIN usa (comparação de modelos na área do administrador); a tela do aluno
// ainda não existe. Quando existir, VIP entra aqui com o limite mensal no servidor.
// O admin pode forçar os modelos da chamada (para comparar combinações); sem isso vale
// config/aiModels, e na falta dele o padrão Haiku + Opus.

const PROJECT_ID = 'monitor-virtual-fms';
const FIREBASE_WEB_API_KEY = 'AIzaSyA_1Yjc5ez_9movyA4sGPM8z-9BZ3oeiLU'; // pública por design (firebase.ts)
const getFirestoreDoc = firestoreRestGetter(PROJECT_ID, FIREBASE_WEB_API_KEY);

// Uma comparação dispara 3 combinações em paralelo, ~10 chamadas cada.
const isLimited = createRateLimiter({ shortWindowMs: 60_000, shortMax: 60, longWindowMs: 3_600_000, longMax: 600, maxTracked: 500 });

interface SimRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body: { action?: unknown; caseId?: unknown; history?: unknown; models?: unknown };
}

interface SimResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

const overrideModels = (raw: unknown): Partial<AiModelsConfig> => {
  const data = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    ...(findAiModel(data.patient) ? { patient: data.patient as string } : {}),
    ...(findAiModel(data.preceptor) ? { preceptor: data.preceptor as string } : {}),
  };
};

export default async function handler(req: SimRequest, res: SimResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });

  const gate = await roteiroAiGate(req.headers, 'Os simulados com pacientes virtuais são exclusivos para usuários VIP.');
  if (!gate.ok) return res.status(gate.status).json(gate.body);
  if (!gate.admin) return res.status(403).json({ error: 'Os simulados com pacientes virtuais ainda não foram liberados.', code: 'ai-access' });
  if (isLimited(gate.uid)) return res.status(429).json({ error: 'Muitas requisições. Aguarde um minuto e tente novamente.' });

  const { action } = req.body ?? {};
  const simCase = findSimCase(req.body?.caseId);
  const history = sanitizeHistory(req.body?.history);
  if ((action !== 'patient' && action !== 'feedback') || !simCase || !history) {
    return res.status(400).json({ error: 'Pedido inválido.' });
  }
  if (action === 'patient' && history[history.length - 1].role !== 'student') {
    return res.status(400).json({ error: 'A última mensagem precisa ser do aluno.' });
  }

  try {
    const saved = await getFirestoreDoc('config/aiModels', gate.idToken).catch(() => null);
    const models: AiModelsConfig = {
      ...parseAiModelsConfig({ patient: saved?.patient?.stringValue, preceptor: saved?.preceptor?.stringValue }),
      ...overrideModels(req.body?.models),
    };

    const result =
      action === 'patient'
        ? await generate({
            modelId: models.patient,
            role: 'patient',
            system: buildPatientSystem(simCase),
            messages: history.map((t) => ({ role: t.role === 'student' ? 'user' : 'assistant', text: t.text })),
          })
        : await generate({
            modelId: models.preceptor,
            role: 'preceptor',
            system: buildPreceptorSystem(simCase),
            messages: [{ role: 'user', text: `Transcrição do atendimento:\n\n${formatTranscript(simCase, history)}` }],
          });

    return res.status(200).json({ ...result, model: action === 'patient' ? models.patient : models.preceptor });
  } catch (error) {
    if (error instanceof LlmConfigError) return res.status(500).json({ error: error.message, code: 'ai-config' });
    console.error('Erro no simulado:', error);
    const message = error instanceof Error ? error.message : String(error);
    return res.status(502).json({ error: 'A IA não respondeu. Tente de novo.', details: message });
  }
}
