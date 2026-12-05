// Acesso VIP (item 6.26, Fase 1). O documento vip/{uid} só é gravável pelo admin (firestore.rules),
// então o aluno não consegue se promover — diferente do campo decorativo users/{uid}.role (D5).
// A validade vence sozinha: pagamento futuro só precisa gravar uma data nova.

export interface VipStatus {
  validUntil: Date | null;
}

export const isVipActive = (status: VipStatus | null | undefined, now: Date): boolean =>
  !!status?.validUntil && status.validUntil.getTime() > now.getTime();

export type VipPreset = '30d' | '6m';

// Prazos prontos do Admin. Fim do dia (23:59:59 local) para "30 dias" não acabar no meio da aula.
export const vipUntilFromPreset = (preset: VipPreset, now: Date): Date => {
  const end = new Date(now);
  if (preset === '30d') end.setDate(end.getDate() + 30);
  else end.setMonth(end.getMonth() + 6);
  end.setHours(23, 59, 59, 0);
  return end;
};

// Data escolhida no <input type="date"> ("2027-03-15"): vale até o fim daquele dia, horário local.
export const vipUntilFromDateInput = (value: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59);
  return Number.isNaN(date.getTime()) ? null : date;
};
