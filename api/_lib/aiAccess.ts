// Quem pode fazer o /api/chat chamar o Gemini (item 6.26, Fase 1):
//   - admin (Custom Claim) ou VIP ativo (vip/{uid} com validUntil no futuro), com ID token válido;
//   - ou uma sessão da área Teste (trialSessions/{id}) aberta há menos de 1 hora, numa estação
//     que esteja marcada como Teste em config/aiTrial.
// Tudo o mais recebe 401/403. A leitura do Firestore é por REST, sem credencial de serviço:
// vip/{uid} com o token do PRÓPRIO aluno (a regra só deixa o dono ou o admin ler, e só o admin
// grava), e as sessões de Teste sem token (leitura pública, ids aleatórios).

import type { VerifiedUser } from './firebaseAuth.js';

export const TRIAL_SESSION_TTL_MS = 60 * 60 * 1000; // igual a utils/aiTrial.ts
const CLOCK_SKEW_MS = 5 * 60 * 1000;

export type FirestoreFields = Record<string, FirestoreValue>;
export interface FirestoreValue {
  stringValue?: string;
  timestampValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: FirestoreFields };
}

export interface AccessDeps {
  verifyToken: (token: string) => Promise<VerifiedUser>;
  // null = documento não existe ou leitura negada
  getDoc: (path: string, idToken?: string) => Promise<FirestoreFields | null>;
  now: number;
}

export type AccessDecision =
  | { ok: true; kind: 'admin' | 'vip' | 'trial'; uid?: string }
  | { ok: false; status: 401 | 403; error: string };

export const VIP_ONLY_MESSAGE = 'Este simulado com IA é exclusivo para usuários VIP.';
const TRIAL_EXPIRED_MESSAGE = 'Sua sessão de teste terminou (vale 1 hora). Inicie o caso de novo, se ainda houver testes hoje.';

const timestampMs = (value: FirestoreValue | undefined): number | null => {
  const ms = value?.timestampValue ? Date.parse(value.timestampValue) : NaN;
  return Number.isNaN(ms) ? null : ms;
};

const stringList = (value: FirestoreValue | undefined): string[] =>
  (value?.arrayValue?.values ?? []).map((v) => v.stringValue).filter((s): s is string => typeof s === 'string');

// Id de documento vindo do cliente: só caracteres de id automático do Firestore, sem "/".
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

export async function decideAiAccess(
  input: { idToken: string | null; trialSessionId: string | null },
  deps: AccessDeps
): Promise<AccessDecision> {
  if (input.idToken) {
    let user: VerifiedUser;
    try {
      user = await deps.verifyToken(input.idToken);
    } catch {
      return { ok: false, status: 401, error: 'Sessão expirada. Entre de novo na sua conta.' };
    }
    if (user.admin) return { ok: true, kind: 'admin', uid: user.uid };

    const vip = await deps.getDoc(`vip/${user.uid}`, input.idToken);
    const validUntil = timestampMs(vip?.validUntil);
    if (validUntil !== null && validUntil > deps.now) return { ok: true, kind: 'vip', uid: user.uid };
    // Logado e não VIP: ainda pode estar usando um caso de Teste.
  }

  if (input.trialSessionId) {
    if (!SAFE_ID.test(input.trialSessionId)) return { ok: false, status: 403, error: TRIAL_EXPIRED_MESSAGE };

    const session = await deps.getDoc(`trialSessions/${input.trialSessionId}`);
    const createdAt = timestampMs(session?.createdAt);
    const stationId = session?.stationId?.stringValue;
    if (!session || createdAt === null || !stationId) return { ok: false, status: 403, error: TRIAL_EXPIRED_MESSAGE };

    const age = deps.now - createdAt;
    if (age < -CLOCK_SKEW_MS || age > TRIAL_SESSION_TTL_MS) return { ok: false, status: 403, error: TRIAL_EXPIRED_MESSAGE };

    // A estação pode ter deixado de ser Teste depois que a sessão abriu.
    const config = await deps.getDoc('config/aiTrial');
    if (!stringList(config?.stationIds).includes(stationId)) return { ok: false, status: 403, error: VIP_ONLY_MESSAGE };

    return { ok: true, kind: 'trial' };
  }

  return input.idToken
    ? { ok: false, status: 403, error: VIP_ONLY_MESSAGE }
    : { ok: false, status: 401, error: VIP_ONLY_MESSAGE };
}

// --- REST do Firestore ---------------------------------------------------------------------

export const firestoreRestGetter = (projectId: string, apiKey: string) =>
  async (path: string, idToken?: string): Promise<FirestoreFields | null> => {
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${path}?key=${apiKey}`;
    const response = await fetch(url, idToken ? { headers: { Authorization: `Bearer ${idToken}` } } : undefined);
    if (response.status === 404 || response.status === 403) return null;
    if (!response.ok) throw new Error(`Firestore REST ${response.status} em ${path}`);
    const body = (await response.json()) as { fields?: FirestoreFields };
    return body.fields ?? {};
  };
