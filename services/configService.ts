import { firestoreDB } from '../firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { Period, SimulationInfo, SubareaConhecimento, AcademicUnit } from '../types';
import { setItemField, removeItemField } from '../utils/configItems';
import { setFeatureLock } from '../utils/featureLocks';
import { parseSubareas } from '../utils/classification';

// Coleção "config": docs únicos (config/periods, config/disciplines) —
// 1 leitura por app em vez de N. Ver PLANO-REESTRUTURACAO.md, item 3.1.
const periodsDocRef = doc(firestoreDB, 'config', 'periods');
const disciplinesDocRef = doc(firestoreDB, 'config', 'disciplines');
// Leitura pública nas Security Rules. As áreas não ficam no banco: são fixas em utils/classification.ts.
const subareasConhecimentoDocRef = doc(firestoreDB, 'config', 'subareasConhecimento');

export const subscribeToPeriods = (
  onData: (periods: Period[]) => void,
  onError: () => void
) => {
  return onSnapshot(
    periodsDocRef,
    (snap) => onData((snap.data()?.items as Period[]) || []),
    onError
  );
};

export const subscribeToDisciplines = (
  onData: (disciplines: SimulationInfo[]) => void,
  onError: () => void
) => {
  return onSnapshot(
    disciplinesDocRef,
    (snap) => {
      const items = (snap.data()?.items as SimulationInfo[]) || [];
      // Documentos gravados antes do campo `themes` existir (ou criados fora do seed)
      // podem não ter o array — normaliza aqui para evitar `undefined` propagando para
      // todo consumidor (`[...disc.themes]`, `disc.themes.map`, etc.).
      onData(items.map(d => ({ ...d, themes: d.themes || [] })));
    },
    onError
  );
};

export const subscribeToSubareasConhecimento = (
  onData: (subareas: SubareaConhecimento[]) => void,
  onError?: (error: unknown) => void
) => onSnapshot(
  subareasConhecimentoDocRef,
  (snap) => onData(parseSubareas(snap.data()?.items)),
  (error) => onError?.(error)
);

// === ESCRITA (ADMIN) ===

const getDisciplinesArray = async (): Promise<SimulationInfo[]> => {
  const snap = await getDoc(disciplinesDocRef);
  return (snap.data()?.items as SimulationInfo[]) || [];
};

const updateDisciplineField = async <K extends keyof SimulationInfo>(
  disciplineId: string,
  field: K,
  value: SimulationInfo[K]
) => {
  const items = await getDisciplinesArray();
  await setDoc(disciplinesDocRef, { items: setItemField(items, disciplineId, field, value) });
};

const getPeriodsArray = async (): Promise<Period[]> => {
  const snap = await getDoc(periodsDocRef);
  return (snap.data()?.items as Period[]) || [];
};

// Escrita pontual em config/periods (item 6.2).
const updatePeriodField = async <K extends keyof Period>(
  periodId: string,
  field: K,
  value: Period[K]
) => {
  const items = await getPeriodsArray();
  await setDoc(periodsDocRef, { items: setItemField(items, periodId, field, value) });
};

export const updatePeriodIcon = (periodId: string, icon: string) =>
  updatePeriodField(periodId, 'icon', icon);

// `crest` é opcional: sem brasão, PeriodSelectionView cai no emoji de `icon` (é o estado de
// 11 dos 12 períodos). Passar null remove a chave em vez de gravar undefined, que o Firestore
// recusaria.
export const updatePeriodCrest = async (periodId: string, crest: string | null) => {
  const items = await getPeriodsArray();
  const updated = crest
    ? setItemField(items, periodId, 'crest', crest)
    : removeItemField(items, periodId, 'crest');
  await setDoc(periodsDocRef, { items: updated });
};

export const updateDisciplineThemes = (disciplineId: string, themes: string[]) =>
  updateDisciplineField(disciplineId, 'themes', themes);

export const toggleDisciplineStatus = async (disciplineId: string, currentStatus: string) => {
  const newStatus = currentStatus === 'active' ? 'locked' : 'active';
  await updateDisciplineField(disciplineId, 'status', newStatus as SimulationInfo['status']);
};

// Escopo 'all' mexe nas duas unidades; N1/N2 preserva a outra (item 6.8). A regra de como isso
// vira entrada no array vive em utils/featureLocks.ts, testada isoladamente.
export const setDisciplineFeatureLock = async (
  disciplineId: string,
  featureId: string,
  scope: AcademicUnit | 'all',
  shouldLock: boolean
) => {
  const items = await getDisciplinesArray();
  const target = items.find((d) => d.id === disciplineId);
  if (!target) return;
  await updateDisciplineField(
    disciplineId,
    'lockedFeatures',
    setFeatureLock(target.lockedFeatures, featureId, scope, shouldLock)
  );
};

// Sem documento gravado, parte da lista inicial: a primeira edição grava a lista inteira.
const updateSubareas = async (change: (items: SubareaConhecimento[]) => SubareaConhecimento[]) => {
  const snap = await getDoc(subareasConhecimentoDocRef);
  await setDoc(subareasConhecimentoDocRef, { items: change(parseSubareas(snap.data()?.items)) });
};

export const createSubareaConhecimento = (areaId: string, label: string) =>
  updateSubareas((items) => [...items, { id: `subarea_${Date.now()}`, areaId, label }]);
export const renameSubareaConhecimento = (id: string, label: string) =>
  updateSubareas((items) => setItemField(items, id, 'label', label));
export const deleteSubareaConhecimento = (id: string) =>
  updateSubareas((items) => items.filter((item) => item.id !== id));
