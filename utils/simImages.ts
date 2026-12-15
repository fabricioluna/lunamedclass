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
};

// Sem a IA marcar emoção, a expressão segue o andamento: tenso logo depois de uma intervenção do
// preceptor (momento de risco), aliviado quando o atendimento termina, neutro no resto.
export const simMood = (lastTurnIntervened: boolean, finished: boolean): SimMood => {
  if (finished) return 'aliviado';
  if (lastTurnIntervened) return 'tenso';
  return 'neutro';
};

// O resultado de exame entra na conversa como "Rótulo: resultado"; aqui achamos a imagem pelo rótulo.
export const examImageForEvent = (
  event: string,
  exams: readonly { id: string; label: string }[] | undefined,
  images: SimCaseImages | undefined,
): string | undefined => {
  if (!exams || !images) return undefined;
  const exam = exams.find((e) => event.startsWith(`${e.label}:`));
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
