import { firestoreDB } from '../firebase';
import {
  doc, getDoc, setDoc, updateDoc, onSnapshot,
  collection, query, orderBy, writeBatch,
} from 'firebase/firestore';
import { nextPeriodChanges, type PeriodChanges } from '../utils/academicTerm';

export type UserRole = 'student' | 'admin' | 'professor';

export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  role: UserRole;
  periodId?: string;
  // Períodos extras liberados por um admin (ex.: monitor do período 1 que também é aluno do
  // período 2) — não muda o período "de casa" (periodId), só amplia o que a trava de rota em
  // AppRoutes.tsx deixa passar. Ver utils/periodAccess.ts.
  extraPeriodIds?: string[];
  // Trocas feitas pelo próprio aluno no semestre (item 6.27, máx. 2). Ver utils/academicTerm.ts.
  periodChanges?: PeriodChanges;
  createdAt: string;
  lastLogin: string;
}

export interface PeriodRequest {
  id?: string;
  userId: string;
  userName: string;
  userEmail: string;
  currentPeriodId: string;
  requestedPeriodId: string;
  // 'self' = troca feita pelo próprio aluno (item 6.20): só registro, ninguém aprova.
  status: 'pending' | 'approved' | 'rejected' | 'self';
  timestamp: string;
}

const profileRef = (uid: string) => doc(firestoreDB, 'users', uid);

export const subscribeToProfile = (
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (error: unknown) => void
) => {
  return onSnapshot(
    profileRef(uid),
    (snap) => onData(snap.exists() ? (snap.data() as UserProfile) : null),
    (error) => onError?.(error)
  );
};

export const createProfile = async (profile: UserProfile) => {
  await setDoc(profileRef(profile.uid), profile);
};

export const stampLastLogin = async (uid: string) => {
  await updateDoc(profileRef(uid), { lastLogin: new Date().toISOString() });
};

export const updateUserPeriod = async (uid: string, periodId: string) => {
  await updateDoc(profileRef(uid), { periodId });
};

export const updateUserExtraPeriods = async (uid: string, periodIds: string[]) => {
  await updateDoc(profileRef(uid), { extraPeriodIds: periodIds });
};

// Só admin (regra de users/{uid}): devolve uma troca de período do semestre ao aluno.
export const setUserPeriodChanges = async (uid: string, periodChanges: PeriodChanges) => {
  await updateDoc(profileRef(uid), { periodChanges });
};

export const getProfileOnce = async (uid: string): Promise<UserProfile | null> => {
  const snap = await getDoc(profileRef(uid));
  return snap.exists() ? (snap.data() as UserProfile) : null;
};

// === TROCA DE PERÍODO (lado do aluno) ===
// Desde o item 6.20 o aluno troca sozinho, sem aprovação. A coleção periodRequests virou o
// histórico de trocas que o Admin consulta; a leitura fica em adminService.

const periodRequestsCollection = collection(firestoreDB, 'periodRequests');

// Batch: o período e o registro no histórico são gravados juntos ou nenhum dos dois — não
// existe troca que o Admin não veja.
// O contador de trocas sobe no mesmo batch; a Security Rule recusa a 3ª troca do semestre.
export const changeOwnPeriod = async (
  entry: Omit<PeriodRequest, 'id' | 'status'>,
  currentChanges: PeriodChanges | undefined,
  now = new Date()
) => {
  const batch = writeBatch(firestoreDB);
  batch.update(profileRef(entry.userId), {
    periodId: entry.requestedPeriodId,
    periodChanges: nextPeriodChanges(currentChanges, now),
  });
  batch.set(doc(periodRequestsCollection), { ...entry, status: 'self' });
  await batch.commit();
};

export const periodRequestsQuery = () => query(periodRequestsCollection, orderBy('timestamp', 'desc'));
