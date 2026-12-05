import { firestoreDB } from '../firebase';
import {
  collection, doc, getDoc, getDocs, query, setDoc, where, writeBatch,
} from 'firebase/firestore';
import { DEFAULT_HINT_TYPES, newId, type Roteiro, type RoteiroSection } from '../utils/roteiro';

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
  createdAt: Number(data.createdAt ?? 0),
  updatedAt: Number(data.updatedAt ?? 0),
});

const roteiroData = ({ id: _id, ...rest }: Roteiro) => rest;
const sectionData = ({ id: _id, ...rest }: RoteiroSection) => rest;

export const listMyRoteiros = async (uid: string): Promise<Roteiro[]> => {
  const snap = await getDocs(query(roteirosCollection, where('ownerId', '==', uid)));
  return snap.docs.map((d) => toRoteiro(d.id, d.data())).sort((a, b) => b.updatedAt - a.updatedAt);
};

export const getRoteiro = async (id: string): Promise<Roteiro | null> => {
  const snap = await getDoc(roteiroRef(id));
  return snap.exists() ? toRoteiro(snap.id, snap.data()) : null;
};

export const createRoteiro = async (uid: string, title: string, hintTypes: string[]): Promise<Roteiro> => {
  const now = Date.now();
  const roteiro: Roteiro = { id: doc(roteirosCollection).id, ownerId: uid, title, hintTypes, sections: [], createdAt: now, updatedAt: now };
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
