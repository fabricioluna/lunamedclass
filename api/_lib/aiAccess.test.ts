import { describe, it, expect } from 'vitest';
import { decideAiAccess, type AccessDeps, type FirestoreFields } from './aiAccess';

const NOW = Date.parse('2026-12-05T15:00:00Z');
const iso = (ms: number) => new Date(ms).toISOString();

const makeDeps = (docs: Record<string, FirestoreFields>, users: Record<string, { uid: string; admin?: true }> = {}): AccessDeps => ({
  now: NOW,
  verifyToken: async (token) => {
    const user = users[token];
    if (!user) throw new Error('token inválido');
    return user;
  },
  getDoc: async (path) => docs[path] ?? null,
});

const trialConfig = { stationIds: { arrayValue: { values: [{ stringValue: 'osce_teste' }] } } };

describe('decideAiAccess', () => {
  it('sem token e sem sessão de teste: 401', async () => {
    const r = await decideAiAccess({ idToken: null, trialSessionId: null }, makeDeps({}));
    expect(r).toMatchObject({ ok: false, status: 401 });
  });

  it('token inválido: 401', async () => {
    const r = await decideAiAccess({ idToken: 'falso', trialSessionId: null }, makeDeps({}));
    expect(r).toMatchObject({ ok: false, status: 401 });
  });

  it('admin passa', async () => {
    const r = await decideAiAccess({ idToken: 't', trialSessionId: null }, makeDeps({}, { t: { uid: 'a', admin: true } }));
    expect(r).toEqual({ ok: true, kind: 'admin', uid: 'a' });
  });

  it('VIP ativo passa', async () => {
    const deps = makeDeps({ 'vip/u1': { validUntil: { timestampValue: iso(NOW + 1000) } } }, { t: { uid: 'u1' } });
    expect(await decideAiAccess({ idToken: 't', trialSessionId: null }, deps)).toEqual({ ok: true, kind: 'vip', uid: 'u1' });
  });

  it('VIP vencido e sem sessão de teste: 403', async () => {
    const deps = makeDeps({ 'vip/u1': { validUntil: { timestampValue: iso(NOW - 1000) } } }, { t: { uid: 'u1' } });
    expect(await decideAiAccess({ idToken: 't', trialSessionId: null }, deps)).toMatchObject({ ok: false, status: 403 });
  });

  it('logado comum sem sessão de teste: 403', async () => {
    const deps = makeDeps({}, { t: { uid: 'u2' } });
    expect(await decideAiAccess({ idToken: 't', trialSessionId: null }, deps)).toMatchObject({ ok: false, status: 403 });
  });

  it('sessão de teste válida passa, com ou sem login', async () => {
    const docs = {
      'trialSessions/s1': { stationId: { stringValue: 'osce_teste' }, createdAt: { timestampValue: iso(NOW - 10 * 60_000) } },
      'config/aiTrial': trialConfig,
    };
    expect(await decideAiAccess({ idToken: null, trialSessionId: 's1' }, makeDeps(docs))).toEqual({ ok: true, kind: 'trial' });
    expect(await decideAiAccess({ idToken: 't', trialSessionId: 's1' }, makeDeps(docs, { t: { uid: 'u2' } })))
      .toEqual({ ok: true, kind: 'trial' });
  });

  it('sessão de teste com mais de 1 hora: 403', async () => {
    const docs = {
      'trialSessions/s1': { stationId: { stringValue: 'osce_teste' }, createdAt: { timestampValue: iso(NOW - 61 * 60_000) } },
      'config/aiTrial': trialConfig,
    };
    expect(await decideAiAccess({ idToken: null, trialSessionId: 's1' }, makeDeps(docs))).toMatchObject({ ok: false, status: 403 });
  });

  it('sessão inexistente ou id com caractere estranho: 403', async () => {
    const deps = makeDeps({ 'config/aiTrial': trialConfig });
    expect(await decideAiAccess({ idToken: null, trialSessionId: 'nao_existe' }, deps)).toMatchObject({ ok: false, status: 403 });
    expect(await decideAiAccess({ idToken: null, trialSessionId: '../vip/u1' }, deps)).toMatchObject({ ok: false, status: 403 });
  });

  it('estação que deixou de ser Teste: 403', async () => {
    const docs = {
      'trialSessions/s1': { stationId: { stringValue: 'outra' }, createdAt: { timestampValue: iso(NOW) } },
      'config/aiTrial': trialConfig,
    };
    expect(await decideAiAccess({ idToken: null, trialSessionId: 's1' }, makeDeps(docs))).toMatchObject({ ok: false, status: 403 });
  });
});
