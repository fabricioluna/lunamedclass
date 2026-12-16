// Catálogo único de exames do Plantão Virtual (decisão do usuário em 2026-12-15): a mesma lista em
// todos os casos, para a lista não virar dica de quais exames importam. Cada caso só diz o resultado
// dos exames que têm algo a mostrar (SimExam) e um resultado padrão por categoria para o resto.

export type ExamCategory = 'beira-leito' | 'ecg' | 'laboratorio' | 'imagem';

export interface CatalogExam {
  id: string;
  label: string;
  category: ExamCategory;
}

export const EXAM_CATEGORY_LABELS: Readonly<Record<ExamCategory, string>> = {
  'beira-leito': 'Exame físico e beira do leito',
  ecg: 'Eletrocardiograma',
  laboratorio: 'Laboratório',
  imagem: 'Imagem',
};

export const EXAM_CATALOG: readonly CatalogExam[] = [
  { id: 'sinais-vitais', label: 'Sinais vitais', category: 'beira-leito' },
  { id: 'monitorizacao', label: 'Monitorização (monitor multiparamétrico)', category: 'beira-leito' },
  { id: 'pa-dois-bracos', label: 'Pressão arterial nos dois braços', category: 'beira-leito' },
  { id: 'glicemia-capilar', label: 'Glicemia capilar', category: 'beira-leito' },
  { id: 'antropometria', label: 'Peso, altura e circunferência abdominal', category: 'beira-leito' },
  { id: 'exame-fisico', label: 'Exame físico geral (coração, pulmões, abdome, pulsos, membros)', category: 'beira-leito' },
  { id: 'exame-neurologico', label: 'Exame neurológico', category: 'beira-leito' },
  { id: 'fundo-de-olho', label: 'Fundo de olho', category: 'beira-leito' },
  { id: 'otoscopia-oroscopia', label: 'Otoscopia e oroscopia', category: 'beira-leito' },
  { id: 'pico-de-fluxo', label: 'Pico de fluxo expiratório', category: 'beira-leito' },
  { id: 'fita-urinaria', label: 'Fita reagente de urina', category: 'beira-leito' },
  { id: 'teste-gravidez', label: 'Teste rápido de gravidez', category: 'beira-leito' },
  { id: 'exame-pes', label: 'Exame dos pés (monofilamento e pulsos)', category: 'beira-leito' },
  { id: 'ecg', label: 'ECG de 12 derivações', category: 'ecg' },
  { id: 'ecg-direitas', label: 'ECG com derivações direitas (V3R/V4R)', category: 'ecg' },
  { id: 'ecg-posteriores', label: 'ECG com derivações posteriores (V7 a V9)', category: 'ecg' },
  { id: 'hemograma', label: 'Hemograma', category: 'laboratorio' },
  { id: 'sodio-potassio', label: 'Sódio e potássio', category: 'laboratorio' },
  { id: 'ureia-creatinina', label: 'Ureia e creatinina', category: 'laboratorio' },
  { id: 'glicemia-jejum', label: 'Glicemia de jejum', category: 'laboratorio' },
  { id: 'hba1c', label: 'Hemoglobina glicada', category: 'laboratorio' },
  { id: 'perfil-lipidico', label: 'Perfil lipídico', category: 'laboratorio' },
  { id: 'tsh-t4', label: 'TSH e T4 livre', category: 'laboratorio' },
  { id: 'anti-tpo', label: 'Anticorpo anti-TPO', category: 'laboratorio' },
  { id: 'albuminuria', label: 'Relação albumina/creatinina na urina', category: 'laboratorio' },
  { id: 'urina-tipo-1', label: 'Urina tipo 1 (EAS)', category: 'laboratorio' },
  { id: 'urocultura', label: 'Urocultura', category: 'laboratorio' },
  { id: 'enzimas-hepaticas', label: 'TGO, TGP e bilirrubinas', category: 'laboratorio' },
  { id: 'amilase-lipase', label: 'Amilase e lipase', category: 'laboratorio' },
  { id: 'pcr', label: 'Proteína C reativa', category: 'laboratorio' },
  { id: 'troponina', label: 'Troponina', category: 'laboratorio' },
  { id: 'ck-mb', label: 'CK-MB', category: 'laboratorio' },
  { id: 'd-dimero', label: 'D-dímero', category: 'laboratorio' },
  { id: 'bnp', label: 'BNP', category: 'laboratorio' },
  { id: 'coagulograma', label: 'Coagulograma', category: 'laboratorio' },
  { id: 'gasometria', label: 'Gasometria arterial', category: 'laboratorio' },
  { id: 'lactato', label: 'Lactato', category: 'laboratorio' },
  { id: 'rx-torax', label: 'Raio-X de tórax', category: 'imagem' },
  { id: 'rx-abdome', label: 'Raio-X de abdome', category: 'imagem' },
  { id: 'usg-abdome', label: 'Ultrassom de abdome', category: 'imagem' },
  { id: 'usg-rins', label: 'Ultrassom de rins e vias urinárias', category: 'imagem' },
  { id: 'ecocardiograma', label: 'Ecocardiograma', category: 'imagem' },
  { id: 'tc-cranio', label: 'Tomografia de crânio', category: 'imagem' },
  { id: 'angio-tc-torax', label: 'Angiotomografia de tórax', category: 'imagem' },
  { id: 'tc-abdome', label: 'Tomografia de abdome', category: 'imagem' },
];

export type ExamDefaults = Record<ExamCategory, string>;

export const findCatalogExam = (id: string): CatalogExam | undefined => EXAM_CATALOG.find((e) => e.id === id);

// Resultado de um exame do catálogo no caso: o do caso, quando ele tem; senão o padrão da categoria.
export const resolveExamResult = (
  examId: string,
  caseExams: readonly { id: string; result: string }[],
  defaults: ExamDefaults,
): string | undefined => {
  const exam = findCatalogExam(examId);
  if (!exam) return undefined;
  return caseExams.find((e) => e.id === examId)?.result ?? defaults[exam.category];
};

// Busca sem acento e sem diferenciar maiúsculas: "glicemia", "ecg", "torax" acham o que se espera.
const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const searchCatalog = (query: string): CatalogExam[] => {
  const q = fold(query.trim());
  if (!q) return [...EXAM_CATALOG];
  return EXAM_CATALOG.filter((e) => fold(e.label).includes(q));
};
