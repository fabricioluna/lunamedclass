import { addUsage, emptyUsage, estimateCostUsd, USD_TO_BRL, type AiModelsConfig, type TokenUsage } from './aiModels';
import { PATIENT_SILENT, type ComparisonResult, type ComparisonTurn, type SimHistory, type SimNote } from './simComparison';

// Atendimento livre do admin (pedido do usuário em 2026-12-15): ele digita como aluno, pede exames
// por botão e vê paciente e preceptor como o aluno veria. Mesmas regras da comparação: paciente e
// preceptor rodam juntos, e quando o preceptor interrompe a resposta do paciente é descartada.

// Igual ao teto do servidor (30 falas do aluno por atendimento).
export const MAX_FREE_TURNS = 30;

export interface FreeSession {
  history: SimHistory;
  notes: SimNote[];
  turns: ComparisonTurn[];
  pendingEvents: string[]; // exames pedidos que entram como [Sistema] antes da próxima fala
  patientUsage: TokenUsage;
  preceptorUsage: TokenUsage;
  feedbackUsage: TokenUsage;
  feedback: string;
  feedbackMs: number;
}

export const newFreeSession = (): FreeSession => ({
  history: [], notes: [], turns: [], pendingEvents: [],
  patientUsage: emptyUsage(), preceptorUsage: emptyUsage(), feedbackUsage: emptyUsage(), feedback: '', feedbackMs: 0,
});

export const freeTurnCount = (s: FreeSession): number => s.turns.length;

// Histórico e anotações que vão para o servidor quando o aluno manda uma fala nova.
export const pendingRequest = (s: FreeSession, studentText: string): { history: SimHistory; notes: SimNote[] } => {
  const turn = s.turns.length;
  return {
    history: [...s.history, { role: 'student', text: studentText }],
    notes: [...s.notes, ...s.pendingEvents.map((text) => ({ turn, kind: 'event' as const, text }))],
  };
};

export interface TurnReply {
  text: string;
  usage: TokenUsage;
  ms: number;
}

export const applyFreeTurn = (s: FreeSession, studentText: string, patient: TurnReply, checkpoint: TurnReply): FreeSession => {
  const { history, notes } = pendingRequest(s, studentText);
  const turn = s.turns.length;
  const intervention = checkpoint.text.trim() || null;
  return {
    ...s,
    history: [...history, { role: 'patient', text: intervention ? PATIENT_SILENT : patient.text }],
    notes: intervention ? [...notes, { turn, kind: 'preceptor', text: intervention }] : notes,
    turns: [
      ...s.turns,
      {
        student: studentText,
        event: s.pendingEvents.length ? s.pendingEvents.join(' | ') : undefined,
        patient: intervention ? '' : patient.text,
        patientHidden: intervention ? true : undefined,
        discardedPatient: intervention ? patient.text : undefined,
        ms: patient.ms,
        intervention,
        checkpointMs: checkpoint.ms,
      },
    ],
    pendingEvents: [],
    patientUsage: addUsage(s.patientUsage, patient.usage),
    preceptorUsage: addUsage(s.preceptorUsage, checkpoint.usage),
  };
};

// "Pedir ajuda ao preceptor" (pedido do usuário em 2026-12-15): a dica vira um evento da conversa, para o
// feedback saber que o aluno pediu ajuda. Teto por atendimento para segurar o custo.
export const MAX_FREE_HELPS = 5;
const HELP_PREFIX = 'Ajuda do preceptor (pedida pelo aluno)';

export const isHelpEvent = (event: string): boolean => event.startsWith(HELP_PREFIX);

export const helpCount = (s: FreeSession): number =>
  [...s.turns.flatMap((t) => (t.event ? t.event.split(' | ') : [])), ...s.pendingEvents].filter(isHelpEvent).length;

// Histórico e anotações para o pedido de ajuda: sem fala nova; exames e ajudas pendentes entram no turno seguinte.
export const helpRequest = (s: FreeSession): { history: SimHistory; notes: SimNote[] } => ({
  history: s.history,
  notes: [...s.notes, ...s.pendingEvents.map((text) => ({ turn: s.turns.length, kind: 'event' as const, text }))],
});

export const applyFreeHelp = (s: FreeSession, help: TurnReply): FreeSession => ({
  ...s,
  pendingEvents: [...s.pendingEvents, `${HELP_PREFIX}: ${help.text.trim()}`],
  preceptorUsage: addUsage(s.preceptorUsage, help.usage),
});

export const applyFreeFeedback = (s: FreeSession, feedback: TurnReply): FreeSession => ({
  ...s, feedback: feedback.text, feedbackMs: feedback.ms, feedbackUsage: addUsage(s.feedbackUsage, feedback.usage),
});

export const freeCostUsd = (s: FreeSession, models: AiModelsConfig): number =>
  estimateCostUsd(models.patient, s.patientUsage) +
  estimateCostUsd(models.preceptor, s.preceptorUsage) +
  estimateCostUsd(models.feedback, s.feedbackUsage);

// No mesmo formato da comparação, para reaproveitar o relatório.
export const freeSessionResult = (s: FreeSession, models: AiModelsConfig): ComparisonResult => ({
  turns: s.turns, feedback: s.feedback, feedbackMs: s.feedbackMs,
  patientUsage: s.patientUsage, preceptorUsage: s.preceptorUsage, feedbackUsage: s.feedbackUsage,
  costUsd: freeCostUsd(s, models),
});

// Teto de custo por atendimento (pedido do usuário em 2026-12-16): R$ 1,00 com o feedback incluído.
// As falas param quando o gasto chega ao teto menos a reserva do feedback final (Opus), e o
// atendimento se encerra sozinho com o feedback. Hoje é só no navegador (tela do admin); na tela do
// aluno o servidor terá de somar o gasto por atendimento, senão o teto pode ser burlado.
export const FREE_BUDGET_BRL = 1;
export const FEEDBACK_RESERVE_BRL = 0.35; // feedback do Opus medido em ~R$ 0,25 num atendimento de 11 falas
const WARN_BRL = 0.5;

export type BudgetState = 'ok' | 'perto' | 'esgotado';

export const budgetState = (costUsd: number): BudgetState => {
  const brl = costUsd * USD_TO_BRL;
  if (brl >= FREE_BUDGET_BRL - FEEDBACK_RESERVE_BRL) return 'esgotado';
  if (brl >= WARN_BRL) return 'perto';
  return 'ok';
};

export const BUDGET_END_NOTE =
  'Atendimento encerrado pelo sistema ao atingir o limite do plantão. Avalie o que o aluno fez até aqui, sem cobrar como erro o que não deu tempo de fazer.';

// Antes do feedback, exames pedidos e ainda sem fala entram nas anotações, e, se foi o teto que
// encerrou, o aviso para o preceptor não punir o que ficou por fazer.
export const closeForFeedback = (s: FreeSession, byBudget: boolean): FreeSession => {
  const events = [...s.pendingEvents, ...(byBudget ? [BUDGET_END_NOTE] : [])];
  return {
    ...s,
    pendingEvents: [],
    notes: [...s.notes, ...events.map((text) => ({ turn: s.turns.length, kind: 'event' as const, text }))],
  };
};
