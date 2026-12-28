import { firestoreDB } from '../firebase';
import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { postSimulado, type SimAiResult } from './aiModelsService';
import { monthKey, parsePlantaoLimit } from '../utils/plantao';
import type { SimHistory, SimNote } from '../utils/simComparison';
import { isValidVitals, type MonitorReading } from '../utils/simMonitor';

// Plantão Virtual do aluno VIP. O servidor (/api/simulado) abre o atendimento, gastando 1 do limite
// mensal, e confere o teto de custo antes de cada chamada à IA. Aqui só se lê o que o aluno pode ver
// (a própria cota e o limite do mês) e o admin muda o limite (config/plantao).

export class PlantaoError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}

const parseBody = async <T>(response: Response): Promise<T & { error?: string; code?: string }> => {
  const body = (await response.json().catch(() => null)) as (T & { error?: string; code?: string }) | null;
  if (!response.ok || !body) throw new PlantaoError(body?.error || `Erro ${response.status}`, body?.code ?? '');
  return body;
};

export interface StartedAttendance {
  attendanceId: string;
  case: { id: string; setting: string; patientName: string };
  used: number;
  limit: number | null; // null para o admin (sem limite)
}

export const startAttendance = async (caseId: string): Promise<StartedAttendance> =>
  parseBody<StartedAttendance>(await postSimulado({ action: 'start', caseId }));

export const callAttendance = async (
  action: 'patient' | 'checkpoint' | 'feedback' | 'help',
  attendanceId: string,
  caseId: string,
  history: SimHistory,
  notes: SimNote[],
  monitoring = false
): Promise<SimAiResult & { monitor?: MonitorReading }> => {
  const body = await parseBody<Partial<SimAiResult> & { monitor?: unknown }>(
    await postSimulado({ action, attendanceId, caseId, history, notes, mode: 'free', monitoring })
  );
  if (typeof body.text !== 'string' || !body.usage) throw new PlantaoError('Resposta inválida da IA. Tente de novo.', '');
  return { text: body.text, usage: body.usage, ms: body.ms ?? 0, model: body.model ?? '', monitor: parseMonitor(body.monitor) };
};

const parseMonitor = (raw: unknown): MonitorReading | undefined => {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { state, vitals } = raw as Record<string, unknown>;
  return typeof state === 'string' && isValidVitals(vitals) ? { state, vitals } : undefined;
};

export interface ExamResult {
  label: string;
  hasImage: boolean;
  result: string | null; // com imagem, só vem quando o aluno pede a interpretação
  monitor?: MonitorReading; // só na Monitorização, nos casos com monitor
}

export const requestExam = async (attendanceId: string, caseId: string, examId: string, interpret = false): Promise<ExamResult> => {
  const body = await parseBody<ExamResult & { monitor?: unknown }>(await postSimulado({ action: 'exam', attendanceId, caseId, examId, interpret }));
  return { label: body.label, hasImage: body.hasImage, result: body.result, monitor: parseMonitor(body.monitor) };
};

const configRef = doc(firestoreDB, 'config', 'plantao');

export const fetchPlantaoLimit = async (): Promise<number> => {
  const snap = await getDoc(configRef);
  return parsePlantaoLimit(snap.exists() ? snap.data() : null);
};

export const savePlantaoLimit = async (monthlyLimit: number, adminUid: string): Promise<void> => {
  await setDoc(configRef, { monthlyLimit, updatedBy: adminUid, updatedAt: new Date() });
};

// Quantos atendimentos o aluno já abriu neste mês (plantaoUsage/{uid}_{AAAA-MM}).
export const fetchOwnPlantaoUsage = async (uid: string): Promise<number> => {
  const snap = await getDoc(doc(firestoreDB, 'plantaoUsage', `${uid}_${monthKey(new Date())}`));
  const count = snap.exists() ? snap.data().count : 0;
  return typeof count === 'number' ? count : 0;
};

// Só o admin consegue listar (firestore.rules): atendimentos de todos os alunos no mês e o custo.
export const fetchMonthSummary = async (now: Date): Promise<{ attendances: number; costUsd: number }> => {
  const snap = await getDocs(query(collection(firestoreDB, 'plantaoAttendances'), where('month', '==', monthKey(now))));
  const micro = snap.docs.reduce((sum, d) => sum + (Number(d.data().costMicroUsd) || 0), 0);
  return { attendances: snap.size, costUsd: micro / 1_000_000 };
};
