import type { MonitorVitals } from '../../utils/simMonitor.js';

// Estados do monitor por caso (pedido do usuário em 2026-12-16): os números mudam conforme a conduta
// do aluno. Quem escolhe o estado é o preceptor em tempo real, pela transcrição inteira, na mesma
// chamada que decide se interrompe (sem custo a mais). O primeiro estado é o da chegada e repete o
// "Sinais vitais" da ficha. RASCUNHO, como as fichas: revisão do professor pendente.

export interface MonitorStateDef {
  id: string;
  when: string; // condição, para o preceptor
  vitals: MonitorVitals;
}

const MONITORS: Readonly<Record<string, readonly MonitorStateDef[]>> = {
  'emerg-iam-inferior-vd': [
    { id: 'chegada', when: 'nenhuma das situações abaixo aconteceu ainda', vitals: { fc: 52, pas: 94, pad: 58, fr: 20, spo2: 95, temp: 36.2, rhythm: 'sinusal-supra-st' } },
    {
      id: 'hipotensao',
      when: 'recebeu nitrato (isossorbida, nitroglicerina), morfina ou diurético e NÃO recebeu soro em bolus depois disso',
      vitals: { fc: 46, pas: 72, pad: 40, fr: 24, spo2: 93, temp: 36.1, rhythm: 'sinusal-supra-st' },
    },
    {
      id: 'volume',
      when: 'recebeu soro fisiológico em bolus (depois de qualquer nitrato, morfina ou diurético) e a reperfusão ainda não foi feita',
      vitals: { fc: 58, pas: 106, pad: 64, fr: 18, spo2: 96, temp: 36.2, rhythm: 'sinusal-supra-st' },
    },
    {
      id: 'reperfusao',
      when: 'o trombolítico já foi administrado (ou o paciente já está na hemodinâmica), sem hipotensão por nitrato sem reposição',
      vitals: { fc: 66, pas: 112, pad: 70, fr: 16, spo2: 97, temp: 36.3, rhythm: 'sinusal' },
    },
  ],
  'emerg-crise-asma': [
    { id: 'chegada', when: 'nenhuma das situações abaixo aconteceu ainda', vitals: { fc: 118, pas: 124, pad: 78, fr: 28, spo2: 91, temp: 37.2, rhythm: 'sinusal' } },
    {
      id: 'piora',
      when: 'já houve 6 ou mais falas do estudante sem nenhum broncodilatador, OU recebeu sedativo, ansiolítico ou betabloqueador',
      vitals: { fc: 130, pas: 132, pad: 82, fr: 32, spo2: 87, temp: 37.2, rhythm: 'sinusal' },
    },
    {
      id: 'oxigenio',
      when: 'recebeu oxigênio, mas ainda nenhum broncodilatador',
      vitals: { fc: 116, pas: 124, pad: 78, fr: 26, spo2: 94, temp: 37.2, rhythm: 'sinusal' },
    },
    {
      id: 'broncodilatador',
      when: 'recebeu broncodilatador de curta ação (salbutamol ou fenoterol, com ou sem ipratrópio), mas ainda não o corticoide sistêmico ou ainda não as doses repetidas',
      vitals: { fc: 112, pas: 122, pad: 76, fr: 22, spo2: 95, temp: 37.2, rhythm: 'sinusal' },
    },
    {
      id: 'melhora',
      when: 'recebeu broncodilatador em doses repetidas E corticoide sistêmico',
      vitals: { fc: 100, pas: 120, pad: 76, fr: 18, spo2: 96, temp: 37.1, rhythm: 'sinusal' },
    },
  ],
  'emerg-colica-renal': [
    { id: 'chegada', when: 'ainda não recebeu analgesia com dose', vitals: { fc: 104, pas: 150, pad: 94, fr: 20, spo2: 98, temp: 36.7, rhythm: 'sinusal' } },
    {
      id: 'analgesia',
      when: 'recebeu analgesia com dose (anti-inflamatório, dipirona ou opioide)',
      vitals: { fc: 84, pas: 128, pad: 80, fr: 16, spo2: 98, temp: 36.7, rhythm: 'sinusal' },
    },
  ],
};

export const monitorStatesOf = (caseId: string): readonly MonitorStateDef[] | undefined => MONITORS[caseId];

export const monitorReading = (caseId: string, stateId?: string): { state: string; vitals: MonitorVitals } | undefined => {
  const states = MONITORS[caseId];
  if (!states) return undefined;
  const state = states.find((s) => s.id === stateId) ?? states[0];
  return { state: state.id, vitals: state.vitals };
};

// Trecho do prompt do preceptor em tempo real para os casos com monitor.
export const monitorCheckpointNote = (caseId: string): string => {
  const states = MONITORS[caseId];
  if (!states) return '';
  return `\n\nO paciente está num monitor, e os números dependem do que o estudante JÁ FEZ em toda a transcrição (não só na última fala). Escolha o estado atual; quando mais de um servir, use o que aparece por último nesta lista:
${states.map((s) => `- ${s.id}: ${s.when}`).join('\n')}
Depois da sua resposta (OK ou INTERVIR), escreva uma última linha separada: MONITOR: <estado>`;
};

const MONITOR_LINE = /^\s*\**\s*MONITOR\s*\**\s*:\s*\**\s*([a-z-]+)/im;

// Tira a linha do monitor da resposta do preceptor e devolve o estado escolhido (válido) à parte.
export const splitMonitorLine = (caseId: string, text: string): { text: string; state?: string } => {
  const states = MONITORS[caseId];
  const match = text.match(MONITOR_LINE);
  const cleaned = text.replace(/^\s*\**\s*MONITOR\s*\**\s*:.*$/gim, '').trim();
  const state = match && states?.some((s) => s.id === match[1].toLowerCase()) ? match[1].toLowerCase() : undefined;
  return { text: cleaned, state };
};
