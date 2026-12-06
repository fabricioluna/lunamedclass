import { firestoreDB } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { aiUsageDocId } from '../utils/roteiroQuota';

// Usos de IA do mês (item 6.26, Fase 6). Quem soma é o servidor; aqui só a leitura para a tela.
export const getMyAiUsage = async (uid: string): Promise<number> => {
  const snap = await getDoc(doc(firestoreDB, 'aiUsage', aiUsageDocId(uid, new Date())));
  return snap.exists() ? Number(snap.data().count ?? 0) : 0;
};
