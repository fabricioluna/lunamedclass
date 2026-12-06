import { bearerToken, getGoogleKeys, verifyFirebaseIdToken } from './firebaseAuth.js';
import { decideAiAccess, firestoreRestGetter } from './aiAccess.js';
import { AI_MONTHLY_LIMIT, firestoreRest, usageDocPath } from './roteiroAi.js';

// Porta de entrada da IA dos roteiros (Fases 5 e 6): só VIP ou admin (a sessão da área Teste
// não vale) e, para VIP, 1 uso do teto mensal por chamada que de fato vai à IA.

const PROJECT_ID = 'monitor-virtual-fms';
// Chave web pública do Firebase (a mesma de firebase.ts; pública por design).
const FIREBASE_WEB_API_KEY = 'AIzaSyA_1Yjc5ez_9movyA4sGPM8z-9BZ3oeiLU';
const getFirestoreDoc = firestoreRestGetter(PROJECT_ID, FIREBASE_WEB_API_KEY);
export const rest = firestoreRest(PROJECT_ID, FIREBASE_WEB_API_KEY);

export type GateResult =
  | { ok: true; uid: string; idToken: string; admin: boolean }
  | { ok: false; status: number; body: { error: string; code?: string } };

export const roteiroAiGate = async (headers: Record<string, string | string[] | undefined>, deniedMessage: string): Promise<GateResult> => {
  const idToken = bearerToken(headers.authorization);
  const access = await decideAiAccess(
    { idToken, trialSessionId: null },
    {
      verifyToken: (token) => verifyFirebaseIdToken(token, { projectId: PROJECT_ID, getKeys: getGoogleKeys }),
      getDoc: getFirestoreDoc,
      now: Date.now(),
    }
  ).catch((error: unknown) => {
    console.error('Falha ao verificar acesso à IA:', error);
    return null;
  });
  if (!access) return { ok: false, status: 503, body: { error: 'Não foi possível verificar seu acesso agora. Tente de novo em instantes.' } };
  if (!access.ok || !access.uid || !idToken) return { ok: false, status: access.ok ? 403 : access.status, body: { error: deniedMessage, code: 'ai-access' } };
  return { ok: true, uid: access.uid, idToken, admin: access.kind === 'admin' };
};

export const QUOTA_MESSAGE = `Você já usou os ${AI_MONTHLY_LIMIT} usos de IA deste mês. O limite renova no dia 1º.`;

// Admin não conta. 'limit' = teto atingido (a regra recusou o +1).
export const consumeAiQuota = async (gate: { uid: string; idToken: string; admin: boolean }): Promise<'ok' | 'limit'> =>
  gate.admin ? 'ok' : rest.incrementUsage(gate.idToken, usageDocPath(gate.uid, Date.now()));
