// Área do roteiro (anatomia, histologia...): o mesmo editor/estudo/IA para todas; muda só o que
// está aqui. Roteiro antigo, sem o campo, é anatomia. Nova área = nova entrada neste mapa.

export type RoteiroArea = 'anatomia' | 'histologia';
export const DEFAULT_AREA: RoteiroArea = 'anatomia';

export interface AreaConfig {
  label: string;
  icon: string;
  defaultHintTypes: string[];
  hintTypeOptions: string[];
  defaultQuestion: string;
  answerExample: string;
  suggestedQuestions: string[];
  // Foto: lâmina perde detalhe fino (cílios, grânulos) em 1600 px; vale gastar mais cota.
  maxImageSide: number;
  targetImageBytes: number;
}

export const AREAS: Record<RoteiroArea, AreaConfig> = {
  anatomia: {
    label: 'Anatomia',
    icon: '🦴',
    defaultHintTypes: ['Identificação', 'Localização', 'Função'],
    hintTypeOptions: [
      'Identificação', 'Localização', 'Função', 'Origem', 'Inserção', 'Ação',
      'Inervação', 'Vascularização', 'Relações', 'Correlação clínica',
    ],
    defaultQuestion: 'Qual estrutura está indicada?',
    answerExample: 'Espinha ilíaca anterossuperior',
    suggestedQuestions: [
      'Qual estrutura está indicada?', 'Qual acidente ósseo está indicado?', 'Qual músculo está indicado?',
      'Qual osso é este?', 'Qual nervo está indicado?', 'Qual vaso está indicado?', 'Qual articulação está indicada?',
      'Qual ligamento está indicado?',
    ],
    maxImageSide: 1600,
    targetImageBytes: 350_000,
  },
  histologia: {
    label: 'Histologia',
    icon: '🔬',
    defaultHintTypes: ['Aspecto na lâmina', 'Localização no tecido', 'Função'],
    hintTypeOptions: [
      'Aspecto na lâmina', 'Localização no tecido', 'Função', 'Coloração', 'Célula/tecido',
      'Diferencial', 'Correlação clínica', 'Identificação',
    ],
    defaultQuestion: 'Qual estrutura/célula está indicada?',
    answerExample: 'Célula caliciforme',
    suggestedQuestions: [
      'Qual estrutura/célula está indicada?', 'Qual órgão/tecido é esta lâmina?', 'Qual tecido está indicado?',
      'Qual célula está indicada?', 'Qual tipo de epitélio está indicado?', 'Qual camada está indicada?',
      'Qual a coloração utilizada?',
    ],
    maxImageSide: 2048,
    targetImageBytes: 600_000,
  },
};

export const AREA_IDS = Object.keys(AREAS) as RoteiroArea[];

export const isRoteiroArea = (value: unknown): value is RoteiroArea =>
  typeof value === 'string' && (AREA_IDS as string[]).includes(value);

export const areaOf = (item: { area?: string } | null | undefined): RoteiroArea =>
  isRoteiroArea(item?.area) ? item.area : DEFAULT_AREA;

export const matchesArea = (item: { area?: string }, filter: RoteiroArea | null) => filter === null || areaOf(item) === filter;

// id do <datalist> com os tipos de dica sugeridos da área.
export const hintTypesListId = (area: RoteiroArea) => `roteiro-hint-types-${area}`;

export const areaConfig = (item: { area?: string } | null | undefined): AreaConfig => AREAS[areaOf(item)];
