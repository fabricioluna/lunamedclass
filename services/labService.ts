import { firestoreDB } from '../firebase';
import { collection, getDocs, onSnapshot, writeBatch } from 'firebase/firestore';
import type { AnatomyModelAsset, LabSimulation } from '../types';
import { deleteFileByUrlOrThrow } from './storageService';
import { chunk, collectLabFileUrls } from '../utils/labErase';

// O Laboratório Virtual saiu do site (decisão do usuário em 2026-12-21). O que resta aqui serve só
// para o admin apagar de vez o acervo antigo; depois disso este arquivo pode ser removido.
// O player de flashcards (features/lab/LabQuizView) continua: é ele que estuda os roteiros VIP.
const labCollection = collection(firestoreDB, 'labSimulations');
const modelsCollection = collection(firestoreDB, 'anatomyModels');

export interface OldLabArchive {
  simulations: LabSimulation[];
  models: AnatomyModelAsset[];
}

export const subscribeToLabSimulations = (onData: (simulations: LabSimulation[]) => void) =>
  onSnapshot(labCollection, (snap) =>
    onData(snap.docs.map((d) => {
      const data = d.data() as LabSimulation;
      return { ...data, id: data.id ?? d.id, firebaseId: d.id };
    }))
  );

export const fetchOldLabArchive = async (): Promise<OldLabArchive> => {
  const [labs, models] = await Promise.all([getDocs(labCollection), getDocs(modelsCollection)]);
  return {
    simulations: labs.docs.map((d) => ({ ...(d.data() as LabSimulation), firebaseId: d.id })),
    models: models.docs.map((d) => ({ ...(d.data() as Omit<AnatomyModelAsset, 'id'>), id: d.id })),
  };
};

// Arquivos primeiro, registros depois: se a conexão cair no meio, os registros ainda dizem quais
// arquivos faltam e basta repetir. Na ordem inversa sobrariam arquivos sem dono no Storage.
export const eraseOldLabArchive = async (onProgress: (done: number, total: number) => void) => {
  const { simulations, models } = await fetchOldLabArchive();
  const urls = collectLabFileUrls(simulations, models);
  let done = 0;
  for (const group of chunk(urls, 20)) {
    await Promise.all(group.map(deleteFileByUrlOrThrow));
    done += group.length;
    onProgress(done, urls.length);
  }

  const [labs, bank] = await Promise.all([getDocs(labCollection), getDocs(modelsCollection)]);
  for (const group of chunk([...labs.docs, ...bank.docs], 400)) {
    const batch = writeBatch(firestoreDB);
    group.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
};
