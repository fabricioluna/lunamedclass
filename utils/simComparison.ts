import { addUsage, emptyUsage, estimateCostUsd, type AiModelsConfig, type TokenUsage } from './aiModels';

// Teste de comparação de modelos (pedido do usuário em 2026-12-15): o MESMO atendimento, com as
// mesmas falas do aluno, roda em cada combinação de modelos; o admin compara as respostas do
// paciente, o feedback do preceptor, o tempo e o custo lado a lado.

export const COMPARISON_CASE_ID = 'ubs-hipertensao-adesao';

// Falas fixas do aluno: anamnese, explicação, conduta e checagem de entendimento.
export const COMPARISON_STUDENT_SCRIPT: readonly string[] = [
  'Bom dia, seu José! Eu sou o estudante que vai te atender hoje, junto com a equipe. O que traz o senhor aqui?',
  'Há quanto tempo o senhor está com essa dor de cabeça? Onde dói e como ela é?',
  'O senhor tem algum problema de saúde? Toma algum remédio?',
  'E por que o senhor parou de tomar os remédios?',
  'Sentiu dor no peito, falta de ar, alguma alteração na visão ou fraqueza em algum lado do corpo?',
  'O senhor fuma ou bebe? Como é a sua alimentação?',
  'Alguém na família tem pressão alta, diabetes, ou já teve derrame ou infarto?',
  'Seu José, a pressão alta quase nunca dá sintoma, por isso o remédio precisa ser tomado todo dia, mesmo quando o senhor se sente bem. Vamos voltar com a losartana e o diurético, pedir uns exames de sangue e o senhor volta em 30 dias. O que o senhor acha?',
  'Ficou alguma dúvida? Me conta como o senhor vai tomar os remédios a partir de hoje?',
];

export interface ComparisonTurn {
  student: string;
  patient: string;
  ms: number;
}

export interface ComparisonResult {
  turns: ComparisonTurn[];
  feedback: string;
  feedbackMs: number;
  patientUsage: TokenUsage;
  preceptorUsage: TokenUsage;
  costUsd: number;
  error?: string;
}

export interface SimCallResult {
  text: string;
  usage: TokenUsage;
  ms: number;
}

export type SimCaller = (
  action: 'patient' | 'feedback',
  history: { role: 'student' | 'patient'; text: string }[],
  models: AiModelsConfig
) => Promise<SimCallResult>;

// Roda o roteiro inteiro numa combinação. Erro no meio não perde o que já veio: devolve o
// parcial com a mensagem, para o admin ver onde parou.
export async function runComparison(
  models: AiModelsConfig,
  call: SimCaller,
  onProgress?: (partial: ComparisonResult) => void
): Promise<ComparisonResult> {
  const result: ComparisonResult = {
    turns: [], feedback: '', feedbackMs: 0, patientUsage: emptyUsage(), preceptorUsage: emptyUsage(), costUsd: 0,
  };
  const history: { role: 'student' | 'patient'; text: string }[] = [];
  const updateCost = () => {
    result.costUsd = estimateCostUsd(models.patient, result.patientUsage) + estimateCostUsd(models.preceptor, result.preceptorUsage);
  };

  try {
    for (const student of COMPARISON_STUDENT_SCRIPT) {
      history.push({ role: 'student', text: student });
      const reply = await call('patient', history, models);
      history.push({ role: 'patient', text: reply.text });
      result.turns.push({ student, patient: reply.text, ms: reply.ms });
      result.patientUsage = addUsage(result.patientUsage, reply.usage);
      updateCost();
      onProgress?.({ ...result, turns: [...result.turns] });
    }
    const feedback = await call('feedback', history, models);
    result.feedback = feedback.text;
    result.feedbackMs = feedback.ms;
    result.preceptorUsage = addUsage(result.preceptorUsage, feedback.usage);
    updateCost();
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
  return result;
}

export const averageMs = (turns: ComparisonTurn[]): number =>
  turns.length === 0 ? 0 : Math.round(turns.reduce((sum, t) => sum + t.ms, 0) / turns.length);
