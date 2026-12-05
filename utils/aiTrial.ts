// Área Teste da IA (item 6.26, Fase 1): um caso de cada modo com IA liberado para quem não é VIP,
// limitado a 10 casos iniciados por dia, somando todo mundo (com ou sem login).
//
// Como o limite é garantido sem servidor próprio: cada caso iniciado ocupa uma "vaga" do dia,
// trialSlots/{dia}_{1..10}. A Security Rule só aceita criar vagas com esses 10 ids e nunca
// sobrescreve — então o 11º caso do dia não tem onde entrar. As contas de dia aqui precisam
// bater com trialDay() em firestore.rules.

export const TRIAL_DAILY_LIMIT = 10;
export const TRIAL_SESSION_TTL_MS = 60 * 60 * 1000;

// Dia no horário de Brasília (UTC−3, sem horário de verão desde 2019): a regra usa
// request.time − 3 h. Mês e dia sem zero à esquerda, igual ao string() das rules.
const BRASILIA_OFFSET_MS = 3 * 60 * 60 * 1000;

export const trialDayId = (now: Date): string => {
  const d = new Date(now.getTime() - BRASILIA_OFFSET_MS);
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
};

export const trialSlotIds = (day: string): string[] =>
  Array.from({ length: TRIAL_DAILY_LIMIT }, (_, i) => `${day}_${i + 1}`);

// Vagas ainda livres, na ordem em que o app tenta ocupar.
export const freeTrialSlots = (day: string, usedSlotIds: Iterable<string>): string[] => {
  const used = new Set(usedSlotIds);
  return trialSlotIds(day).filter((id) => !used.has(id));
};

export const isAiMode = (mode: string): mode is 'rpg' | 'ai' => mode === 'rpg' || mode === 'ai';
