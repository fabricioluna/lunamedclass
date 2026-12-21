import type { LabQuestion, LabSimulation } from '../types';
import { hintAsLabText, type Mark, type Roteiro, type RoteiroImage, type RoteiroSection } from './roteiro';
import { areaConfig } from './roteiroArea';

// Estudo do roteiro (item 6.26, Fase 3). Regras puras: virar flashcards no player do Lab e
// agrupar as marcações por foto (camadas liga/desliga).

export const DEFAULT_ROTEIRO_QUESTION = areaConfig(null).defaultQuestion;

// Id do progresso de flashcards (users/{uid}/flashcardProgress/{id}): por roteiro e seção, para
// "Pelve" e "Roteiro inteiro" terem filas próprias.
export const roteiroDeckId = (roteiroId: string, sectionId: string | null) =>
  `roteiro_${roteiroId}_${sectionId ?? 'todas'}`;
export const isRoteiroDeckId = (deckId: string): boolean => deckId.startsWith('roteiro_');

// Cada foto de cada item vira um card (mesma estrutura, outra vista = outro card). Item sem foto
// fica de fora — o player do Lab sempre mostra uma imagem.
export const roteiroToLabSimulation = (
  roteiro: Roteiro,
  sections: RoteiroSection[],
  images: Map<string, RoteiroImage>,
  sectionId: string | null
): { simulation: LabSimulation; skippedWithoutImage: number } => {
  const chosen = sectionId ? sections.filter((s) => s.id === sectionId) : sections;
  const questions: LabQuestion[] = [];
  let skippedWithoutImage = 0;
  let photoNumber = 0;

  for (const section of chosen) {
    for (const item of section.items) {
      if (!item.answer.trim()) continue;
      const usable = item.images.filter((ref) => images.has(ref.imageId));
      if (usable.length === 0) { skippedWithoutImage++; continue; }
      usable.forEach((ref, index) => {
        const image = images.get(ref.imageId)!;
        photoNumber++;
        const [h1, h2, h3] = item.hints.map(hintAsLabText);
        questions.push({
          id: `${item.id}_${index}`,
          // Nome neutro: o nome da foto poderia entregar a resposta.
          imageName: `Foto ${photoNumber}`,
          question: item.question.trim() || areaConfig(roteiro).defaultQuestion,
          answer: item.answer.trim(),
          aiIdentification: h1 || undefined,
          aiLocation: h2 || undefined,
          aiFunctions: h3 || undefined,
          roteiroImage: { storagePath: image.storagePath, width: image.width, height: image.height, marks: ref.marks },
        });
      });
    }
  }

  const sectionTitle = sectionId ? chosen[0]?.title ?? '' : '';
  return {
    simulation: {
      id: roteiroDeckId(roteiro.id, sectionId),
      disciplineId: 'roteiro',
      title: sectionTitle ? `${roteiro.title} — ${sectionTitle}` : roteiro.title,
      author: '',
      description: '',
      category: areaConfig(roteiro).label,
      questions,
    },
    skippedWithoutImage,
  };
};

export interface StudyLayer {
  itemId: string;
  answer: string;
  marks: Mark[];
}

export interface StudyPhoto {
  image: RoteiroImage;
  layers: StudyLayer[];
}

// Mesma foto em vários itens = uma foto com várias camadas (uma por item), na ordem dos itens.
export const studyPhotos = (section: RoteiroSection, images: Map<string, RoteiroImage>): StudyPhoto[] => {
  const byImage = new Map<string, StudyPhoto>();
  for (const item of section.items) {
    for (const ref of item.images) {
      const image = images.get(ref.imageId);
      if (!image) continue;
      let photo = byImage.get(image.id);
      if (!photo) {
        photo = { image, layers: [] };
        byImage.set(image.id, photo);
      }
      photo.layers.push({ itemId: item.id, answer: item.answer.trim() || 'Sem resposta', marks: ref.marks });
    }
  }
  return [...byImage.values()];
};

// Cor de cada camada no modo estudo: a marca de cada item ganha uma cor própria para o aluno
// ligar a legenda à marca. A cor original (do editor) volta no flashcard.
export const LAYER_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#f97316'];

export const recolorMarks = (marks: Mark[], color: string): Mark[] => marks.map((m) => ({ ...m, color }));
