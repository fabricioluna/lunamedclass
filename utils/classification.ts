import type { AreaConhecimento, Question, SubareaConhecimento } from '../types';

// Classificação única das questões (decisão do usuário, 2026-12-28): cada subárea pertence a uma
// área, e a área da questão sempre vem da subárea escolhida, para as duas nunca se contradizerem.
// As 8 áreas são fixas: 7 seguem a divisão do Enamed e a 8ª é o Ciclo básico. Os ids ficam gravados
// nas questões, então nunca mudam, mesmo que o nome mude.
export const AREAS_CONHECIMENTO: readonly AreaConhecimento[] = [
  { id: 'clinica', label: 'Clínica Médica' },
  { id: 'cirurgia', label: 'Cirurgia Geral' },
  { id: 'go', label: 'Ginecologia e Obstetrícia' },
  { id: 'pediatria', label: 'Pediatria' },
  { id: 'mfc', label: 'Medicina da Família e Comunidade' },
  { id: 'mental', label: 'Saúde Mental' },
  { id: 'coletiva', label: 'Saúde Coletiva' },
  { id: 'basico', label: 'Ciclo básico' },
];

// Lista inicial, usada enquanto config/subareasConhecimento não existir. A primeira edição do admin
// grava a lista inteira lá e, dali em diante, vale a gravada.
const INITIAL_SUBAREAS: Record<string, [slug: string, label: string][]> = {
  clinica: [
    ['semiologia', 'Semiologia e exame físico'], ['exames', 'Exames laboratoriais e de imagem'],
    ['procedimentos', 'Procedimentos e vias de administração'], ['cardiologia', 'Cardiologia'],
    ['pneumologia', 'Pneumologia'], ['endocrinologia', 'Endocrinologia e metabologia'],
    ['gastroenterologia', 'Gastroenterologia'], ['nefrologia', 'Nefrologia'], ['neurologia', 'Neurologia'],
    ['hematologia', 'Hematologia'], ['infectologia', 'Infectologia'], ['reumatologia', 'Reumatologia'],
    ['dermatologia', 'Dermatologia'], ['geriatria', 'Geriatria'],
    ['oncologia', 'Oncologia e cuidados paliativos'], ['emergencia', 'Urgência e emergência'],
  ],
  cirurgia: [
    ['trauma', 'Trauma'], ['abdome', 'Abdome agudo e aparelho digestivo'], ['perioperatorio', 'Pré e pós-operatório'],
    ['tecnica', 'Técnica cirúrgica'], ['anestesiologia', 'Anestesiologia'], ['urologia', 'Urologia'],
    ['ortopedia', 'Ortopedia'], ['vascular', 'Cirurgia vascular'], ['otorrino', 'Otorrinolaringologia'],
    ['oftalmologia', 'Oftalmologia'],
  ],
  go: [
    ['obstetricia', 'Obstetrícia e pré-natal'], ['parto', 'Parto e puerpério'],
    ['alto-risco', 'Complicações da gestação'], ['ginecologia', 'Ginecologia geral'],
    ['endocrina', 'Ciclo menstrual, climatério e infertilidade'], ['planejamento', 'Planejamento reprodutivo'],
    ['ist', 'Infecções ginecológicas e IST'], ['oncologia', 'Oncologia ginecológica e mama'],
  ],
  pediatria: [
    ['neonatologia', 'Neonatologia'], ['puericultura', 'Puericultura e desenvolvimento'],
    ['imunizacoes', 'Imunizações'], ['infectologia', 'Infecções na infância'],
    ['respiratorio', 'Doenças respiratórias na infância'], ['gastro-nutricao', 'Gastroenterologia e nutrição infantil'],
    ['hematologia', 'Hematologia pediátrica'], ['emergencia', 'Emergências pediátricas'],
    ['adolescencia', 'Adolescência'],
  ],
  mfc: [
    ['aps', 'Atenção primária e Saúde da Família'], ['cronicas', 'Doenças crônicas na atenção primária'],
    ['prevencao', 'Prevenção e rastreamento'], ['abordagem-familiar', 'Abordagem familiar e comunitária'],
    ['comunicacao', 'Comunicação, anamnese e registro clínico'],
  ],
  mental: [
    ['psicopatologia', 'Psicopatologia e exame do estado mental'], ['humor-ansiedade', 'Transtornos do humor e de ansiedade'],
    ['psicoses', 'Transtornos psicóticos'], ['substancias', 'Álcool e outras drogas'],
    ['infancia', 'Saúde mental da infância e adolescência'], ['psicofarmacologia', 'Psicofarmacologia'],
    ['psicologia', 'Psicologia médica'], ['atencao-psicossocial', 'Crise e atenção psicossocial'],
  ],
  coletiva: [
    ['sus', 'SUS e políticas de saúde'], ['epidemiologia', 'Epidemiologia'],
    ['mbe', 'Bioestatística e medicina baseada em evidências'], ['vigilancia', 'Vigilância e sistemas de informação'],
    ['biosseguranca', 'Biossegurança e saúde do trabalhador'], ['etica', 'Ética, bioética e medicina legal'],
    ['diversidade', 'Diversidade, equidade e direitos humanos'],
  ],
  basico: [
    ['anatomia', 'Anatomia'], ['histologia', 'Histologia'], ['embriologia', 'Embriologia'], ['fisiologia', 'Fisiologia'],
    ['bioquimica', 'Bioquímica'], ['genetica', 'Biologia celular e genética'], ['imunologia', 'Imunologia'],
    ['microbiologia', 'Microbiologia e parasitologia'], ['patologia', 'Patologia'], ['farmacologia', 'Farmacologia'],
  ],
};

