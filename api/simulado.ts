import { createRateLimiter } from './_lib/rateLimit.js';
import { firestoreRestGetter } from './_lib/aiAccess.js';
import { roteiroAiGate } from './_lib/roteiroGate.js';
import { generate, LlmConfigError } from './_lib/llm.js';
import {
  buildCheckpointSystem, buildHelpSystem, buildPatientSystem, buildPreceptorSystem, findComparisonScript, findSimCase, formatTranscript,
  parseCheckpoint, patientView, sanitizeHistory, sanitizeNotes, type SimMode,
} from './_lib/simCase.js';
import { findAiModel, parseAiModelsConfig, type AiModelsConfig } from '../utils/aiModels.js';

// /api/simulado — simulados com pacientes virtuais (planejamento de 2026-12-14).
// Ações:
//   case       → ficha + falas fixas do aluno para a comparação de modelos (SÓ admin, sempre:
//                entrega o diagnóstico);
//   patient    → a fala do paciente para a última mensagem do aluno;
//   checkpoint → o preceptor decide se interrompe por causa da última fala do aluno;
//   feedback   → o feedback do preceptor sobre o atendimento inteiro;
//   help       → dica do preceptor quando o aluno pede ajuda (vale em qualquer momento, até antes da 1ª fala).
// Por enquanto só o ADMIN usa (comparação de modelos na área do administrador); a tela do aluno
// ainda não existe. Quando existir, VIP entra aqui com o limite mensal no servidor.
// O admin pode forçar os modelos da chamada (para comparar combinações); sem isso vale
// config/aiModels, e na falta dele o padrão Haiku + Opus.

const PROJECT_ID = 'monitor-virtual-fms';
const FIREBASE_WEB_API_KEY = 'AIzaSyA_1Yjc5ez_9movyA4sGPM8z-9BZ3oeiLU'; // pública por design (firebase.ts)
const getFirestoreDoc = firestoreRestGetter(PROJECT_ID, FIREBASE_WEB_API_KEY);

// Uma comparação dispara 3 combinações em paralelo, ~25 chamadas cada (paciente + preceptor por fala).
const isLimited = createRateLimiter({ shortWindowMs: 60_000, shortMax: 150, longWindowMs: 3_600_000, longMax: 1200, maxTracked: 500 });

interface SimRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body: { action?: unknown; caseId?: unknown; history?: unknown; notes?: unknown; models?: unknown; mode?: unknown };
}

interface SimResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

const overrideModels = (raw: unknown): Partial<AiModelsConfig> => {
  const data = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    ...(findAiModel(data.patient) ? { patient: data.patient as string } : {}),
    ...(findAiModel(data.preceptor) ? { preceptor: data.preceptor as string } : {}),
    ...(findAiModel(data.feedback) ? { feedback: data.feedback as string } : {}),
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
  if (action === 'case') {
    // Só os casos usados na comparação de modelos têm falas fixas; os demais servem ao atendimento livre.
    if (!simCase) return res.status(400).json({ error: 'Pedido inválido.' });
    return res.status(200).json({ case: simCase, script: findComparisonScript(simCase.id) ?? [] });
  }

  const isHelp = action === 'help';
  const rawHistory = req.body?.history;
  const history = isHelp && Array.isArray(rawHistory) && rawHistory.length === 0 ? [] : sanitizeHistory(rawHistory);
  // A ajuda pode vir depois de exames pedidos e ainda sem fala nova: aceita anotações do turno seguinte.
  const notes = history && sanitizeNotes(req.body?.notes, Math.ceil(history.length / 2) + (isHelp ? 1 : 0));
  if ((action !== 'patient' && action !== 'checkpoint' && action !== 'feedback' && !isHelp) || !simCase || !history || !notes) {
    return res.status(400).json({ error: 'Pedido inválido.' });
  }
  if ((action === 'patient' || action === 'checkpoint') && history[history.length - 1].role !== 'student') {
    return res.status(400).json({ error: 'A última mensagem precisa ser do aluno.' });
  }

  try {
    const saved = await getFirestoreDoc('config/aiModels', gate.idToken).catch(() => null);
    const models: AiModelsConfig = {
      ...parseAiModelsConfig({ patient: saved?.patient?.stringValue, preceptor: saved?.preceptor?.stringValue, feedback: saved?.feedback?.stringValue }),
      ...overrideModels(req.body?.models),
    };

    const mode: SimMode = req.body?.mode === 'free' ? 'free' : 'script';
    const transcript = `Transcrição do atendimento:\n\n${formatTranscript(simCase, history, notes)}`;
    if (action === 'patient') {
      const result = await generate({
        modelId: models.patient,
        role: 'patient',
        system: buildPatientSystem(simCase),
        messages: patientView(history).map((t) => ({ role: t.role === 'student' ? 'user' : 'assistant', text: t.text })),
      });
      return res.status(200).json({ ...result, model: models.patient });
    }
    if (action === 'checkpoint') {
      const result = await generate({
        modelId: models.preceptor,
        role: 'checkpoint',
        system: buildCheckpointSystem(simCase, mode),
        messages: [{ role: 'user', text: transcript }],
      });
      const intervention = parseCheckpoint(result.text);
      return res.status(200).json({ ...result, text: intervention ?? '', raw: result.text, model: models.preceptor });
    }
    if (isHelp) {
      const result = await generate({
        modelId: models.preceptor,
        role: 'checkpoint',
        system: buildHelpSystem(simCase),
        messages: [{ role: 'user', text: history.length || notes.length ? transcript : 'O atendimento ainda não começou.' }],
      });
      return res.status(200).json({ ...result, text: result.text.trim(), model: models.preceptor });
    }
    const result = await generate({
      modelId: models.feedback,
      role: 'feedback',
      system: buildPreceptorSystem(simCase, mode),
      messages: [{ role: 'user', text: transcript }],
    });
    return res.status(200).json({ ...result, model: models.feedback });
  } catch (error) {
    if (error instanceof LlmConfigError) return res.status(500).json({ error: error.message, code: 'ai-config' });
    console.error('Erro no simulado:', error);
    const message = error instanceof Error ? error.message : String(error);
    return res.status(502).json({ error: 'A IA não respondeu. Tente de novo.', details: message });
  }
}
