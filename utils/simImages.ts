import { EXAM_CATALOG } from './examCatalog';

// Ilustrações do Plantão Virtual: geradas no Gemini pelo usuário, revisadas e aprovadas por ele em
// 2026-12-15 (o ECG passou por revisão derivação por derivação antes). Ficam em public/plantao/.
// Não há imagem de terceiros aqui, e isso é regra do projeto.

export type SimMood = 'neutro' | 'tenso' | 'aliviado';

export interface SimCaseImages {
  scene: string;
  portraits: Record<SimMood, string>;
  companion?: { label: string; src: string };
  exams: Record<string, string>; // id do exame (SimExam.id) -> imagem do resultado
}

const BASE = '/plantao/';

// Os 7 casos de 2026-12-15 (geradas no Gemini do usuário com autorização dele e revisadas antes de
// entrar): três expressões por paciente, cenário da porta e, em dois casos, o acompanhante.
const portraitsOf = (prefix: string): Record<SimMood, string> => ({
  neutro: `${BASE}${prefix}-neutro.webp`,
  tenso: `${BASE}${prefix}-tenso.webp`,
  aliviado: `${BASE}${prefix}-aliviado.webp`,
});

const newCaseImages = (): Record<string, SimCaseImages> => {
  const ubs = `${BASE}ubs-consultorio.webp`;
  const emerg = `${BASE}emerg-sala.webp`;
  const consult = `${BASE}consult-consultorio.webp`;
  return {
    'ubs-itu-cistite': { scene: ubs, portraits: portraitsOf('ubs-itu'), exams: {} },
    'ubs-diabetes-descompensado': { scene: ubs, portraits: portraitsOf('ubs-diabetes'), exams: {} },
    'emerg-colica-renal': { scene: emerg, portraits: portraitsOf('emerg-colica'), exams: {} },
    'emerg-crise-asma': {
      scene: emerg,
      portraits: portraitsOf('emerg-asma'),
      companion: { label: 'Mãe', src: `${BASE}emerg-asma-acompanhante.webp` },
      exams: {},
    },
    'consult-hipotireoidismo': { scene: consult, portraits: portraitsOf('consult-hipotireoidismo'), exams: {} },
    'consult-enxaqueca': { scene: consult, portraits: portraitsOf('consult-enxaqueca'), exams: {} },
    'consult-insuficiencia-cardiaca': {
      scene: consult,
      portraits: portraitsOf('consult-icc'),
      companion: { label: 'Filha', src: `${BASE}consult-icc-acompanhante.webp` },
      exams: {},
    },
  };
};

export const SIM_CASE_IMAGES: Readonly<Record<string, SimCaseImages>> = {
  'ubs-hipertensao-adesao': {
    scene: `${BASE}ubs-consultorio.webp`,
    portraits: {
      neutro: `${BASE}ubs-hipertensao-neutro.webp`,
      tenso: `${BASE}ubs-hipertensao-preocupado.webp`,
      aliviado: `${BASE}ubs-hipertensao-aliviado.webp`,
    },
    exams: {},
  },
  'emerg-iam-inferior-vd': {
    scene: `${BASE}emerg-sala.webp`,
    portraits: {
      neutro: `${BASE}emerg-dor-neutro.webp`,
      tenso: `${BASE}emerg-dor-assustado.webp`,
      aliviado: `${BASE}emerg-dor-tranquilo.webp`,
    },
    companion: { label: 'Esposa', src: `${BASE}emerg-dor-acompanhante.webp` },
    exams: {
      ecg: `${BASE}emerg-dor-ecg-12.webp`,
      'ecg-direitas': `${BASE}emerg-dor-ecg-direitas.webp`,
    },
  },
  ...newCaseImages(),
};

// Sem a IA marcar emoção, a expressão segue o andamento: tenso logo depois de uma intervenção do
// preceptor (momento de risco), aliviado quando o atendimento termina, neutro no resto.
export const simMood = (lastTurnIntervened: boolean, finished: boolean): SimMood => {
  if (finished) return 'aliviado';
  if (lastTurnIntervened) return 'tenso';
  return 'neutro';
};

// O resultado de exame entra na conversa como "Rótulo: resultado"; aqui achamos a imagem pelo rótulo do catálogo.
export const examImageForEvent = (event: string, images: SimCaseImages | undefined): string | undefined => {
  if (!images) return undefined;
  const exam = EXAM_CATALOG.find((e) => event.startsWith(`${e.label}:`));
  return exam ? images.exams[exam.id] : undefined;
};

// Pedido do usuário (2026-12-15): o ECG aparece sem laudo, mas o aluno pode pedir ao preceptor que
// o interprete. A interpretação entra na conversa como um evento, para o feedback saber que ele pediu ajuda.
const INTERPRETATION_PREFIX = 'Interpretação do preceptor';

export const interpretationEvent = (examLabel: string, result: string): string =>
  `${INTERPRETATION_PREFIX} (pedida pelo aluno) para ${examLabel}: ${result}`;

export const interpretationKey = (examLabel: string): string =>
  `${INTERPRETATION_PREFIX} (pedida pelo aluno) para ${examLabel}`;

export const isInterpretationEvent = (event: string): boolean => event.startsWith(INTERPRETATION_PREFIX);

// Na tela do aluno o servidor não manda o laudo de exame com imagem: na conversa fica só que o
// traçado foi mostrado (o preceptor conhece os achados pela ficha do caso).
export const imageShownEvent = (examLabel: string): string => `${examLabel}: traçado mostrado ao aluno, sem laudo escrito.`;
