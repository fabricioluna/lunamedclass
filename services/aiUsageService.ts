import { firestoreDB } from '../firebase';
import { deleteDoc, doc, getDoc } from 'firebase/firestore';
import { aiUsageDocId } from '../utils/roteiroQuota';

// Usos de IA do mês (item 6.26, Fase 6). Quem soma é o servidor; aqui a leitura para a tela
// (o aluno lê o próprio, o admin lê qualquer um) e o "zerar" do admin (apagar o documento).
export const getMyAiUsage = async (uid: string): Promise<number> => {
  const snap = await getDoc(doc(firestoreDB, 'aiUsage', aiUsageDocId(uid, new Date())));
  return snap.exists() ? Number(snap.data().count ?? 0) : 0;
};

export const getAiUsageOf = getMyAiUsage;

export const resetAiUsage = async (uid: string) => {
  await deleteDoc(doc(firestoreDB, 'aiUsage', aiUsageDocId(uid, new Date())));
};
