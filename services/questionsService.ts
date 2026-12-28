import { firestoreDB } from '../firebase';
import {
  collection, doc, getDocs, onSnapshot,
  addDoc, setDoc, deleteDoc, query, where, writeBatch,
} from 'firebase/firestore';
import { Question } from '../types';

const MAX_BATCH_WRITES = 400;

const questionsCollection = collection(firestoreDB, 'questions');

// scripts/migrate-rtdb-to-firestore.mjs usou o `id` original como ID do próprio documento e
// removeu o campo de dentro dos dados (`const { id, ...rest } = item`) — questões migradas do
// RTDB não têm `id` interno, só `firebaseId`. Isso quebrava o rastreio de resposta por questão
// (`answers[q.id]` colidindo em `undefined`) e a gravação parcial em `QuizView.handlePartialAnswer`.
// `d.id` é exatamente o valor original de `id` antes da migração — restaurar daqui é a correção certa.
const toQuestion = (d: { id: string; data: () => Record<string, unknown> }): Question => {
  const data = d.data() as unknown as Question;
  return { ...data, id: data.id ?? d.id, firebaseId: d.id };
};

export const fetchQuestionsOnce = async (): Promise<Question[]> => {
  const snap = await getDocs(questionsCollection);
  return snap.docs.map(toQuestion);
};

export const fetchQuestionsByArea = async (areaId: string): Promise<Question[]> => {
  const snap = await getDocs(query(questionsCollection, where('areaConhecimentoId', '==', areaId)));
  return snap.docs.map(toQuestion);
};

export const subscribeToQuestions = (onData: (questions: Question[]) => void) => {
  return onSnapshot(questionsCollection, (snap) => onData(snap.docs.map(toQuestion)));
};

export const addQuestions = async (questions: Question[]) => {
  await Promise.all(questions.map((q) => addDoc(questionsCollection, q)));
};

export const updateQuestion = async (question: Question) => {
  if (!question.firebaseId) return;
  await setDoc(doc(firestoreDB, 'questions', question.firebaseId), question);
};

// Grava só os dois campos da classificação: não regrava o resto da questão, que pode ter mudado.
export const saveClassifications = async (
  entries: { firebaseId: string; areaConhecimentoId: string; subareaConhecimentoId: string }[]
) => {
  for (let i = 0; i < entries.length; i += MAX_BATCH_WRITES) {
    const batch = writeBatch(firestoreDB);
    entries.slice(i, i + MAX_BATCH_WRITES).forEach(({ firebaseId, ...fields }) => batch.update(doc(firestoreDB, 'questions', firebaseId), fields));
    await batch.commit();
  }
};

export const removeQuestion = async (firebaseId: string) => {
  await deleteDoc(doc(firestoreDB, 'questions', firebaseId));
};

export const removeQuizByTitle = async (quizTitle: string, disciplineId?: string) => {
  const constraints = disciplineId
    ? [where('quizTitle', '==', quizTitle), where('disciplineId', '==', disciplineId)]
    : [where('quizTitle', '==', quizTitle)];
  const snap = await getDocs(query(questionsCollection, ...constraints));
  const batch = writeBatch(firestoreDB);
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
};

export const clearQuestions = async (disciplineId?: string) => {
  const snap = await getDocs(
    disciplineId ? query(questionsCollection, where('disciplineId', '==', disciplineId)) : questionsCollection
  );
  const batch = writeBatch(firestoreDB);
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
};
