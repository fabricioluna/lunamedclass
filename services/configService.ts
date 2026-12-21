import { firestoreDB } from '../firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { Period, SimulationInfo, AreaConhecimento, SubareaConhecimento, AcademicUnit } from '../types';
import { setItemField, removeItemField } from '../utils/configItems';
import { setFeatureLock } from '../utils/featureLocks';

// Coleção "config": docs únicos (config/periods, config/disciplines) —
// 1 leitura por app em vez de N. Ver PLANO-REESTRUTURACAO.md, item 3.1.
const periodsDocRef = doc(firestoreDB, 'config', 'periods');
const disciplinesDocRef = doc(firestoreDB, 'config', 'disciplines');
// config/areasConhecimento e config/subareasConhecimento têm leitura pública nas Security
// Rules (Etapa 6) — as demais acima exigem login. Ver firestore.rules.
const areasConhecimentoDocRef = doc(firestoreDB, 'config', 'areasConhecimento');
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

// Área e Subárea são dois eixos independentes (sem cascata), mas com o mesmo formato
// { id, label } e o mesmo padrão de leitura/escrita — generalizado aqui em vez de duplicado.
const subscribeToTagList = <T extends { id: string; label: string }>(
  docRef: ReturnType<typeof doc>,
  onData: (items: T[]) => void,
  onError?: (error: unknown) => void
) => {
  return onSnapshot(
    docRef,
    (snap) => onData((snap.data()?.items as T[]) || []),
    (error) => onError?.(error)
  );
};

export const subscribeToAreasConhecimento = (
  onData: (areas: AreaConhecimento[]) => void,
  onError?: (error: unknown) => void
) => subscribeToTagList<AreaConhecimento>(areasConhecimentoDocRef, onData, onError);

export const subscribeToSubareasConhecimento = (
  onData: (subareas: SubareaConhecimento[]) => void,
  onError?: (error: unknown) => void
) => subscribeToTagList<SubareaConhecimento>(subareasConhecimentoDocRef, onData, onError);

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

const getTagListArray = async <T extends { id: string; label: string }>(
  docRef: ReturnType<typeof doc>
): Promise<T[]> => {
  const snap = await getDoc(docRef);
  return (snap.data()?.items as T[]) || [];
};

const createTagListEntry = async <T extends { id: string; label: string }>(
  docRef: ReturnType<typeof doc>,
  idPrefix: string,
  label: string
) => {
  const items = await getTagListArray<T>(docRef);
  const newItem = { id: `${idPrefix}_${Date.now()}`, label } as T;
  await setDoc(docRef, { items: [...items, newItem] });
};

const renameTagListEntry = async <T extends { id: string; label: string }>(
  docRef: ReturnType<typeof doc>,
  id: string,
  label: string
) => {
  const items = await getTagListArray<T>(docRef);
  const updated = items.map((item) => (item.id === id ? { ...item, label } : item));
  await setDoc(docRef, { items: updated });
};

const deleteTagListEntry = async <T extends { id: string; label: string }>(
  docRef: ReturnType<typeof doc>,
  id: string
) => {
  const items = await getTagListArray<T>(docRef);
  await setDoc(docRef, { items: items.filter((item) => item.id !== id) });
};

export const createAreaConhecimento = (label: string) =>
  createTagListEntry<AreaConhecimento>(areasConhecimentoDocRef, 'area', label);
export const renameAreaConhecimento = (id: string, label: string) =>
  renameTagListEntry<AreaConhecimento>(areasConhecimentoDocRef, id, label);
export const deleteAreaConhecimento = (id: string) =>
  deleteTagListEntry<AreaConhecimento>(areasConhecimentoDocRef, id);

export const createSubareaConhecimento = (label: string) =>
  createTagListEntry<SubareaConhecimento>(subareasConhecimentoDocRef, 'subarea', label);
export const renameSubareaConhecimento = (id: string, label: string) =>
  renameTagListEntry<SubareaConhecimento>(subareasConhecimentoDocRef, id, label);
export const deleteSubareaConhecimento = (id: string) =>
  deleteTagListEntry<SubareaConhecimento>(subareasConhecimentoDocRef, id);
