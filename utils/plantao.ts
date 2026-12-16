import { SIM_DOOR_LABELS, type SimDoor } from './simComparison';

// Limite mensal de atendimentos do Plantão Virtual por VIP (pedido do usuário em 2026-12-16).
// O padrão é o mesmo de plantaoLimit() em firestore.rules e de api/_lib/plantao.ts; o admin muda em
// config/plantao. O mês é o de UTC, como na regra (request.time) e no servidor.
export const DEFAULT_PLANTAO_LIMIT = 10;
export const MAX_PLANTAO_LIMIT = 100;

export const monthKey = (date: Date): string => date.toISOString().slice(0, 7);

export const parsePlantaoLimit = (data: { monthlyLimit?: unknown } | null | undefined): number => {
  const raw = data?.monthlyLimit;
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 ? raw : DEFAULT_PLANTAO_LIMIT;
};

// Campo do admin: número inteiro de 1 a 100, ou null se inválido.
export const parseLimitInput = (text: string): number | null => {
  const n = Number(text.trim());
  return Number.isInteger(n) && n >= 1 && n <= MAX_PLANTAO_LIMIT ? n : null;
};

export const remainingAttendances = (used: number, limit: number): number => Math.max(0, limit - used);

export const isSimDoor = (value: string | undefined): value is SimDoor => value !== undefined && value in SIM_DOOR_LABELS;
