import { firestoreDB } from '../firebase';
import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import type { RoteiroModel } from '../utils/roteiroCopy';

// Modelos de roteiro publicados pelo admin (item 6.26, Fase 4): só texto. VIP lê; admin grava.

const modelsCollection = collection(firestoreDB, 'roteiroModelos');

export const listRoteiroModels = async (): Promise<RoteiroModel[]> => {
  const snap = await getDocs(modelsCollection);
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        area: String(data.area ?? 'anatomia'),
        periodId: String(data.periodId ?? ''),
        disciplineId: String(data.disciplineId ?? ''),
        hintTypes: Array.isArray(data.hintTypes) ? (data.hintTypes as string[]) : [],
        sections: Array.isArray(data.sections) ? (data.sections as RoteiroModel['sections']) : [],
        updatedAt: Number(data.updatedAt ?? 0),
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
};

export const publishRoteiroModel = async (model: RoteiroModel) => {
  const { id, ...data } = model;
  await setDoc(doc(modelsCollection, id), data);
};

export const deleteRoteiroModel = async (id: string) => {
  await deleteDoc(doc(modelsCollection, id));
};
