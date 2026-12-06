/**
 * TESTE DAS REGRAS DO STORAGE (storage.rules) — contra o emulador local, nunca contra produção.
 * Sobe Firestore + Storage juntos porque a regra das fotos de roteiro lê vip/{uid} no Firestore.
 *
 *   npm install --no-save @firebase/rules-unit-testing
 *   npm run test:storage-rules
 */

import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';

const testEnv = await initializeTestEnvironment({
  projectId: 'demo-luna-medclass',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
  storage: { rules: readFileSync(new URL('../storage.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 9199 },
});

let failures = 0;
const check = async (label, fn) => {
  try {
    await fn();
    console.log(`✅ ${label}`);
  } catch (err) {
    failures++;
    console.error(`❌ ${label}\n   ${err.message}`);
  }
};

const VIP = 'vip_uid';
const VENCIDO = 'vencido_uid';
const COMUM = 'comum_uid';
const ADMIN = 'admin_uid';

await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'vip', VIP), { validUntil: new Date(Date.now() + 86_400_000) });
  await setDoc(doc(db, 'vip', VENCIDO), { validUntil: new Date(Date.now() - 86_400_000) });
  await ctx.storage().ref(`roteiros/${VIP}/existente.webp`).put(new Uint8Array([1, 2, 3]), { contentType: 'image/webp' });
  await ctx.storage().ref('lab_images/hm1/N1/lamina.jpg').put(new Uint8Array([1]), { contentType: 'image/jpeg' });
});

const storageOf = (uid, claims) => (uid ? testEnv.authenticatedContext(uid, claims) : testEnv.unauthenticatedContext()).storage();
const asVip = storageOf(VIP);
const asVencido = storageOf(VENCIDO);
const asComum = storageOf(COMUM);
const asAdmin = storageOf(ADMIN, { admin: true });
const asAnon = storageOf(null);

const small = new Uint8Array(1000);
const put = (storage, path, contentType = 'image/webp', bytes = small) => storage.ref(path).put(bytes, { contentType });

// === FOTOS DOS ROTEIROS VIP ===
await check('VIP sobe foto na própria pasta', async () => {
  await assertSucceeds(put(asVip, `roteiros/${VIP}/foto.webp`));
});
await check('VIP NÃO sobe foto na pasta de outro', async () => {
  await assertFails(put(asVip, `roteiros/${COMUM}/foto.webp`));
});
await check('VIP NÃO sobe arquivo que não é imagem', async () => {
  await assertFails(put(asVip, `roteiros/${VIP}/doc.pdf`, 'application/pdf'));
});
await check('VIP NÃO sobe imagem acima de 1,5 MB', async () => {
  await assertFails(put(asVip, `roteiros/${VIP}/grande.webp`, 'image/webp', new Uint8Array(1_600_000)));
});
await check('Aluno comum NÃO sobe foto de roteiro', async () => {
  await assertFails(put(asComum, `roteiros/${COMUM}/foto.webp`));
});
await check('VIP vencido NÃO sobe foto', async () => {
  await assertFails(put(asVencido, `roteiros/${VENCIDO}/foto.webp`));
});
await check('VIP lê foto de roteiro (basta ser VIP)', async () => {
  await assertSucceeds(asVip.ref(`roteiros/${VIP}/existente.webp`).getMetadata());
});
await check('Aluno comum NÃO lê foto de roteiro', async () => {
  await assertFails(asComum.ref(`roteiros/${VIP}/existente.webp`).getMetadata());
});
await check('Visitante sem login NÃO lê foto de roteiro', async () => {
  await assertFails(asAnon.ref(`roteiros/${VIP}/existente.webp`).getMetadata());
});
await check('Admin lê foto de roteiro', async () => {
  await assertSucceeds(asAdmin.ref(`roteiros/${VIP}/existente.webp`).getMetadata());
});
await check('Outro NÃO apaga foto alheia', async () => {
  await assertFails(asComum.ref(`roteiros/${VIP}/existente.webp`).delete());
});
await check('Dono apaga a própria foto (mesmo com VIP vencido seria permitido)', async () => {
  await assertSucceeds(asVip.ref(`roteiros/${VIP}/existente.webp`).delete());
});

// === CAMINHOS QUE JÁ EXISTIAM (não podem regredir) ===
await check('Admin sobe lâmina do Lab', async () => {
  await assertSucceeds(put(asAdmin, 'lab_images/hm1/N1/nova.jpg', 'image/jpeg'));
});
await check('Aluno NÃO sobe lâmina do Lab', async () => {
  await assertFails(put(asComum, 'lab_images/hm1/N1/falsa.jpg', 'image/jpeg'));
});
await check('Admin sobe peça 3D', async () => {
  await assertSucceeds(put(asAdmin, 'lab_models/banco/peca.glb', 'model/gltf-binary'));
});
await check('Aluno NÃO sobe peça 3D', async () => {
  await assertFails(put(asComum, 'lab_models/banco/peca.glb', 'model/gltf-binary'));
});
await check('Aluno logado envia material', async () => {
  await assertSucceeds(put(asComum, 'materials/hm1/N1/resumo.pdf', 'application/pdf'));
});
await check('Visitante sem login NÃO envia material', async () => {
  await assertFails(put(asAnon, 'materials/hm1/N1/x.pdf', 'application/pdf'));
});
await check('Aluno NÃO apaga material', async () => {
  await assertFails(asComum.ref('materials/hm1/N1/resumo.pdf').delete());
});
await check('Admin apaga material', async () => {
  await assertSucceeds(asAdmin.ref('materials/hm1/N1/resumo.pdf').delete());
});
await check('Caminho desconhecido é negado por padrão', async () => {
  await assertFails(put(asAdmin, 'qualquer/coisa.txt', 'text/plain'));
});

await testEnv.cleanup();
console.log(`\n${failures === 0 ? '✅ Todos os testes passaram' : `❌ ${failures} teste(s) falharam`}`);
process.exit(failures === 0 ? 0 : 1);
