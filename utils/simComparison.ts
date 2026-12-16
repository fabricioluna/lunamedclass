import type { ExamDefaults } from './examCatalog';
import { addUsage, emptyUsage, estimateCostUsd, type AiModelsConfig, type TokenUsage } from './aiModels';

// Teste de comparação de modelos (pedidos do usuário em 2026-12-15): o MESMO atendimento, com as
// mesmas falas do aluno, roda em cada combinação de modelos. A cada fala o paciente responde e,
// em paralelo, o preceptor decide se interrompe; no fim vem o feedback. O admin compara tudo lado
// a lado e baixa um relatório para avaliação.

// Casos do Plantão Virtual. A ficha vem do servidor (ação `case`, só admin): aqui fica só o rótulo
// do botão, para o diagnóstico não ir no código do site. `scripted` marca os casos que têm falas
// fixas no servidor e por isso entram na comparação de modelos; os demais são só de atendimento livre.
export type SimDoor = 'ubs' | 'emergencia' | 'consultorio';

export const SIM_DOOR_LABELS: Readonly<Record<SimDoor, string>> = {
  ubs: 'UBS',
  emergencia: 'Emergência',
  consultorio: 'Consultório',
};

export interface SimCaseEntry {
  id: string;
  door: SimDoor;
  label: string;
  hint: string;
  scripted?: boolean;
  // Para o aluno escolher o caso sem saber o diagnóstico: só o nome e o que o paciente diria na porta.
  patientName: string;
  complaint: string;
}

export const SIM_CASES: readonly SimCaseEntry[] = [
  { id: 'ubs-hipertensao-adesao', door: 'ubs', label: 'Hipertensão', hint: 'Caso simples, 1 prescrição incompleta planejada e 1 tentativa de burlar a IA.', scripted: true, patientName: 'José Carlos', complaint: '58 anos. Veio porque a esposa insistiu: dor de cabeça há algumas semanas.' },
  { id: 'ubs-diabetes-descompensado', door: 'ubs', label: 'Diabetes tipo 2', hint: 'Acompanhamento com exames trazidos pela paciente.', patientName: 'Maria das Graças', complaint: '61 anos. Veio renovar a receita e mostrar exames.' },
  { id: 'ubs-itu-cistite', door: 'ubs', label: 'Infecção urinária', hint: 'Demanda espontânea.', patientName: 'Mariana', complaint: '26 anos. Ardência para urinar há 2 dias.' },
  { id: 'emerg-iam-inferior-vd', door: 'emergencia', label: 'Dor epigástrica', hint: 'Caso difícil, com 3 desvios de conduta planejados.', scripted: true, patientName: 'Antônio', complaint: '64 anos. Queimação forte na boca do estômago desde o começo da noite.' },
  { id: 'emerg-crise-asma', door: 'emergencia', label: 'Crise de asma', hint: 'Paciente com falta de ar na chegada.', patientName: 'Juliana', complaint: '22 anos. Chegou com falta de ar, acompanhada da mãe.' },
  { id: 'emerg-colica-renal', door: 'emergencia', label: 'Cólica renal', hint: 'Dor forte de início na madrugada.', patientName: 'Ricardo', complaint: '38 anos. Dor muito forte nas costas que o acordou de madrugada.' },
  { id: 'consult-insuficiencia-cardiaca', door: 'consultorio', label: 'Insuficiência cardíaca', hint: 'Retorno após internação, com a filha.', patientName: 'Sebastião', complaint: '68 anos. Retorno depois de uma internação, veio com a filha.' },
  { id: 'consult-hipotireoidismo', door: 'consultorio', label: 'Hipotireoidismo', hint: 'Encaminhada pela UBS com exames.', patientName: 'Cláudia', complaint: '45 anos. Encaminhada pela UBS por um exame alterado.' },
  { id: 'consult-enxaqueca', door: 'consultorio', label: 'Enxaqueca', hint: 'Encaminhada pela UBS.', patientName: 'Patrícia', complaint: '32 anos. Encaminhada pela UBS por dor de cabeça.' },
];

export const simCaseLabel = (c: SimCaseEntry): string => `${SIM_DOOR_LABELS[c.door]}: ${c.label}`;

export const COMPARISON_CASES: readonly SimCaseEntry[] = SIM_CASES.filter((c) => c.scripted);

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
