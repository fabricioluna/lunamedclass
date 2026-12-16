import { firestoreDB } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { accessErrorFrom, aiHeaders } from './aiService';
import { parseAiModelsConfig, type AiModelsConfig, type TokenUsage } from '../utils/aiModels';
import type { ComparisonResult, ScriptLine, SimCaseInfo, SimHistory, SimNote } from '../utils/simComparison';

// Modelos de IA dos simulados com pacientes virtuais. config/aiModels: leitura para quem está
// logado e escrita só do admin (regra genérica de config/{docId} em firestore.rules).

const configRef = doc(firestoreDB, 'config', 'aiModels');

export const fetchAiModelsConfig = async (): Promise<AiModelsConfig> => {
  const snap = await getDoc(configRef);
  return parseAiModelsConfig(snap.exists() ? snap.data() : null);
};

export const saveAiModelsConfig = async (config: AiModelsConfig, adminUid: string): Promise<void> => {
  await setDoc(configRef, {
    patient: config.patient, preceptor: config.preceptor, feedback: config.feedback, updatedBy: adminUid, updatedAt: new Date(),
  });
};

export interface SimAiResult {
  text: string;
  usage: TokenUsage;
  ms: number;
  model: string;
}

export const postSimulado = async (payload: Record<string, unknown>): Promise<Response> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  try {
    const response = await fetch('/api/simulado', {
      method: 'POST',
      headers: await aiHeaders(),
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403) throw await accessErrorFrom(response);
    return response;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('A IA demorou demais. Tente de novo.', { cause: error });
    throw error instanceof Error ? error : new Error(String(error), { cause: error });
  } finally {
    clearTimeout(timeout);
  }
};

export const callSimulado = async (
  action: 'patient' | 'checkpoint' | 'feedback' | 'help',
  caseId: string,
  history: SimHistory,
  notes: SimNote[],
  models?: Partial<AiModelsConfig>,
  mode: 'script' | 'free' = 'script'
): Promise<SimAiResult> => {
  const response = await postSimulado({ action, caseId, history, notes, models, mode });
  const body = (await response.json().catch(() => null)) as (Partial<SimAiResult> & { error?: string }) | null;
  if (!response.ok || !body || typeof body.text !== 'string' || !body.usage) throw new Error(body?.error || `Erro ${response.status}`);
  return { text: body.text, usage: body.usage, ms: body.ms ?? 0, model: body.model ?? '' };
};

// Ficha completa + falas fixas do aluno (só admin): alimenta a comparação e o relatório.
export const fetchComparisonCase = async (caseId: string): Promise<{ info: SimCaseInfo; script: ScriptLine[] }> => {
  const response = await postSimulado({ action: 'case', caseId });
  const body = (await response.json().catch(() => null)) as { case?: SimCaseInfo; script?: ScriptLine[]; error?: string } | null;
  if (!response.ok || !body?.case || !Array.isArray(body.script)) throw new Error(body?.error || `Erro ${response.status}`);
  return { info: body.case, script: body.script };
};

// Resultados das comparações guardados NESTE navegador (decisão de 2026-12-15: evitar coleção nova
// no Firestore só para um teste interno do admin). Servem para montar o relatório depois.
export interface StoredRun {
  comboLabel: string;
  models: AiModelsConfig;
  runAt: string;
  result: ComparisonResult;
}

export interface StoredCaseRuns {
  info: SimCaseInfo;
  runs: StoredRun[];
}

const STORAGE_KEY = 'luna.simComparison.v1';

export const loadComparisonRuns = (): Record<string, StoredCaseRuns> => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, StoredCaseRuns>) : {};
  } catch {
    return {};
  }
};

export const saveComparisonRuns = (runs: Record<string, StoredCaseRuns>): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
  } catch (error) {
    console.error('Não foi possível guardar os resultados da comparação:', error);
  }
};
