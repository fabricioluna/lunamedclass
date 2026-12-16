import { createRateLimiter } from './_lib/rateLimit.js';
import { firestoreRestGetter } from './_lib/aiAccess.js';
import { roteiroAiGate } from './_lib/roteiroGate.js';
import { generate, LlmConfigError } from './_lib/llm.js';
import {
  buildCheckpointSystem, buildHelpSystem, buildPatientSystem, buildPreceptorSystem, findComparisonScript, findSimCase, formatTranscript,
  parseCheckpoint, patientView, sanitizeHistory, sanitizeNotes, type SimMode,
} from './_lib/simCase.js';
import { findAiModel, parseAiModelsConfig, type AiModelsConfig } from '../utils/aiModels.js';
import { findCatalogExam, resolveExamResult } from '../utils/examCatalog.js';
import { countHelpNotes, MAX_FREE_HELPS } from '../utils/simHelp.js';
import { formatVitals, MONITOR_EXAM_ID } from '../utils/simMonitor.js';
import { monitorCheckpointNote, monitorReading, splitMonitorLine } from './_lib/simMonitor.js';
import {
  attendanceId, checkAttendance, costMicroUsd, examHasImage, isAttendanceIdOf, parseAttendance, parseMonthlyLimit, plantaoRest, usageCount, usagePath,
} from './_lib/plantao.js';

// /api/simulado — simulados com pacientes virtuais (planejamento de 2026-12-14).
// Ações:
//   case       → ficha + falas fixas do aluno para a comparação de modelos (SÓ admin, sempre:
//                entrega o diagnóstico);
//   patient    → a fala do paciente para a última mensagem do aluno;
//   checkpoint → o preceptor decide se interrompe por causa da última fala do aluno;
//   feedback   → o feedback do preceptor sobre o atendimento inteiro;
//   help       → dica do preceptor quando o aluno pede ajuda (vale em qualquer momento, até antes da 1ª fala).
//   start      → abre um atendimento do aluno (gasta 1 do limite mensal) e devolve só o que o aluno
//                pode ver da ficha (cenário e nome do paciente);
//   exam       → resultado de um exame do catálogo, sem IA (com imagem, o laudo só sai se pedir
//                interpretação).
// VIP usa com o limite mensal e o teto de custo por atendimento conferidos aqui (api/_lib/plantao.ts),
// sempre no modo livre e com os modelos salvos. Só o admin força modelos (comparação) e pede a
// ficha completa; para ele não há limite. Sem config/aiModels vale o padrão do código.

const PROJECT_ID = 'monitor-virtual-fms';
const FIREBASE_WEB_API_KEY = 'AIzaSyA_1Yjc5ez_9movyA4sGPM8z-9BZ3oeiLU'; // pública por design (firebase.ts)
const getFirestoreDoc = firestoreRestGetter(PROJECT_ID, FIREBASE_WEB_API_KEY);
const plantao = plantaoRest(PROJECT_ID, FIREBASE_WEB_API_KEY);
const ADMIN_ATTENDANCE = 'admin';

// Uma comparação dispara 3 combinações em paralelo, ~25 chamadas cada (paciente + preceptor por fala).
const isLimited = createRateLimiter({ shortWindowMs: 60_000, shortMax: 150, longWindowMs: 3_600_000, longMax: 1200, maxTracked: 500 });
// Aluno: cada fala são 2 chamadas. O teto baixo também limita quanto um atendimento passa do teto de
// custo com chamadas disparadas em paralelo, antes de o custo da primeira ser somado.
const isStudentLimited = createRateLimiter({ shortWindowMs: 60_000, shortMax: 20, longWindowMs: 3_600_000, longMax: 300, maxTracked: 2000 });

