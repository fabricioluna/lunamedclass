// Monitor multiparamétrico do Plantão Virtual (pedido do usuário em 2026-12-16): na Emergência o
// aluno pede "Monitorização" e vê um monitor parecido com o real. Os números vêm do servidor, do
// estado clínico atual do caso (api/_lib/simMonitor.ts), que o preceptor reavalia a cada fala.
// Sem imports: o servidor também usa este arquivo.

export type MonitorRhythm = 'sinusal' | 'sinusal-supra-st';

export interface MonitorVitals {
  fc: number;
  pas: number;
  pad: number;
  fr: number;
  spo2: number;
  temp: number;
  rhythm: MonitorRhythm;
}

export interface MonitorReading {
  state: string;
  vitals: MonitorVitals;
}

export const MONITOR_EXAM_ID = 'monitorizacao';

export const pam = (v: Pick<MonitorVitals, 'pas' | 'pad'>): number => Math.round((v.pas + 2 * v.pad) / 3);

const tempText = (t: number) => t.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Texto que vai para a conversa (e para a IA) quando o aluno monitoriza ou quando os números mudam.
export const formatVitals = (v: MonitorVitals): string =>
  `FC ${v.fc} bpm, PA ${v.pas}x${v.pad} mmHg (PAM ${pam(v)}), FR ${v.fr} irpm, SpO2 ${v.spo2}%, temperatura ${tempText(v.temp)} °C${
    v.rhythm === 'sinusal-supra-st' ? ', ritmo sinusal com supradesnivelamento de ST na derivação monitorada (DII)' : ', ritmo sinusal'
  }.`;

export const MONITOR_EVENT_PREFIX = 'Monitor';
export const monitorEvent = (v: MonitorVitals, changed: boolean): string =>
  `${MONITOR_EVENT_PREFIX}: ${changed ? 'os números mudaram. ' : ''}${formatVitals(v)}`;

export type VitalAlarm = 'fc' | 'pa' | 'spo2' | 'fr' | 'temp';

// Alarmes como num monitor de pronto-socorro (limites padrão de adulto).
export const vitalAlarms = (v: MonitorVitals): Set<VitalAlarm> => {
  const alarms = new Set<VitalAlarm>();
  if (v.fc < 50 || v.fc > 120) alarms.add('fc');
  if (v.pas < 90 || v.pas > 180 || pam(v) < 65) alarms.add('pa');
  if (v.spo2 < 92) alarms.add('spo2');
  if (v.fr < 10 || v.fr > 25) alarms.add('fr');
  if (v.temp < 35.5 || v.temp >= 37.8) alarms.add('temp');
  return alarms;
};

export const isValidVitals = (raw: unknown): raw is MonitorVitals => {
  if (typeof raw !== 'object' || raw === null) return false;
  const v = raw as Record<string, unknown>;
  return ['fc', 'pas', 'pad', 'fr', 'spo2', 'temp'].every((k) => typeof v[k] === 'number' && Number.isFinite(v[k]))
    && (v.rhythm === 'sinusal' || v.rhythm === 'sinusal-supra-st');
};

// Um batimento do traçado de DII, em mV, para t de 0 a 1 dentro do ciclo (P, QRS, T). Desenho
// didático, não diagnóstico: o ECG de 12 derivações continua sendo o exame que conta.
export const ecgSample = (t: number, rhythm: MonitorRhythm): number => {
  const g = (center: number, width: number, height: number) => height * Math.exp(-(((t - center) / width) ** 2));
  const st = rhythm === 'sinusal-supra-st' ? 0.25 : 0;
  const stSegment = t > 0.34 && t < 0.5 ? st * Math.min(1, (t - 0.34) / 0.03) : 0;
  return g(0.12, 0.025, 0.15) // P
    + g(0.25, 0.008, -0.12) // Q
    + g(0.27, 0.01, 1.2) // R
    + g(0.295, 0.01, -0.3) // S
    + stSegment
    + g(0.48, 0.045, 0.3 + st * 0.6); // T
};

// Onda de pletismografia (oxímetro), t de 0 a 1 no ciclo.
export const plethSample = (t: number): number => {
  const g = (center: number, width: number, height: number) => height * Math.exp(-(((t - center) / width) ** 2));
  return g(0.3, 0.08, 1) + g(0.55, 0.06, 0.35);
};
