import { firestoreDB } from '../firebase';
import { collection, deleteDoc, doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import type { QuestionReport } from '../types';
import { MAX_REPORT_COMMENT, MAX_REPORT_TEXT } from '../utils/reports';

const reportsCollection = collection(firestoreDB, 'questionReports');

export class DuplicateReportError extends Error {}

// Um aviso por aluno e por item: o id é fixo e a regra não deixa o aluno sobrescrever o anterior.
export const sendReport = async (report: Omit<QuestionReport, 'id' | 'status' | 'createdAt'>) => {
  const { disciplineId, ...rest } = report;
  const ref = doc(reportsCollection, `${report.userId}_${report.itemId}`);
  if ((await getDoc(ref)).exists()) throw new DuplicateReportError();
  await setDoc(ref, {
    ...rest,
    ...(disciplineId ? { disciplineId } : {}),
    itemText: report.itemText.slice(0, MAX_REPORT_TEXT),
    comment: report.comment.trim().slice(0, MAX_REPORT_COMMENT),
    status: 'open',
    createdAt: Date.now(),
  });
};

export const subscribeToReports = (onData: (reports: QuestionReport[]) => void) =>
  onSnapshot(
    reportsCollection,
    (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as QuestionReport), id: d.id })).sort((a, b) => b.createdAt - a.createdAt)),
    (error) => console.error('Erro ao ler os avisos de erro:', error)
  );

export const setReportStatus = async (id: string, status: QuestionReport['status']) => {
  await updateDoc(doc(reportsCollection, id), { status });
};

export const deleteReport = async (id: string) => {
  await deleteDoc(doc(reportsCollection, id));
};
