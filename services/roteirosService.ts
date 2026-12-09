import { firestoreDB } from '../firebase';
import {
  collection, doc, getDoc, getDocs, query, setDoc, where, writeBatch,
} from 'firebase/firestore';
import { DEFAULT_HINT_TYPES, newId, usedImageIds, withoutUndefined, type Roteiro, type RoteiroSection } from '../utils/roteiro';
import { copySections, roteiroIndex, sectionsFromModel, type RoteiroModel } from '../utils/roteiroCopy';
import { outlineToSections, type ImportedOutline } from '../utils/roteiroImport';
import type { RoteiroClass } from '../utils/roteiroClass';
import { areaOf, type RoteiroArea } from '../utils/roteiroArea';

// Classificação do roteiro na criação: período, UC e área (anatomia, histologia...).
export type RoteiroMeta = RoteiroClass & { area: RoteiroArea };
import { ensureInMyBank, getImagesByIds, listMyImages } from './roteiroImagesService';

// Roteiros de anatomia do aluno VIP (item 6.26, Fase 2). Toda lista filtra por ownerId no
// servidor (regra 3 do CLAUDE.md) — firestore.rules recusa lista sem esse filtro.

const roteirosCollection = collection(firestoreDB, 'roteiros');
const roteiroRef = (id: string) => doc(firestoreDB, 'roteiros', id);
const sectionsCollection = (roteiroId: string) => collection(firestoreDB, 'roteiros', roteiroId, 'secoes');
const sectionRef = (roteiroId: string, sectionId: string) => doc(firestoreDB, 'roteiros', roteiroId, 'secoes', sectionId);

const toRoteiro = (id: string, data: Record<string, unknown>): Roteiro => ({
  id,
  ownerId: String(data.ownerId ?? ''),
  title: String(data.title ?? ''),
  hintTypes: Array.isArray(data.hintTypes) ? (data.hintTypes as string[]) : DEFAULT_HINT_TYPES,
  sections: Array.isArray(data.sections) ? (data.sections as Roteiro['sections']) : [],
  sharedPeriodId: String(data.sharedPeriodId ?? ''),
  area: areaOf({ area: data.area as string | undefined }),
  periodId: String(data.periodId ?? ''),
  disciplineId: String(data.disciplineId ?? ''),
  createdAt: Number(data.createdAt ?? 0),
  updatedAt: Number(data.updatedAt ?? 0),
});

const roteiroData = ({ id: _id, ...rest }: Roteiro) => withoutUndefined(rest);
const sectionData = ({ id: _id, ...rest }: RoteiroSection) => withoutUndefined(rest);

export const listMyRoteiros = async (uid: string): Promise<Roteiro[]> => {
  const snap = await getDocs(query(roteirosCollection, where('ownerId', '==', uid)));
  return snap.docs.map((d) => toRoteiro(d.id, d.data())).sort((a, b) => b.updatedAt - a.updatedAt);
};

export const getRoteiro = async (id: string): Promise<Roteiro | null> => {
  const snap = await getDoc(roteiroRef(id));
  return snap.exists() ? toRoteiro(snap.id, snap.data()) : null;
};

export const createRoteiro = async (uid: string, title: string, hintTypes: string[], klass: RoteiroMeta): Promise<Roteiro> => {
  const now = Date.now();
  const roteiro: Roteiro = {
    id: doc(roteirosCollection).id, ownerId: uid, title, hintTypes, sections: [], sharedPeriodId: '', ...klass, createdAt: now, updatedAt: now,
  };
  await setDoc(roteiroRef(roteiro.id), roteiroData(roteiro));
  return roteiro;
};

export const saveRoteiro = async (roteiro: Roteiro): Promise<Roteiro> => {
  const next = { ...roteiro, updatedAt: Date.now() };
  await setDoc(roteiroRef(roteiro.id), roteiroData(next));
  return next;
};

export const listSections = async (roteiro: Roteiro): Promise<RoteiroSection[]> => {
  const snap = await getDocs(query(sectionsCollection(roteiro.id), where('ownerId', '==', roteiro.ownerId)));
  const byId = new Map(snap.docs.map((d) => [d.id, { ...(d.data() as Omit<RoteiroSection, 'id'>), id: d.id }]));
  // Ordem do índice do roteiro; seção que só exista na subcoleção vai para o fim.
  const ordered = roteiro.sections.map((s) => byId.get(s.id)).filter((s): s is RoteiroSection => !!s);
  const extras = [...byId.values()].filter((s) => !roteiro.sections.some((x) => x.id === s.id));
  return [...ordered, ...extras];
};

export const saveSection = async (roteiroId: string, section: RoteiroSection) => {
  await setDoc(sectionRef(roteiroId, section.id), sectionData(section));
};

