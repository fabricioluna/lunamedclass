import { firestoreDB } from '../firebase';
import { collection, deleteDoc, doc, getDocs, onSnapshot, setDoc, Timestamp } from 'firebase/firestore';
import type { VipStatus } from '../utils/vip';

// vip/{uid}: só o admin grava (firestore.rules). Ver utils/vip.ts e item 6.26 do plano.

export interface VipRecord extends VipStatus {
  uid: string;
  grantedBy: string;
  grantedAt: Date | null;
}

const vipRef = (uid: string) => doc(firestoreDB, 'vip', uid);

const toDate = (value: unknown): Date | null => (value instanceof Timestamp ? value.toDate() : null);

const toRecord = (uid: string, data: Record<string, unknown>): VipRecord => ({
  uid,
  validUntil: toDate(data.validUntil),
  grantedBy: typeof data.grantedBy === 'string' ? data.grantedBy : '',
  grantedAt: toDate(data.grantedAt),
});

// Aluno acompanha o próprio status. Erro (ex.: regras ainda não publicadas) = não VIP, nunca
// trava a tela.
export const subscribeToOwnVip = (uid: string, onData: (status: VipRecord | null) => void) =>
  onSnapshot(
    vipRef(uid),
    (snap) => onData(snap.exists() ? toRecord(uid, snap.data()) : null),
    () => onData(null)
  );

export const listVips = async (): Promise<VipRecord[]> => {
  const snap = await getDocs(collection(firestoreDB, 'vip'));
  return snap.docs.map((d) => toRecord(d.id, d.data()));
};

export const grantVip = async (uid: string, validUntil: Date, adminUid: string) => {
  await setDoc(vipRef(uid), {
    validUntil: Timestamp.fromDate(validUntil),
    grantedBy: adminUid,
    grantedAt: Timestamp.now(),
  });
};

export const revokeVip = async (uid: string) => {
  await deleteDoc(vipRef(uid));
};
