import { firestoreDB } from '../firebase';
import { collection, deleteDoc, deleteField, doc, getCountFromServer, getDoc, onSnapshot, query, setDoc, where, writeBatch } from 'firebase/firestore';
import type { BankQuestion } from '../types';
import {
  encodeAnswer, encodeIndexEntry, parseBankIndex, parseBankProgress,
  type BankAnswerState, type BankIndexEntry, type BankProgress,
} from '../utils/questionBank';

// Banco de questões VIP. bankQuestions: só o admin lista; o VIP lê uma questão publicada por vez.
// bankIndex/current: índice leve do que está publicado, gravado junto com a questão (mesmo batch),
// para os dois nunca se contradizerem. bankProgress/{uid}: o progresso do próprio aluno.

const questionsCollection = collection(firestoreDB, 'bankQuestions');
const questionRef = (id: string) => doc(firestoreDB, 'bankQuestions', id);
const indexRef = doc(firestoreDB, 'bankIndex', 'current');
const progressRef = (uid: string) => doc(firestoreDB, 'bankProgress', uid);

export const newBankQuestionId = (): string => doc(questionsCollection).id;

// === Admin ===

export const subscribeToBankQuestions = (onData: (questions: BankQuestion[]) => void, onError: () => void) =>
  onSnapshot(questionsCollection, (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as BankQuestion), id: d.id }))), onError);

export const countBankDrafts = async (): Promise<number> =>
  (await getCountFromServer(query(questionsCollection, where('status', '==', 'draft')))).data().count;

// O Firestore recusa undefined; o vaivém por JSON tira os campos opcionais vazios.
const clean = (question: BankQuestion): BankQuestion => JSON.parse(JSON.stringify(question)) as BankQuestion;

export const saveBankQuestions = async (questions: BankQuestion[]) => {
  const batch = writeBatch(firestoreDB);
  const entries: Record<string, unknown> = {};
  questions.forEach((q) => {
    batch.set(questionRef(q.id), clean(q));
    entries[q.id] = q.status === 'published' ? encodeIndexEntry(q) : deleteField();
  });
  batch.set(indexRef, { entries }, { merge: true });
  await batch.commit();
};

export const deleteBankQuestion = async (id: string) => {
  const batch = writeBatch(firestoreDB);
  batch.delete(questionRef(id));
  batch.set(indexRef, { entries: { [id]: deleteField() } }, { merge: true });
  await batch.commit();
};

// === Aluno VIP ===

export const fetchBankIndex = async (): Promise<BankIndexEntry[]> => {
  const snap = await getDoc(indexRef);
  return parseBankIndex(snap.data()?.entries);
};

// Uma questão suspensa entre o índice e a leitura vem negada pela regra: sai do treino em vez de
// derrubar as outras. Se nenhuma veio, é falha de verdade (rede, acesso).
export const fetchBankQuestions = async (ids: string[]): Promise<BankQuestion[]> => {
  const results = await Promise.allSettled(ids.map((id) => getDoc(questionRef(id))));
  const questions = results.flatMap((r) =>
    r.status === 'fulfilled' && r.value.exists() ? [{ ...(r.value.data() as BankQuestion), id: r.value.id }] : []);
  if (questions.length === 0) throw new Error('Nenhuma questão pôde ser carregada.');
  return questions;
};

export const fetchBankProgress = async (uid: string): Promise<BankProgress> => {
  const snap = await getDoc(progressRef(uid));
  return parseBankProgress(snap.data());
};

export const saveBankAnswers = async (uid: string, answers: Record<string, BankAnswerState>) => {
  const encoded = Object.fromEntries(Object.entries(answers).map(([id, a]) => [id, encodeAnswer(a)]));
  await setDoc(progressRef(uid), { answers: encoded }, { merge: true });
};

export const setBankMark = async (uid: string, id: string, marked: boolean) => {
  await setDoc(progressRef(uid), { marked: { [id]: marked ? true : deleteField() } }, { merge: true });
};

export const resetBankProgress = async (uid: string) => {
  await deleteDoc(progressRef(uid));
};