// Seção e índice do roteiro gravados juntos: a lista nunca aponta para seção inexistente.
export const addSection = async (roteiro: Roteiro, title: string): Promise<{ roteiro: Roteiro; section: RoteiroSection }> => {
  const section: RoteiroSection = { id: newId(), ownerId: roteiro.ownerId, title, order: roteiro.sections.length, items: [] };
  const next: Roteiro = { ...roteiro, sections: [...roteiro.sections, { id: section.id, title }], updatedAt: Date.now() };
  const batch = writeBatch(firestoreDB);
  batch.set(sectionRef(roteiro.id, section.id), sectionData(section));
  batch.set(roteiroRef(roteiro.id), roteiroData(next));
  await batch.commit();
  return { roteiro: next, section };
};

export const deleteSection = async (roteiro: Roteiro, sectionId: string): Promise<Roteiro> => {
  const next: Roteiro = { ...roteiro, sections: roteiro.sections.filter((s) => s.id !== sectionId), updatedAt: Date.now() };
  const batch = writeBatch(firestoreDB);
  batch.delete(sectionRef(roteiro.id, sectionId));
  batch.set(roteiroRef(roteiro.id), roteiroData(next));
  await batch.commit();
  return next;
};

// As fotos continuam no "Meu banco" — podem estar em outros roteiros.
export const deleteRoteiro = async (roteiro: Roteiro) => {
  const sections = await getDocs(query(sectionsCollection(roteiro.id), where('ownerId', '==', roteiro.ownerId)));
  const batch = writeBatch(firestoreDB);
  sections.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(roteiroRef(roteiro.id));
  await batch.commit();
};

// Para saber se uma foto do banco ainda é usada antes de apagá-la.
export const listAllMySections = async (uid: string): Promise<RoteiroSection[]> => {
  const roteiros = await listMyRoteiros(uid);
  const all = await Promise.all(roteiros.map((r) => listSections(r)));
  return all.flat();
};

// === Fase 4: turma, duplicar, modelo ===

// Roteiros que colegas VIP do mesmo período compartilharam (inclui os próprios compartilhados).
export const listSharedWithPeriod = async (periodId: string): Promise<Roteiro[]> => {
  if (!periodId) return [];
  const snap = await getDocs(query(roteirosCollection, where('sharedPeriodId', '==', periodId)));
  return snap.docs.map((d) => toRoteiro(d.id, d.data())).sort((a, b) => b.updatedAt - a.updatedAt);
};

// Roteiro e todas as seções num batch só: nunca fica roteiro pela metade.
const createWithSections = async (
  uid: string, title: string, hintTypes: string[], sections: RoteiroSection[], klass: RoteiroMeta
): Promise<Roteiro> => {
  const now = Date.now();
  const roteiro: Roteiro = {
    id: doc(roteirosCollection).id, ownerId: uid, title, hintTypes,
    sections: roteiroIndex(sections), sharedPeriodId: '', ...klass, createdAt: now, updatedAt: now,
  };
  const batch = writeBatch(firestoreDB);
  batch.set(roteiroRef(roteiro.id), roteiroData(roteiro));
  sections.forEach((s) => batch.set(sectionRef(roteiro.id, s.id), sectionData(s)));
  await batch.commit();
  return roteiro;
};

// Duplicar para mim: o texto e as marcações são copiados; as fotos NÃO (o arquivo é o mesmo) —
// cada foto vira uma referência no meu banco, ou reaproveita a que eu já tenho.
export const duplicateRoteiro = async (source: Roteiro, uid: string): Promise<Roteiro> => {
  const sections = await listSections(source);
  const [sourceImages, mine] = await Promise.all([getImagesByIds([...usedImageIds(sections)]), listMyImages(uid)]);
  const imageIdMap = new Map<string, string>();
  for (const image of sourceImages) {
    const own = await ensureInMyBank(uid, image, mine);
    mine.push(own);
    imageIdMap.set(image.id, own.id);
  }
  const copies = copySections(sections, uid, imageIdMap);
  return createWithSections(uid, `${source.title} (cópia)`.slice(0, 80), source.hintTypes, copies, {
    periodId: source.periodId ?? '', disciplineId: source.disciplineId ?? '', area: areaOf(source),
  });
};

// Sem período/UC no modelo, vale o do aluno (`fallback`).
// A área é sempre a do modelo.
export const createRoteiroFromModel = async (model: RoteiroModel, uid: string, fallback: RoteiroClass): Promise<Roteiro> =>
  createWithSections(uid, model.title, model.hintTypes, sectionsFromModel(model, uid), {
    ...(model.periodId ? { periodId: model.periodId, disciplineId: model.disciplineId ?? '' } : fallback),
    area: areaOf(model),
  });

// Fase 5: roteiro importado (PDF/texto), já revisado pelo aluno.
export const createRoteiroFromOutline = async (
  outline: ImportedOutline, uid: string, hintTypes: string[], klass: RoteiroMeta
): Promise<Roteiro> =>
  createWithSections(uid, outline.title || 'Roteiro importado', hintTypes, outlineToSections(outline, uid, hintTypes), klass);
