import { firestoreDB } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { accessErrorFrom, aiHeaders } from './aiService';
import { parseAiModelsConfig, type AiModelsConfig, type TokenUsage } from '../utils/aiModels';

// Modelos de IA dos simulados com pacientes virtuais. config/aiModels: leitura para quem está
// logado e escrita só do admin (regra genérica de config/{docId} em firestore.rules).

const configRef = doc(firestoreDB, 'config', 'aiModels');

export const fetchAiModelsConfig = async (): Promise<AiModelsConfig> => {
  const snap = await getDoc(configRef);
  return parseAiModelsConfig(snap.exists() ? snap.data() : null);
};

export const saveAiModelsConfig = async (config: AiModelsConfig, adminUid: string): Promise<void> => {
  await setDoc(configRef, { patient: config.patient, preceptor: config.preceptor, updatedBy: adminUid, updatedAt: new Date() });
};

export interface SimTurnPayload {
  role: 'student' | 'patient';
  text: string;
}

export interface SimAiResult {
  text: string;
  usage: TokenUsage;
  ms: number;
  model: string;
}

export const callSimulado = async (
  action: 'patient' | 'feedback',
  caseId: string,
  history: SimTurnPayload[],
  models?: Partial<AiModelsConfig>
): Promise<SimAiResult> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  try {
    const response = await fetch('/api/simulado', {
      method: 'POST',
      headers: await aiHeaders(),
      body: JSON.stringify({ action, caseId, history, models }),
      signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403) throw await accessErrorFrom(response);
    const body = (await response.json().catch(() => null)) as (Partial<SimAiResult> & { error?: string }) | null;
    if (!response.ok || !body || typeof body.text !== 'string' || !body.usage) throw new Error(body?.error || `Erro ${response.status}`);
    return { text: body.text, usage: body.usage, ms: body.ms ?? 0, model: body.model ?? '' };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('A IA demorou demais. Tente de novo.', { cause: error });
    throw error instanceof Error ? error : new Error(String(error), { cause: error });
  } finally {
    clearTimeout(timeout);
  }
};
