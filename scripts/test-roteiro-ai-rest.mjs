/**
 * Teste do caminho REST da IA dos roteiros (item 6.26, Fase 6) contra o emulador do Firestore:
 * o "+1" que o servidor grava com o token do aluno (transform increment) passa pela regra de
 * aiUsage e para no teto; o cache de dicas é lido em lote e não é reescrito.
 * Rodar: npm run test:roteiro-ai (sobe o emulador com firestore.rules).
 */
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { registerHooks } from 'node:module';

// Os arquivos de api/ importam uns aos outros como ".js" (é o que a Vercel gera); aqui, rodando o
// TypeScript direto no Node, ".js" que não existe vira o ".ts" ao lado.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && specifier.endsWith('.js')) return nextResolve(specifier.replace(/\.js$/, '.ts'), context);
      throw error;
    }
  },
});
const { firestoreRest, hintsToFields, usageDocPath } = await import('../api/_lib/roteiroAi.ts');

const PROJECT = 'demo-luna-medclass';
const env = await initializeTestEnvironment({
  projectId: PROJECT,
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
});
const rest = firestoreRest(PROJECT, 'fake-key', 'http://127.0.0.1:8080');
// O emulador aceita JWT sem assinatura.
const tokenFor = (uid) => {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: uid, user_id: uid, iat: now, exp: now + 3600, aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, auth_time: now })}.`;
};

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`✅ ${label}`); } catch (err) { failures++; console.error(`❌ ${label}\n   ${err.message}`); }
};
const expectEq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`esperado ${JSON.stringify(b)}, veio ${JSON.stringify(a)}`); };

const VIP = 'vip_uid';
await env.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'vip', VIP), { validUntil: new Date(Date.now() + 86_400_000) });
});
const path = usageDocPath(VIP, Date.now());

await check('1º uso do mês: o +1 do servidor cria o contador', async () => {
  expectEq(await rest.incrementUsage(tokenFor(VIP), path), 'ok');
});
await check('2º uso soma', async () => {
  expectEq(await rest.incrementUsage(tokenFor(VIP), path), 'ok');
  let count;
  await env.withSecurityRulesDisabled(async (ctx) => {
    const { getDoc } = await import('firebase/firestore');
    count = (await getDoc(doc(ctx.firestore(), ...path.split('/')))).data().count;
  });
  expectEq(count, 2);
});
await check('No teto, a regra recusa e o servidor recebe "limit"', async () => {
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), ...path.split('/')), { count: 100 }));
  expectEq(await rest.incrementUsage(tokenFor(VIP), path), 'limit');
});
await check('Contador de outro aluno (abaixo do teto): a regra recusa', async () => {
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), ...path.split('/')), { count: 1 }));
  expectEq(await rest.incrementUsage(tokenFor('outro'), path), 'limit');
});

await check('Cache: cria, lê em lote, e não reescreve', async () => {
  const hints = { question: 'Qual osso?', hints: [{ type: 'A', text: '1' }, { type: 'B', text: '2' }, { type: 'C', text: '3' }] };
  await rest.createDocs(tokenFor(VIP), [{ path: 'roteiroDicasCache/k1', fields: hintsToFields('Fêmur', hints, VIP, 1) }]);
  await rest.createDocs(tokenFor(VIP), [{ path: 'roteiroDicasCache/k1', fields: hintsToFields('Fêmur', { ...hints, question: 'trocada' }, VIP, 2) }]);
  const found = await rest.batchGet(tokenFor(VIP), ['roteiroDicasCache/k1', 'roteiroDicasCache/nao_existe']);
  expectEq([...found.keys()], ['roteiroDicasCache/k1']);
  expectEq(found.get('roteiroDicasCache/k1').question.stringValue, 'Qual osso?');
});

await env.cleanup();
console.log(`\n${failures === 0 ? '✅ Todos os testes passaram' : `❌ ${failures} teste(s) falharam`}`);
process.exit(failures === 0 ? 0 : 1);
