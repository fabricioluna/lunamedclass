import { firestoreDB } from '../firebase';
import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, setDoc, where } from 'firebase/firestore';
import type { PublicBankEntry } from '../utils/roteiroCopy';

// Banco público de fotos dos roteiros (item 6.26, Fase 4). É um catálogo deliberadamente aberto a
// todos os VIPs (não é dado privado do aluno — cada foto entra por escolha explícita do dono),
// por isso a lista não filtra por dono; a regra exige VIP. Limite fixo para não crescer sem fim.

const bankCollection = collection(firestoreDB, 'roteiroBanco');
export const PUBLIC_BANK_LIST_LIMIT = 300;

const toEntry = (id: string, data: Record<string, unknown>): PublicBankEntry => ({
  id,
  ownerId: String(data.ownerId ?? ''),
  imageId: String(data.imageId ?? ''),
  storagePath: String(data.storagePath ?? ''),
  width: Number(data.width ?? 0),
  height: Number(data.height ?? 0),
  answer: String(data.answer ?? ''),
  roteiroId: String(data.roteiroId ?? ''),
  roteiroTitle: String(data.roteiroTitle ?? ''),
  sectionTitle: String(data.sectionTitle ?? ''),
  area: String(data.area ?? 'anatomia'),
  periodId: String(data.periodId ?? ''),
  disciplineId: String(data.disciplineId ?? ''),
  createdAt: Number(data.createdAt ?? 0),
});

export const listPublicBank = async (): Promise<PublicBankEntry[]> => {
  const snap = await getDocs(query(bankCollection, orderBy('createdAt', 'desc'), limit(PUBLIC_BANK_LIST_LIMIT)));
  return snap.docs.map((d) => toEntry(d.id, d.data()));
};

export const listMyBankEntries = async (uid: string, roteiroId: string): Promise<PublicBankEntry[]> => {
  const snap = await getDocs(query(bankCollection, where('ownerId', '==', uid), where('roteiroId', '==', roteiroId)));
  return snap.docs.map((d) => toEntry(d.id, d.data()));
};

export const shareToPublicBank = async (entry: PublicBankEntry) => {
  const { id, ...data } = entry;
  await setDoc(doc(bankCollection, id), data);
};

export const removeFromPublicBank = async (entryId: string) => {
  await deleteDoc(doc(bankCollection, entryId));
};
