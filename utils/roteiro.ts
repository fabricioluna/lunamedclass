// Roteiro do aluno VIP — anatomia, histologia (item 6.26, Fase 2). Modelo de dados e regras puras.
import { AREAS } from './roteiroArea';
//
// Economia de espaço: a imagem nunca é "queimada" com as marcações. Cada item guarda só
// {imageId, marks}, com coordenadas normalizadas (0–1) em listas planas [x1, y1, x2, y2, ...]
// arredondadas — o Firestore não aceita lista dentro de lista, e 4 casas bastam (0,1 px numa
// foto de 1600 px). A mesma foto em vários itens vira camadas no modo estudo (Fase 3).

export type MarkKind = 'arrow' | 'line' | 'curve' | 'circle' | 'paint';

export interface Mark {
  id: string;
  kind: MarkKind;
  // arrow/line: [cauda, ponta]; curve: [início, controle, fim]; circle: [centro, ponto da borda];
  // paint: o traço do pincel.
  points: number[];
  color: string;
  width: number; // espessura relativa à largura da imagem (0,004 ≈ 6 px numa foto de 1600 px)
  dashed?: boolean;
}

export interface RoteiroHint {
  type: string; // "Origem", "Inserção"... vira o título do card (mesmo formato do item 6.25)
  text: string;
}

export interface RoteiroItemImage {
  imageId: string;
  marks: Mark[];
}

export interface RoteiroItem {
  id: string;
  answer: string;
  question: string;
  hints: RoteiroHint[]; // sempre 3 posições
  images: RoteiroItemImage[];
}

export interface RoteiroSection {
  id: string;
  ownerId: string;
  title: string;
  order: number;
  items: RoteiroItem[];
}

export interface Roteiro {
  id: string;
  ownerId: string;
  title: string;
  hintTypes: string[]; // tipos padrão das 3 dicas, ajustáveis item a item
  sections: { id: string; title: string }[]; // índice para a lista, na ordem
  sharedPeriodId?: string; // Fase 4: período (turma) com quem está compartilhado; '' = ninguém
  area?: string; // 'anatomia' | 'histologia' (utils/roteiroArea.ts); sem o campo = anatomia
  periodId?: string; // período e UC do conteúdo (opcionais, utils/roteiroClass.ts); '' = não informado
  disciplineId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface RoteiroImage {
  id: string;
  ownerId: string;
  storagePath: string;
  width: number;
  height: number;
  sizeBytes: number;
  hash: string;
  label: string;
  createdAt: number;
  // Fase 4 — referência: foto de outro aluno usada sem copiar o arquivo (duplicar roteiro da
  // turma, banco público). O arquivo continua na pasta de quem tirou (fileOwnerId).
  sourceImageId?: string;
  fileOwnerId?: string;
}

// Padrões de anatomia (roteiro sem área). Por área: utils/roteiroArea.ts.
export const HINT_TYPE_OPTIONS = AREAS.anatomia.hintTypeOptions;
export const DEFAULT_HINT_TYPES = AREAS.anatomia.defaultHintTypes;

export const MARK_COLORS = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#ffffff', '#000000'];
export const DEFAULT_MARK_WIDTH = 0.004;
export const PAINT_OPACITY = 0.35;

// Limite do documento do Firestore é 1 MiB; a seção avisa antes de chegar perto.
export const SECTION_SAFE_BYTES = 900_000;

export const newId = (): string =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const emptyItem = (hintTypes: string[] = DEFAULT_HINT_TYPES): RoteiroItem => ({
  id: newId(),
  answer: '',
  question: '',
  hints: [0, 1, 2].map((i) => ({ type: hintTypes[i] ?? '', text: '' })),
  images: [],
});

export const roundCoord = (value: number): number => Math.round(Math.min(1, Math.max(0, value)) * 10_000) / 10_000;

export const flattenPoints = (points: { x: number; y: number }[]): number[] =>
  points.flatMap((p) => [roundCoord(p.x), roundCoord(p.y)]);

export const pairPoints = (flat: number[]): { x: number; y: number }[] => {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) out.push({ x: flat[i], y: flat[i + 1] });
  return out;
};

// Traço do pincel: descarta pontos a menos de `minDist` (em coordenadas normalizadas) do último
// guardado — um arrasto de 2 s gera centenas de eventos e quase todos são redundantes.
export const simplifyStroke = (points: { x: number; y: number }[], minDist = 0.004) => {
  if (points.length <= 2) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const last = out[out.length - 1];
    if (Math.hypot(points[i].x - last.x, points[i].y - last.y) >= minDist) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out;
};

// Ponta da seta em pixels: triângulo com o vértice na ponta, proporcional à espessura.
export const arrowHeadPoints = (
  tail: { x: number; y: number },
  tip: { x: number; y: number },
  strokePx: number
): { x: number; y: number }[] => {
  const angle = Math.atan2(tip.y - tail.y, tip.x - tail.x);
  const length = Math.max(14, strokePx * 6);
  const spread = Math.PI / 7;
  return [
    tip,
    { x: tip.x - length * Math.cos(angle - spread), y: tip.y - length * Math.sin(angle - spread) },
    { x: tip.x - length * Math.cos(angle + spread), y: tip.y - length * Math.sin(angle + spread) },
  ];
};

export const pointsNeeded: Record<MarkKind, number> = { arrow: 2, line: 2, curve: 3, circle: 2, paint: 1 };

export const isValidMark = (mark: Mark): boolean =>
  mark.points.length % 2 === 0
  && mark.points.length / 2 >= pointsNeeded[mark.kind]
  && mark.points.every((n) => Number.isFinite(n) && n >= 0 && n <= 1);

// Rótulo no mesmo formato do Lab (item 6.25): "Tipo | texto". Sem texto, a dica não existe.
export const hintAsLabText = (hint: RoteiroHint): string =>
  !hint.text.trim() ? '' : hint.type.trim() ? `${hint.type.trim()} | ${hint.text.trim()}` : hint.text.trim();

export const estimateBytes = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

// Imagens usadas por um conjunto de seções (para não apagar do banco foto que um item ainda usa).
export const usedImageIds = (sections: Pick<RoteiroSection, 'items'>[]): Set<string> =>
  new Set(sections.flatMap((s) => s.items.flatMap((i) => i.images.map((img) => img.imageId))));

// Redimensiona mantendo a proporção para o maior lado caber em `maxSide`.
export const fitWithin = (width: number, height: number, maxSide: number): { width: number; height: number } => {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
};

// O Firestore recusa o documento INTEIRO se algum campo for undefined ("Unsupported field value:
// undefined") — uma marcação mal formada travava o salvamento da seção toda. Tira essas chaves
// em qualquer profundidade antes de gravar.
export const withoutUndefined = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map((v) => withoutUndefined(v)) as T;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined).map(([k, v]) => [k, withoutUndefined(v)])
    ) as T;
  }
  return value;
};
