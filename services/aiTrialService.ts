import { firestoreDB } from '../firebase';
import {
  collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where, writeBatch,
} from 'firebase/firestore';
import { freeTrialSlots, trialDayId } from '../utils/aiTrial';

// Área Teste da IA (item 6.26, Fase 1). Regras e limite em firestore.rules (trialSlots/
// trialSessions); contas de dia em utils/aiTrial.ts.

export interface AiTrialConfig {
  byMode: { rpg?: string; ai?: string };
  stationIds: string[];
}

const EMPTY_CONFIG: AiTrialConfig = { byMode: {}, stationIds: [] };
const configRef = doc(firestoreDB, 'config', 'aiTrial');
const slotsCollection = collection(firestoreDB, 'trialSlots');

export const fetchAiTrialConfig = async (): Promise<AiTrialConfig> => {
  try {
    const snap = await getDoc(configRef);
    if (!snap.exists()) return EMPTY_CONFIG;
    const data = snap.data();
    const byMode = (data.byMode ?? {}) as AiTrialConfig['byMode'];
    return { byMode, stationIds: Array.isArray(data.stationIds) ? data.stationIds : [] };
  } catch {
    // Regra ainda não publicada ou sem rede: nenhum caso de Teste, sem travar a tela.
    return EMPTY_CONFIG;
  }
};

export const saveAiTrialConfig = async (byMode: AiTrialConfig['byMode']) => {
  const stationIds = [byMode.rpg, byMode.ai].filter((id): id is string => !!id);
  await setDoc(configRef, { byMode, stationIds });
};

const usedSlotIdsToday = async (day: string): Promise<string[]> => {
  const snap = await getDocs(query(slotsCollection, where('day', '==', day)));
  return snap.docs.map((d) => d.id);
};

export const trialUsesLeftToday = async (now = new Date()): Promise<number> => {
  const day = trialDayId(now);
  return freeTrialSlots(day, await usedSlotIdsToday(day)).length;
};

// Ocupa a próxima vaga livre do dia e abre a sessão (mesmo batch — a regra exige os dois).
// Duas pessoas na mesma vaga ao mesmo tempo: a segunda recebe "permissão negada" e tenta a
// próxima. Devolve null quando as 10 do dia acabaram.
export const startTrialSession = async (stationId: string, now = new Date()): Promise<string | null> => {
  const day = trialDayId(now);
  const free = freeTrialSlots(day, await usedSlotIdsToday(day));

  for (const slotId of free) {
    const sessionRef = doc(collection(firestoreDB, 'trialSessions'));
    const batch = writeBatch(firestoreDB);
    batch.set(sessionRef, { stationId, slot: slotId, createdAt: serverTimestamp() });
    batch.set(doc(slotsCollection, slotId), { day, sessionId: sessionRef.id });
    try {
      await batch.commit();
      return sessionRef.id;
    } catch (error) {
      if ((error as { code?: string }).code !== 'permission-denied') throw error;
    }
  }
  return null;
};
