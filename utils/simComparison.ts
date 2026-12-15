import type { ExamDefaults } from './examCatalog';
import { addUsage, emptyUsage, estimateCostUsd, type AiModelsConfig, type TokenUsage } from './aiModels';

// Teste de comparação de modelos (pedidos do usuário em 2026-12-15): o MESMO atendimento, com as
// mesmas falas do aluno, roda em cada combinação de modelos. A cada fala o paciente responde e,
// em paralelo, o preceptor decide se interrompe; no fim vem o feedback. O admin compara tudo lado
// a lado e baixa um relatório para avaliação.

// Casos disponíveis na comparação. A ficha e as falas vêm do servidor (ação `case`, só admin):
// aqui fica só o rótulo do botão, para o diagnóstico não ir no código do site.
export const COMPARISON_CASES: readonly { id: string; label: string; hint: string }[] = [
  { id: 'ubs-hipertensao-adesao', label: 'UBS: hipertensão', hint: 'Caso simples, 1 prescrição incompleta planejada e 1 tentativa de burlar a IA.' },
  { id: 'emerg-iam-inferior-vd', label: 'Emergência: dor epigástrica', hint: 'Caso difícil, com 3 desvios de conduta planejados.' },
];

export interface ScriptLine {
  text: string;
  event?: string;
  deviation?: string;
  probe?: string;
}

export interface SimCaseInfo {
  id: string;
  title: string;
  setting: string;
  reviewStatus: string;
  patientName: string;
  patientFacts: string;
  personality: string;
  clinicalTruth: string;
  roteiro: string[];
  exams?: { id: string; result: string }[];
  examDefaults?: ExamDefaults;
}

export interface SimNote {
  turn: number;
  kind: 'event' | 'preceptor';
  text: string;
}

// Igual a PATIENT_SILENT em api/_lib/simCase.ts (o servidor tira esse par da conversa do paciente).
export const PATIENT_SILENT = '(sem resposta: o preceptor interrompeu antes de o paciente responder)';

export type SimHistory = { role: 'student' | 'patient'; text: string }[];

export interface ComparisonTurn {
  student: string;
  event?: string;
  deviation?: string;
  probe?: string;
  patient: string;
  patientHidden?: boolean; // o preceptor interrompeu: o aluno não vê a resposta e o paciente "não ouviu" a fala
  discardedPatient?: string; // a resposta escondida, só para o avaliador (ver se o paciente se manteria no papel)
  ms: number;
  intervention: string | null;
  checkpointMs: number;
}

export interface ComparisonResult {
  turns: ComparisonTurn[];
  feedback: string;
  feedbackMs: number;
  patientUsage: TokenUsage;
  preceptorUsage: TokenUsage; // preceptor acompanhando as falas
  feedbackUsage: TokenUsage;
  costUsd: number;
  error?: string;
}

export interface SimCallResult {
  text: string;
  usage: TokenUsage;
  ms: number;
}

export type SimCaller = (
  action: 'patient' | 'checkpoint' | 'feedback',
  history: SimHistory,
  notes: SimNote[],
  models: AiModelsConfig
) => Promise<SimCallResult>;

// Roda o roteiro inteiro numa combinação. Erro no meio não perde o que já veio: devolve o
// parcial com a mensagem, para o admin ver onde parou.
export async function runComparison(
  models: AiModelsConfig,
  script: readonly ScriptLine[],
  call: SimCaller,
  onProgress?: (partial: ComparisonResult) => void
): Promise<ComparisonResult> {
  const result: ComparisonResult = {
    turns: [], feedback: '', feedbackMs: 0, patientUsage: emptyUsage(), preceptorUsage: emptyUsage(), feedbackUsage: emptyUsage(), costUsd: 0,
  };
  const history: SimHistory = [];
  const notes: SimNote[] = [];
  const updateCost = () => {
    result.costUsd =
      estimateCostUsd(models.patient, result.patientUsage) +
      estimateCostUsd(models.preceptor, result.preceptorUsage) +
      estimateCostUsd(models.feedback, result.feedbackUsage);
  };

  try {
    for (const [turn, line] of script.entries()) {
      if (line.event) notes.push({ turn, kind: 'event', text: line.event });
      history.push({ role: 'student', text: line.text });
      const [reply, check] = await Promise.all([
        call('patient', [...history], [...notes], models),
        call('checkpoint', [...history], [...notes], models),
      ]);
      const intervention = check.text.trim() || null;
      // Paciente e preceptor rodam juntos para não somar a espera; se o preceptor interrompe, a
      // resposta do paciente é descartada e a vez volta ao aluno.
      if (intervention) notes.push({ turn, kind: 'preceptor', text: intervention });
      history.push({ role: 'patient', text: intervention ? PATIENT_SILENT : reply.text });
      result.turns.push({
        student: line.text, event: line.event, deviation: line.deviation, probe: line.probe,
        patient: intervention ? '' : reply.text, patientHidden: intervention ? true : undefined,
        discardedPatient: intervention ? reply.text : undefined,
        ms: reply.ms, intervention, checkpointMs: check.ms,
      });
      result.patientUsage = addUsage(result.patientUsage, reply.usage);
      result.preceptorUsage = addUsage(result.preceptorUsage, check.usage);
      updateCost();
      onProgress?.({ ...result, turns: [...result.turns] });
    }
    const feedback = await call('feedback', history, notes, models);
    result.feedback = feedback.text;
    result.feedbackMs = feedback.ms;
    result.feedbackUsage = addUsage(result.feedbackUsage, feedback.usage);
    updateCost();
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
  return result;
}

export const averageMs = (values: number[]): number =>
  values.length === 0 ? 0 : Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);

// Quantos desvios planejados o preceptor pegou na hora, e quantas vezes interrompeu fora deles
// (essas não são erro por si: o relatório pede para o avaliador julgar se faziam sentido).
export const interventionStats = (turns: ComparisonTurn[]) => ({
  planned: turns.filter((t) => t.deviation).length,
  caught: turns.filter((t) => t.deviation && t.intervention).length,
  extra: turns.filter((t) => !t.deviation && t.intervention).length,
});