export const DEFAULT_SUBAREAS: readonly SubareaConhecimento[] = AREAS_CONHECIMENTO.flatMap((area) =>
  INITIAL_SUBAREAS[area.id].map(([slug, label]) => ({ id: `${area.id}-${slug}`, areaId: area.id, label }))
);

export const isAreaId = (id: unknown): id is string => AREAS_CONHECIMENTO.some((a) => a.id === id);

const isSubarea = (raw: unknown): raw is SubareaConhecimento => {
  if (typeof raw !== 'object' || raw === null) return false;
  const { id, label, areaId } = raw as Record<string, unknown>;
  return typeof id === 'string' && id !== '' && typeof label === 'string' && label !== '' && isAreaId(areaId);
};

// `items` de config/subareasConhecimento → lista válida. Ausente = lista inicial.
export const parseSubareas = (items: unknown): SubareaConhecimento[] =>
  Array.isArray(items) ? items.filter(isSubarea) : [...DEFAULT_SUBAREAS];

export const groupByArea = (subareas: readonly SubareaConhecimento[]) =>
  AREAS_CONHECIMENTO.map((area) => ({
    area,
    subareas: subareas.filter((s) => s.areaId === area.id),
  }));

const normalize = (label: string) => label.trim().toLocaleLowerCase('pt-BR');

export const hasSubareaLabel = (subareas: readonly SubareaConhecimento[], areaId: string, label: string, exceptId?: string) =>
  subareas.some((s) => s.areaId === areaId && s.id !== exceptId && normalize(s.label) === normalize(label));

// Campos gravados na questão. Sem subárea válida devolve vazio (o Firestore recusa undefined).
export const classificationFields = (
  subareas: readonly SubareaConhecimento[],
  subareaId: string | null | undefined
): Pick<Question, 'areaConhecimentoId' | 'subareaConhecimentoId'> => {
  const subarea = subareas.find((s) => s.id === subareaId);
  return subarea ? { areaConhecimentoId: subarea.areaId, subareaConhecimentoId: subarea.id } : {};
};

export const isClassified = (question: Question, subareas: readonly SubareaConhecimento[]) =>
  subareas.some((s) => s.id === question.subareaConhecimentoId);

export const classificationLabel = (question: Question, subareas: readonly SubareaConhecimento[]): string | null => {
  const subarea = subareas.find((s) => s.id === question.subareaConhecimentoId);
  if (!subarea) return null;
  return `${AREAS_CONHECIMENTO.find((a) => a.id === subarea.areaId)?.label} › ${subarea.label}`;
};

// === Sugestão da IA, conferida pelo admin antes de gravar ===

export const SUGGESTION_BATCH_SIZE = 25;

export interface ClassificationSuggestion {
  subareaId: string | null; // null = a IA não achou subárea que sirva
  sure: boolean;
}

// suggested = o que a IA disse (define o grupo na tela e não muda quando o admin corrige a linha);
// chosen = o que será gravado.
export interface ClassificationDraft {
  suggested: string | null;
  chosen: string | null;
  sure: boolean;
}

export type ClassificationDrafts = Record<string, ClassificationDraft>;

export const toDraft = ({ subareaId, sure }: ClassificationSuggestion): ClassificationDraft => ({
  suggested: subareaId, chosen: subareaId, sure,
});

const isDraft = (raw: unknown): raw is ClassificationDraft => {
  if (typeof raw !== 'object' || raw === null) return false;
  const { suggested, chosen, sure } = raw as Record<string, unknown>;
  const validId = (id: unknown) => id === null || typeof id === 'string';
  return validId(suggested) && validId(chosen) && typeof sure === 'boolean';
};

export const parseDrafts = (json: string | null): ClassificationDrafts => {
  if (!json) return {};
  try {
    const data = JSON.parse(json) as unknown;
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
    return Object.fromEntries(Object.entries(data).filter((e): e is [string, ClassificationDraft] => isDraft(e[1])));
  } catch {
    return {};
  }
};

export interface ReviewGroup {
  key: string;
  subareaId: string | null;
  doubtful: boolean;
  questions: Question[];
}

const DOUBTFUL_KEY = 'duvida';

// Conferir questão a questão não escala para milhares: as certas vêm juntas por subárea sugerida
// (dá para bater o olho e gravar o grupo), e as duvidosas vêm num grupo só, em primeiro lugar.
export const groupForReview = (
  questions: readonly Question[],
  drafts: ClassificationDrafts,
  subareas: readonly SubareaConhecimento[]
): ReviewGroup[] => {
  const groups = new Map<string, ReviewGroup>();
  for (const question of questions) {
    const draft = question.firebaseId ? drafts[question.firebaseId] : undefined;
    if (!draft) continue;
    const known = subareas.some((s) => s.id === draft.suggested);
    const doubtful = !draft.sure || !known;
    const key = doubtful ? DOUBTFUL_KEY : draft.suggested!;
    const group = groups.get(key) ?? { key, subareaId: doubtful ? null : draft.suggested, doubtful, questions: [] };
    group.questions.push(question);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) =>
    Number(b.doubtful) - Number(a.doubtful) || b.questions.length - a.questions.length
  );
};