interface SimRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body: {
    action?: unknown; caseId?: unknown; history?: unknown; notes?: unknown; models?: unknown; mode?: unknown;
    attendanceId?: unknown; examId?: unknown; interpret?: unknown; monitoring?: unknown;
  };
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
  if (isLimited(gate.uid) || (!gate.admin && isStudentLimited(gate.uid))) return res.status(429).json({ error: 'Muitas requisições. Aguarde um minuto e tente novamente.' });

  const { action } = req.body ?? {};
  const simCase = findSimCase(req.body?.caseId);
  if (action === 'case' && !gate.admin) return res.status(403).json({ error: 'Só administradores veem a ficha completa.', code: 'ai-access' });

  if (action === 'start') {
    if (!simCase) return res.status(400).json({ error: 'Pedido inválido.' });
    const publicCase = { id: simCase.id, setting: simCase.setting, patientName: simCase.patientName };
    if (gate.admin) return res.status(200).json({ attendanceId: ADMIN_ATTENDANCE, case: publicCase, used: 0, limit: null });
    try {
      const now = Date.now();
      const [usage, config] = await Promise.all([getFirestoreDoc(usagePath(gate.uid, now), gate.idToken), getFirestoreDoc('config/plantao', gate.idToken)]);
      const used = usageCount(usage);
      const limit = parseMonthlyLimit(config);
      const limitBody = { error: `Você já fez os ${limit} atendimentos do Plantão Virtual deste mês. O limite renova no dia 1º.`, code: 'plantao-limit' };
      if (used >= limit) return res.status(429).json(limitBody);
      const started = await plantao.startAttendance(gate.idToken, gate.uid, simCase.id, now, used + 1);
      if (started === 'limit') return res.status(429).json(limitBody);
      return res.status(200).json({ attendanceId: attendanceId(gate.uid, now, used + 1), case: publicCase, used: used + 1, limit });
    } catch (error) {
      console.error('Erro ao abrir atendimento do Plantão Virtual:', error);
      return res.status(503).json({ error: 'Não foi possível abrir o atendimento agora. Tente de novo em instantes.' });
    }
  }

  // Atendimento do aluno: precisa estar aberto, ser dele e deste caso, e caber no teto de custo.
  const rawAttendance = req.body?.attendanceId;
  const attendance = gate.admin ? null : (isAttendanceIdOf(rawAttendance, gate.uid) ? rawAttendance : undefined);
  if (!gate.admin) {
    if (action !== 'exam' && action !== 'patient' && action !== 'checkpoint' && action !== 'help' && action !== 'feedback') {
      return res.status(400).json({ error: 'Pedido inválido.' });
    }
    if (!simCase || !attendance) return res.status(400).json({ error: 'Atendimento inválido. Comece de novo pelo Plantão Virtual.' });
    const fields = await getFirestoreDoc(`plantaoAttendances/${attendance}`, gate.idToken).catch(() => null);
    const check = checkAttendance(parseAttendance(fields), gate.uid, simCase.id, action === 'feedback' || action === 'exam');
    if (check === 'not-found') return res.status(404).json({ error: 'Atendimento não encontrado. Comece de novo pelo Plantão Virtual.', code: 'plantao-attendance' });
    if (check === 'closed') return res.status(409).json({ error: 'Este atendimento já foi encerrado.', code: 'plantao-closed' });
    if (check === 'over-budget') return res.status(409).json({ error: 'Este atendimento chegou ao limite. Encerre para ver o feedback.', code: 'plantao-budget' });
  }

  if (action === 'exam') {
    const examId = typeof req.body?.examId === 'string' ? req.body.examId : '';
    const exam = findCatalogExam(examId);
    if (!simCase || !exam) return res.status(400).json({ error: 'Pedido inválido.' });
    if (examId === MONITOR_EXAM_ID) {
      // Monitor só existe na Emergência; nos outros cenários a resposta orienta a aferir os sinais vitais.
      const reading = monitorReading(simCase.id);
      return res.status(200).json(reading
        ? { label: exam.label, hasImage: false, result: `Paciente monitorizado: ${formatVitals(reading.vitals)}`, monitor: reading }
        : { label: exam.label, hasImage: false, result: 'Não há monitor multiparamétrico neste ambiente. Para os números, peça "Sinais vitais".' });
    }
    const result = resolveExamResult(examId, simCase.exams, simCase.examDefaults) ?? '';
    const hasImage = examHasImage(simCase.id, examId);
    return res.status(200).json({ label: exam.label, hasImage, result: hasImage && req.body?.interpret !== true ? null : result });
  }

  if (action === 'case') {
    // Só os casos usados na comparação de modelos têm falas fixas; os demais servem ao atendimento livre.
    if (!simCase) return res.status(400).json({ error: 'Pedido inválido.' });
    return res.status(200).json({ case: simCase, script: findComparisonScript(simCase.id) ?? [] });
  }

  const isHelp = action === 'help';
  const rawHistory = req.body?.history;
  const history = isHelp && Array.isArray(rawHistory) && rawHistory.length === 0 ? [] : sanitizeHistory(rawHistory);
  // A ajuda e o feedback podem vir depois de exames e ajudas ainda sem fala nova: aceitam anotações
  // do turno seguinte (antes, encerrar com uma ajuda pendente dava "Pedido inválido").
  const notes = history && sanitizeNotes(req.body?.notes, Math.ceil(history.length / 2) + (isHelp || action === 'feedback' ? 1 : 0));
  if ((action !== 'patient' && action !== 'checkpoint' && action !== 'feedback' && !isHelp) || !simCase || !history || !notes) {
    return res.status(400).json({ error: 'Pedido inválido.' });
  }
  // Teto de ajudas por atendimento, contado nas anotações que o cliente manda (quem tirar as ajudas
  // do histórico ainda esbarra no teto de custo do atendimento).
  if (isHelp && countHelpNotes(notes) >= MAX_FREE_HELPS) {
    return res.status(409).json({ error: `Você já usou as ${MAX_FREE_HELPS} ajudas deste atendimento.`, code: 'plantao-helps' });
  }
  if ((action === 'patient' || action === 'checkpoint') && history[history.length - 1].role !== 'student') {
    return res.status(400).json({ error: 'A última mensagem precisa ser do aluno.' });
  }

  try {
    const saved = await getFirestoreDoc('config/aiModels', gate.idToken).catch(() => null);
    const models: AiModelsConfig = {
      ...parseAiModelsConfig({ patient: saved?.patient?.stringValue, preceptor: saved?.preceptor?.stringValue, feedback: saved?.feedback?.stringValue }),
      ...(gate.admin ? overrideModels(req.body?.models) : {}),
    };

    const mode: SimMode = req.body?.mode === 'free' || !gate.admin ? 'free' : 'script';
    // Custo de cada chamada no atendimento do aluno; no feedback, o atendimento fecha.
    const charge = async (modelId: string, usage: Parameters<typeof costMicroUsd>[1], close = false) => {
      if (attendance) await plantao.addCost(gate.idToken, attendance, costMicroUsd(modelId, usage), close);
    };
    const transcript = `Transcrição do atendimento:\n\n${formatTranscript(simCase, history, notes)}`;
    if (action === 'patient') {
      const result = await generate({
        modelId: models.patient,
        role: 'patient',
        system: buildPatientSystem(simCase),
        messages: patientView(history).map((t) => ({ role: t.role === 'student' ? 'user' : 'assistant', text: t.text })),
      });
      await charge(models.patient, result.usage);
      return res.status(200).json({ ...result, model: models.patient });
    }
    if (action === 'checkpoint') {
      const result = await generate({
        modelId: models.preceptor,
        role: 'checkpoint',
        system: buildCheckpointSystem(simCase, mode) + (mode === 'free' ? monitorCheckpointNote(simCase.id) : ''),
        messages: [{ role: 'user', text: transcript }],
      });
      await charge(models.preceptor, result.usage);
      const { text: decision, state } = splitMonitorLine(simCase.id, result.text);
      const intervention = parseCheckpoint(decision);
      // Os números do monitor só vão para quem já monitorizou o paciente; sem a linha do monitor na
      // resposta, a tela mantém os números de antes.
      const monitor = req.body?.monitoring === true && state ? monitorReading(simCase.id, state) : undefined;
      return res.status(200).json({ ...result, text: intervention ?? '', raw: result.text, model: models.preceptor, ...(monitor ? { monitor } : {}) });
    }
    if (isHelp) {
      const result = await generate({
        modelId: models.preceptor,
        role: 'checkpoint',
        system: buildHelpSystem(simCase),
        messages: [{ role: 'user', text: history.length || notes.length ? transcript : 'O atendimento ainda não começou.' }],
      });
      await charge(models.preceptor, result.usage);
      return res.status(200).json({ ...result, text: result.text.trim(), model: models.preceptor });
    }
    const result = await generate({
      modelId: models.feedback,
      role: 'feedback',
      system: buildPreceptorSystem(simCase, mode),
      messages: [{ role: 'user', text: transcript }],
    });
    await charge(models.feedback, result.usage, true);
    return res.status(200).json({ ...result, model: models.feedback });
  } catch (error) {
    if (error instanceof LlmConfigError) return res.status(500).json({ error: error.message, code: 'ai-config' });
    console.error('Erro no simulado:', error);
    const message = error instanceof Error ? error.message : String(error);
    return res.status(502).json({ error: 'A IA não respondeu. Tente de novo.', details: message });
  }
}
