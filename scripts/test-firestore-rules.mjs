/**
 * TESTE DAS SECURITY RULES DO FIRESTORE — contra o emulador local, nunca contra produção.
 *
 * Contexto: item 3.1/Aceite da Etapa 3 pedia "teste provando que aluno A não lê dado de aluno
 * B". As regras (firestore.rules) foram escritas mas nunca testadas de verdade — este script
 * fecha essa lacuna localmente, adiantando também parte do item 5.1 (testes de Security Rules
 * no emulador). Não sobe nada pra nuvem, não precisa de service account nem de projeto real
 * (usa um project id "demo-*", que o emulador trata como 100% offline).
 *
 * ---------------------------------------------------------------------------
 * COMO RODAR
 * ---------------------------------------------------------------------------
 * 1. npm install --no-save @firebase/rules-unit-testing   (só para rodar este script)
 * 2. Precisa de Java instalado (o emulador do Firestore roda em cima da JVM).
 * 3. npx firebase-tools emulators:exec --only firestore "node scripts/test-firestore-rules.mjs"
 *    (o comando `emulators:exec` sobe o emulador, roda o script, derruba o emulador depois —
 *    não precisa deixar nada rodando em background)
 *
 * Se algum teste falhar, o script imprime qual regra e sai com código != 0.
 */

import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, addDoc, collection, deleteDoc, getDocs, writeBatch, serverTimestamp, query, where, increment } from 'firebase/firestore';

const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

const testEnv = await initializeTestEnvironment({
  projectId: 'demo-luna-medclass',
  firestore: { rules, host: '127.0.0.1', port: 8080 },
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

const STUDENT_A = 'student_a_uid';
const STUDENT_B = 'student_b_uid';
const ADMIN_UID = 'admin_uid';

const asStudentA = testEnv.authenticatedContext(STUDENT_A).firestore();
const asStudentB = testEnv.authenticatedContext(STUDENT_B).firestore();
const asAdmin = testEnv.authenticatedContext(ADMIN_UID, { admin: true }).firestore();
const asAnon = testEnv.unauthenticatedContext().firestore();

// Semeia dados direto (bypassando as regras) para poder testar leitura/escrita em cima deles.
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', STUDENT_A), { uid: STUDENT_A, role: 'student', email: 'a@x.com' });
  await setDoc(doc(db, 'quizResults', 'result_a'), { userId: STUDENT_A, score: 8, total: 10 });
  await setDoc(doc(db, 'quizResults', 'result_b'), { userId: STUDENT_B, score: 5, total: 10 });
  await setDoc(doc(db, 'config', 'periods'), { items: [{ id: 'p1', name: 'Período 1' }] });
  await setDoc(doc(db, 'config', 'disciplines'), { items: [{ id: 'hm1', title: 'HM1', periodId: 'p1' }] });
  await setDoc(doc(db, 'osceStations', 'osce1'), { disciplineId: 'hm1', mode: 'clinical', title: 'Estação 1' });
  await setDoc(doc(db, 'questions', 'q1'), { disciplineId: 'hm1', q: 'Pergunta?' });
  await setDoc(doc(db, 'config', 'areasConhecimento'), { items: [{ id: 'a1', label: 'Anatomia' }] });
  await setDoc(doc(db, 'config', 'subareasConhecimento'), { items: [{ id: 's1', label: 'Sistema Reprodutor Feminino' }] });
  await setDoc(doc(db, 'config', 'simulatorAccess'), { 'osce-rpg': true });
  await setDoc(doc(db, 'materials', 'mat1'), { title: 'Original', disciplineId: 'hm1', unit: 'N1' });
});

// === ISOLAMENTO ENTRE ALUNOS (o motivo inteiro da migração pro Firestore) ===
await check('Aluno A NÃO lê o resultado do Aluno B (get direto por ID)', async () => {
  await assertFails(getDoc(doc(asStudentA, 'quizResults', 'result_b')));
});
await check('Aluno A lê o PRÓPRIO resultado', async () => {
  await assertSucceeds(getDoc(doc(asStudentA, 'quizResults', 'result_a')));
});
await check('Admin lê o resultado de qualquer aluno', async () => {
  await assertSucceeds(getDoc(doc(asAdmin, 'quizResults', 'result_b')));
});
await check('Aluno B NÃO lê o resultado do Aluno A (isolamento nos dois sentidos)', async () => {
  await assertFails(getDoc(doc(asStudentB, 'quizResults', 'result_a')));
});
await check('Aluno A NÃO cria resultado em nome do Aluno B (userId falso)', async () => {
  await assertFails(addDoc(collection(asStudentA, 'quizResults'), { userId: STUDENT_B, score: 10, total: 10 }));
});
await check('Aluno A cria o PRÓPRIO resultado', async () => {
  await assertSucceeds(addDoc(collection(asStudentA, 'quizResults'), { userId: STUDENT_A, score: 7, total: 10 }));
});

// === CONFIG (periods/disciplines/featureFlags) — leitura só autenticada, escrita só admin ===
await check('Visitante anônimo NÃO lê config/periods', async () => {
  await assertFails(getDoc(doc(asAnon, 'config', 'periods')));
});
await check('Aluno autenticado lê config/periods', async () => {
  await assertSucceeds(getDoc(doc(asStudentA, 'config', 'periods')));
});
await check('Aluno NÃO escreve em config/periods', async () => {
  await assertFails(setDoc(doc(asStudentA, 'config', 'periods'), { items: [] }));
});
await check('Admin escreve em config/periods', async () => {
  await assertSucceeds(setDoc(doc(asAdmin, 'config', 'periods'), { items: [] }));
});

// === DISCIPLINES — exceção pública (item 6.16: OSCE público precisa achar título/categoria
// da disciplina sem depender de login) ===
await check('Visitante anônimo LÊ config/disciplines (pública por design, item 6.16)', async () => {
  await assertSucceeds(getDoc(doc(asAnon, 'config', 'disciplines')));
});
await check('Visitante anônimo NÃO escreve em config/disciplines', async () => {
  await assertFails(setDoc(doc(asAnon, 'config', 'disciplines'), { items: [] }));
});
await check('Admin escreve em config/disciplines', async () => {
  await assertSucceeds(setDoc(doc(asAdmin, 'config', 'disciplines'), { items: [] }));
});

// === OSCE STATIONS — público de propósito (item 6.16): os 3 modos rodam sem login ===
await check('Visitante anônimo NÃO lê osceStations; aluno com conta lê', async () => {
  await assertFails(getDoc(doc(asAnon, 'osceStations', 'osce1')));
  await assertSucceeds(getDoc(doc(asStudentA, 'osceStations', 'osce1')));
});
await check('Visitante anônimo NÃO escreve em osceStations', async () => {
  await assertFails(setDoc(doc(asAnon, 'osceStations', 'osce1'), { title: 'Hackeado' }));
});
await check('Aluno NÃO escreve em osceStations (só admin publica conteúdo)', async () => {
  await assertFails(setDoc(doc(asStudentA, 'osceStations', 'osce1'), { title: 'Hackeado' }));
});
await check('Admin escreve em osceStations', async () => {
  await assertSucceeds(setDoc(doc(asAdmin, 'osceStations', 'osce1'), { title: 'Editado' }, { merge: true }));
});

// === QUESTIONS — continua exigindo login (Simulado Teórico não mudou) ===
await check('Visitante anônimo NÃO lê questions', async () => {
  await assertFails(getDoc(doc(asAnon, 'questions', 'q1')));
});
await check('Aluno autenticado lê questions', async () => {
  await assertSucceeds(getDoc(doc(asStudentA, 'questions', 'q1')));
});

// === ÁREAS DE CONHECIMENTO — única leitura pública de config/* (Etapa 6, D6-style) ===
await check('Visitante anônimo LÊ config/areasConhecimento (pública por design)', async () => {
  await assertSucceeds(getDoc(doc(asAnon, 'config', 'areasConhecimento')));
});
await check('Visitante anônimo NÃO escreve em config/areasConhecimento', async () => {
  await assertFails(setDoc(doc(asAnon, 'config', 'areasConhecimento'), { items: [] }));
});
await check('Admin escreve em config/areasConhecimento', async () => {
  await assertSucceeds(setDoc(doc(asAdmin, 'config', 'areasConhecimento'), { items: [] }));
});
await check('Visitante anônimo LÊ config/subareasConhecimento (pública por design)', async () => {
  await assertSucceeds(getDoc(doc(asAnon, 'config', 'subareasConhecimento')));
});
await check('Visitante anônimo NÃO escreve em config/subareasConhecimento', async () => {
  await assertFails(setDoc(doc(asAnon, 'config', 'subareasConhecimento'), { items: [] }));
});
await check('Admin escreve em config/subareasConhecimento', async () => {
  await assertSucceeds(setDoc(doc(asAdmin, 'config', 'subareasConhecimento'), { items: [] }));
});

// === TRAVA DE TIPO DE SIMULADOR — mesma exceção pública (item novo, Etapa 6) ===
await check('Visitante anônimo LÊ config/simulatorAccess (pública por design)', async () => {
  await assertSucceeds(getDoc(doc(asAnon, 'config', 'simulatorAccess')));
});
await check('Visitante anônimo NÃO escreve em config/simulatorAccess', async () => {
  await assertFails(setDoc(doc(asAnon, 'config', 'simulatorAccess'), { 'osce-rpg': false }));
});
await check('Aluno NÃO escreve em config/simulatorAccess', async () => {
  await assertFails(setDoc(doc(asStudentA, 'config', 'simulatorAccess'), { 'osce-rpg': false }));
});
await check('Admin escreve em config/simulatorAccess', async () => {
  await assertSucceeds(setDoc(doc(asAdmin, 'config', 'simulatorAccess'), { 'osce-rpg': false }));
});

// === MATERIALS — aluno cria, não edita nem apaga o de outro (fix desta sessão) ===
await check('Aluno cria um material novo', async () => {
  await assertSucceeds(addDoc(collection(asStudentA, 'materials'), { title: 'Novo', disciplineId: 'hm1', unit: 'N1' }));
});
await check('Aluno NÃO edita material já publicado (nem o próprio)', async () => {
  await assertFails(setDoc(doc(asStudentA, 'materials', 'mat1'), { title: 'Alterado' }, { merge: true }));
});
await check('Aluno NÃO apaga material', async () => {
  await assertFails(deleteDoc(doc(asStudentA, 'materials', 'mat1')));
});
await check('Admin edita e apaga material', async () => {
  await assertSucceeds(setDoc(doc(asAdmin, 'materials', 'mat1'), { title: 'Corrigido' }, { merge: true }));
  await assertSucceeds(deleteDoc(doc(asAdmin, 'materials', 'mat1')));
});

// === PERFIL DE USUÁRIO — cada um só o próprio ===
await check('Aluno A NÃO lê o perfil do Aluno B', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'users', STUDENT_B), { uid: STUDENT_B, role: 'student' });
  });
  await assertFails(getDoc(doc(asStudentA, 'users', STUDENT_B)));
});
await check('Aluno A lê o PRÓPRIO perfil', async () => {
  await assertSucceeds(getDoc(doc(asStudentA, 'users', STUDENT_A)));
});

// === PROGRESSO DE FLASHCARDS (Etapa 6, item 6.3) — subcoleção sob users/{uid}, isolamento
// pela ROTA do documento. Regras não são recursivas: users/{uid} liberado pro dono não cobre
// a subcoleção sozinho, por isso este bloco existe. ===
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', STUDENT_A, 'flashcardProgress', 'sim1'), {
    simulationId: 'sim1',
    cards: { q1: { cardId: 'q1', ease: 2.5, intervalDays: 0, repetitions: 0, lapses: 0, reviews: 0, dueAt: 0 } },
  });
});
await check('Aluno A lê o PRÓPRIO progresso de flashcards', async () => {
  await assertSucceeds(getDoc(doc(asStudentA, 'users', STUDENT_A, 'flashcardProgress', 'sim1')));
});
await check('Aluno A escreve no PRÓPRIO progresso de flashcards', async () => {
  await assertSucceeds(setDoc(doc(asStudentA, 'users', STUDENT_A, 'flashcardProgress', 'sim1'), {
    simulationId: 'sim1', cards: {},
  }));
});
await check('Aluno B NÃO lê o progresso de flashcards do Aluno A', async () => {
  await assertFails(getDoc(doc(asStudentB, 'users', STUDENT_A, 'flashcardProgress', 'sim1')));
});
await check('Aluno B NÃO escreve no progresso de flashcards do Aluno A', async () => {
  await assertFails(setDoc(doc(asStudentB, 'users', STUDENT_A, 'flashcardProgress', 'sim1'), {
    simulationId: 'sim1', cards: {},
  }));
});
await check('Visitante anônimo NÃO lê progresso de flashcards de ninguém', async () => {
  await assertFails(getDoc(doc(asAnon, 'users', STUDENT_A, 'flashcardProgress', 'sim1')));
});

// === TENTATIVA DE SIMULADO EM ANDAMENTO + STATUS DE ACERTO POR QUESTÃO (retomar entre
// dispositivos) — mesmo padrão de subcoleção/isolamento por rota que flashcardProgress. ===
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', STUDENT_A, 'quizAttempts', 'hm1_N1'), {
    disciplineId: 'hm1', unit: 'N1', questionIds: ['q1', 'q2'], answers: {}, startedAt: 0, updatedAt: 0,
  });
  await setDoc(doc(db, 'users', STUDENT_A, 'quizQuestionStatus', 'hm1'), {
    disciplineId: 'hm1', results: { q1: true }, updatedAt: 0,
  });
});
await check('Aluno A lê a PRÓPRIA tentativa de simulado em andamento', async () => {
  await assertSucceeds(getDoc(doc(asStudentA, 'users', STUDENT_A, 'quizAttempts', 'hm1_N1')));
});
await check('Aluno A escreve na PRÓPRIA tentativa de simulado em andamento', async () => {
  await assertSucceeds(setDoc(doc(asStudentA, 'users', STUDENT_A, 'quizAttempts', 'hm1_N1'), {
    disciplineId: 'hm1', unit: 'N1', questionIds: ['q1'], answers: {}, startedAt: 0, updatedAt: 0,
  }));
});
await check('Aluno B NÃO lê a tentativa de simulado em andamento do Aluno A', async () => {
  await assertFails(getDoc(doc(asStudentB, 'users', STUDENT_A, 'quizAttempts', 'hm1_N1')));
});
await check('Aluno B NÃO escreve na tentativa de simulado em andamento do Aluno A', async () => {
  await assertFails(setDoc(doc(asStudentB, 'users', STUDENT_A, 'quizAttempts', 'hm1_N1'), {
    disciplineId: 'hm1', unit: 'N1', questionIds: [], answers: {}, startedAt: 0, updatedAt: 0,
  }));
});
await check('Visitante anônimo NÃO lê tentativa de simulado de ninguém', async () => {
  await assertFails(getDoc(doc(asAnon, 'users', STUDENT_A, 'quizAttempts', 'hm1_N1')));
});
await check('Aluno A lê o PRÓPRIO status de questões respondidas', async () => {
  await assertSucceeds(getDoc(doc(asStudentA, 'users', STUDENT_A, 'quizQuestionStatus', 'hm1')));
});
await check('Aluno A zera o PRÓPRIO status de questões respondidas', async () => {
  await assertSucceeds(deleteDoc(doc(asStudentA, 'users', STUDENT_A, 'quizQuestionStatus', 'hm1')));
});
await check('Aluno B NÃO lê o status de questões respondidas do Aluno A', async () => {
  await assertFails(getDoc(doc(asStudentB, 'users', STUDENT_A, 'quizQuestionStatus', 'hm1')));
});
await check('Aluno B NÃO zera o status de questões respondidas do Aluno A', async () => {
  await assertFails(deleteDoc(doc(asStudentB, 'users', STUDENT_A, 'quizQuestionStatus', 'hm1')));
});

// === TROCA DE PERÍODO PELO PRÓPRIO ALUNO (item 6.20) ===
const periodEntry = (uid, status) => ({
  userId: uid, userName: 'Aluno', userEmail: 'a@x.com',
  currentPeriodId: 'p1', requestedPeriodId: 'p2', status, timestamp: '2026-10-22T00:00:00Z',
});
await check('Aluno A troca o PRÓPRIO período e registra no histórico (batch, como o app faz)', async () => {
  const batch = writeBatch(asStudentA);
  batch.update(doc(asStudentA, 'users', STUDENT_A), { periodId: 'p2' });
  batch.set(doc(collection(asStudentA, 'periodRequests')), periodEntry(STUDENT_A, 'self'));
  await assertSucceeds(batch.commit());
});
await check('Aluno A NÃO registra troca em nome do Aluno B', async () => {
  await assertFails(addDoc(collection(asStudentA, 'periodRequests'), periodEntry(STUDENT_B, 'self')));
});
await check('Aluno A NÃO cria registro já "aprovado"', async () => {
  await assertFails(addDoc(collection(asStudentA, 'periodRequests'), periodEntry(STUDENT_A, 'approved')));
});
await check('Aluno A NÃO lê o histórico de trocas', async () => {
  await assertFails(getDocs(collection(asStudentA, 'periodRequests')));
});
await check('Admin lê o histórico de trocas', async () => {
  await assertSucceeds(getDocs(collection(asAdmin, 'periodRequests')));
});
await check('Aluno B NÃO troca o período do Aluno A', async () => {
  await assertFails(setDoc(doc(asStudentB, 'users', STUDENT_A), { periodId: 'p3' }, { merge: true }));
});

// === BANCO DE PEÇAS 3D (item 6.24) ===
const modelAsset = { name: 'Crânio', url: 'https://x/cranio.glb', sizeBytes: 1, createdAt: 0 };
await check('Admin cadastra peça no banco de peças 3D', async () => {
  await assertSucceeds(setDoc(doc(asAdmin, 'anatomyModels', 'cranio'), modelAsset));
});
await check('Admin lê o banco de peças 3D', async () => {
  await assertSucceeds(getDocs(collection(asAdmin, 'anatomyModels')));
});
await check('Aluno NÃO lê o banco de peças 3D', async () => {
  await assertFails(getDocs(collection(asStudentA, 'anatomyModels')));
});
await check('Aluno NÃO cadastra nem altera peça no banco', async () => {
  await assertFails(setDoc(doc(asStudentA, 'anatomyModels', 'cranio'), { ...modelAsset, name: 'Hackeado' }));
});
await check('Visitante anônimo NÃO lê o banco de peças 3D', async () => {
  await assertFails(getDoc(doc(asAnon, 'anatomyModels', 'cranio')));
});

// === LIMITE DE TROCA DE PERÍODO (item 6.27) — 2 por semestre, contador só sobe junto com a troca ===
// Mesmas contas de utils/academicTerm.ts e utils/aiTrial.ts (o script é .mjs, sem import de TS).
const termNow = () => { const d = new Date(); return `${d.getUTCFullYear()}-${d.getUTCMonth() < 6 ? 1 : 2}`; };
const STUDENT_C = 'student_c_uid';
const STUDENT_D = 'student_d_uid';
const asStudentC = testEnv.authenticatedContext(STUDENT_C).firestore();
const asStudentD = testEnv.authenticatedContext(STUDENT_D).firestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'users', STUDENT_C), { uid: STUDENT_C, role: 'student', periodId: 'p1' });
  await setDoc(doc(db, 'users', STUDENT_D), { uid: STUDENT_D, role: 'student', periodId: 'p1', periodChanges: { term: '2020-1', count: 2 } });
});
const changePeriod = (db, uid, periodId, periodChanges) => {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), periodChanges ? { periodId, periodChanges } : { periodId });
  batch.set(doc(collection(db, 'periodRequests')), { ...periodEntry(uid, 'self'), requestedPeriodId: periodId });
  return batch.commit();
};
await check('Aluno NÃO troca de período sem registrar o contador', async () => {
  await assertFails(changePeriod(asStudentC, STUDENT_C, 'p2'));
});
await check('Aluno NÃO pula o contador (0 → 2)', async () => {
  await assertFails(changePeriod(asStudentC, STUDENT_C, 'p2', { term: termNow(), count: 2 }));
});
await check('1ª troca do semestre (contador 1) passa', async () => {
  await assertSucceeds(changePeriod(asStudentC, STUDENT_C, 'p2', { term: termNow(), count: 1 }));
});
await check('2ª troca do semestre (contador 2) passa', async () => {
  await assertSucceeds(changePeriod(asStudentC, STUDENT_C, 'p3', { term: termNow(), count: 2 }));
});
await check('3ª troca do semestre é bloqueada', async () => {
  await assertFails(changePeriod(asStudentC, STUDENT_C, 'p1', { term: termNow(), count: 3 }));
});
await check('Aluno NÃO zera o próprio contador', async () => {
  await assertFails(updateDoc(doc(asStudentC, 'users', STUDENT_C), { periodChanges: { term: termNow(), count: 0 } }));
});
await check('Aluno NÃO usa semestre antigo para fugir do limite', async () => {
  await assertFails(changePeriod(asStudentC, STUDENT_C, 'p1', { term: '2020-1', count: 1 }));
});
await check('Aluno NÃO se dá acesso extra a outros períodos', async () => {
  await assertFails(updateDoc(doc(asStudentC, 'users', STUDENT_C), { extraPeriodIds: ['p1', 'p2'] }));
});
await check('Aluno NÃO apaga o próprio perfil (zeraria o contador)', async () => {
  await assertFails(deleteDoc(doc(asStudentC, 'users', STUDENT_C)));
});
await check('Aluno continua atualizando o último login', async () => {
  await assertSucceeds(updateDoc(doc(asStudentC, 'users', STUDENT_C), { lastLogin: '2026-12-05T00:00:00Z' }));
});
await check('Contador de semestre anterior não conta: troca volta a começar em 1', async () => {
  await assertSucceeds(changePeriod(asStudentD, STUDENT_D, 'p2', { term: termNow(), count: 1 }));
});
await check('Admin libera uma troca extra (contador volta para 1)', async () => {
  await assertSucceeds(updateDoc(doc(asAdmin, 'users', STUDENT_C), { periodChanges: { term: termNow(), count: 1 } }));
});
await check('Depois da liberação, o aluno troca mais uma vez', async () => {
  await assertSucceeds(changePeriod(asStudentC, STUDENT_C, 'p1', { term: termNow(), count: 2 }));
});
await check('Aluno novo cria o próprio perfil normalmente', async () => {
  await assertSucceeds(setDoc(doc(testEnv.authenticatedContext('novo_uid').firestore(), 'users', 'novo_uid'), {
    uid: 'novo_uid', role: 'student', periodId: 'p1',
  }));
});
await check('Aluno novo NÃO cria o perfil já com acesso extra', async () => {
  await assertFails(setDoc(doc(testEnv.authenticatedContext('novo2_uid').firestore(), 'users', 'novo2_uid'), {
    uid: 'novo2_uid', role: 'student', extraPeriodIds: ['p2'],
  }));
});

// === VIP (item 6.26, Fase 1) ===
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), 'vip', STUDENT_A), { validUntil: new Date(Date.now() + 86_400_000) });
});
await check('Aluno lê o PRÓPRIO status VIP', async () => {
  await assertSucceeds(getDoc(doc(asStudentA, 'vip', STUDENT_A)));
});
await check('Aluno NÃO lê o status VIP de outro', async () => {
  await assertFails(getDoc(doc(asStudentB, 'vip', STUDENT_A)));
});
await check('Aluno NÃO se concede VIP', async () => {
  await assertFails(setDoc(doc(asStudentB, 'vip', STUDENT_B), { validUntil: new Date(2100, 0, 1) }));
});
await check('Aluno VIP NÃO estica a própria validade', async () => {
  await assertFails(updateDoc(doc(asStudentA, 'vip', STUDENT_A), { validUntil: new Date(2100, 0, 1) }));
});
await check('Admin concede VIP', async () => {
  await assertSucceeds(setDoc(doc(asAdmin, 'vip', STUDENT_B), { validUntil: new Date(2100, 0, 1) }));
});
await check('Admin lista os VIPs', async () => {
  await assertSucceeds(getDocs(collection(asAdmin, 'vip')));
});
await check('Visitante anônimo NÃO lê status VIP', async () => {
  await assertFails(getDoc(doc(asAnon, 'vip', STUDENT_A)));
});

// === ÁREA TESTE DA IA — 10 casos por dia, sem login ===
const trialDayNow = () => {
  const d = new Date(Date.now() - 3 * 3_600_000);
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
};
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'config', 'aiTrial'), { stationIds: ['osce_teste'], byMode: { ai: 'osce_teste' } });
});
const startTrial = (db, slotId, sessionId, stationId = 'osce_teste', opts = {}) => {
  const batch = writeBatch(db);
  if (!opts.skipSession) {
    batch.set(doc(db, 'trialSessions', sessionId), { stationId, slot: slotId, createdAt: serverTimestamp() });
  }
  if (!opts.skipSlot) {
    batch.set(doc(db, 'trialSlots', slotId), { day: trialDayNow(), sessionId: opts.slotPointsTo ?? sessionId });
  }
  return batch.commit();
};
await check('Visitante sem login lê qual caso é o de Teste', async () => {
  await assertSucceeds(getDoc(doc(asAnon, 'config', 'aiTrial')));
});
await check('Visitante sem login NÃO marca caso de Teste', async () => {
  await assertFails(setDoc(doc(asAnon, 'config', 'aiTrial'), { stationIds: ['qualquer'] }));
});
await check('Aluno NÃO marca caso de Teste', async () => {
  await assertFails(setDoc(doc(asStudentA, 'config', 'aiTrial'), { stationIds: ['qualquer'] }));
});
await check('Visitante sem login inicia um caso de Teste (vaga 1 do dia)', async () => {
  await assertSucceeds(startTrial(asAnon, `${trialDayNow()}_1`, 'sessao_1'));
});
await check('Vaga já usada NÃO é ocupada de novo', async () => {
  await assertFails(startTrial(asAnon, `${trialDayNow()}_1`, 'sessao_1b'));
});
await check('11ª vaga do dia NÃO existe', async () => {
  await assertFails(startTrial(asAnon, `${trialDayNow()}_11`, 'sessao_11'));
});
await check('Vaga de outro dia NÃO é aceita', async () => {
  await assertFails(startTrial(asAnon, '2020-1-1_2', 'sessao_velha'));
});
await check('Sessão para estação que NÃO é de Teste é bloqueada', async () => {
  await assertFails(startTrial(asAnon, `${trialDayNow()}_2`, 'sessao_2', 'osce1'));
});
await check('Sessão sem ocupar vaga é bloqueada', async () => {
  await assertFails(startTrial(asAnon, `${trialDayNow()}_2`, 'sessao_2', 'osce_teste', { skipSlot: true }));
});
await check('Vaga sem sessão é bloqueada', async () => {
  await assertFails(startTrial(asAnon, `${trialDayNow()}_2`, 'sessao_2', 'osce_teste', { skipSession: true }));
});
await check('Vaga apontando para outra sessão é bloqueada', async () => {
  await assertFails(startTrial(asAnon, `${trialDayNow()}_2`, 'sessao_2', 'osce_teste', { slotPointsTo: 'sessao_1' }));
});
await check('Sessão com hora inventada pelo cliente é bloqueada', async () => {
  const batch = writeBatch(asAnon);
  const slot = `${trialDayNow()}_2`;
  batch.set(doc(asAnon, 'trialSessions', 'sessao_hora'), { stationId: 'osce_teste', slot, createdAt: new Date(2100, 0, 1) });
  batch.set(doc(asAnon, 'trialSlots', slot), { day: trialDayNow(), sessionId: 'sessao_hora' });
  await assertFails(batch.commit());
});
await check('Aluno logado (não VIP) também inicia caso de Teste', async () => {
  await assertSucceeds(startTrial(asStudentB, `${trialDayNow()}_2`, 'sessao_2'));
});
await check('Vagas do dia e sessões são legíveis sem login (contagem na tela e conferência no servidor)', async () => {
  await assertSucceeds(getDocs(collection(asAnon, 'trialSlots')));
  await assertSucceeds(getDoc(doc(asAnon, 'trialSessions', 'sessao_1')));
});
await check('Sessão de Teste NÃO pode ser reescrita (ex.: renovar a hora)', async () => {
  await assertFails(updateDoc(doc(asAnon, 'trialSessions', 'sessao_1'), { createdAt: serverTimestamp() }));
});
await check('Vaga NÃO pode ser apagada para liberar o limite', async () => {
  await assertFails(deleteDoc(doc(asAnon, 'trialSlots', `${trialDayNow()}_1`)));
});

// === ROTEIROS DE ANATOMIA DO ALUNO (item 6.26, Fase 2) — só VIP cria/edita, dono lê o seu ===
// STUDENT_A é VIP válido (semeado acima); STUDENT_C não é VIP; STUDENT_E é VIP vencido.
const STUDENT_E = 'student_e_uid';
const asStudentE = testEnv.authenticatedContext(STUDENT_E).firestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'vip', STUDENT_E), { validUntil: new Date(Date.now() - 86_400_000) });
  await setDoc(doc(db, 'roteiros', 'rot_e'), { ownerId: STUDENT_E, title: 'Antigo', sections: [] });
});
const roteiro = (ownerId) => ({ ownerId, title: 'Membro inferior', hintTypes: ['Origem', 'Inserção', 'Ação'], sections: [] });
const secao = (ownerId) => ({ ownerId, title: 'Pelve', order: 0, items: [] });
const imagem = (ownerId, path = `roteiros/${ownerId}/foto1.webp`) => ({
  ownerId, storagePath: path, width: 1600, height: 1200, sizeBytes: 300000, hash: 'abc', label: 'Pelve', createdAt: 0,
});

await check('VIP cria o próprio roteiro', async () => {
  await assertSucceeds(setDoc(doc(asStudentA, 'roteiros', 'rot_a'), roteiro(STUDENT_A)));
});
await check('VIP cria seção no próprio roteiro', async () => {
  await assertSucceeds(setDoc(doc(asStudentA, 'roteiros', 'rot_a', 'secoes', 'pelve'), secao(STUDENT_A)));
});
await check('VIP edita a própria seção', async () => {
  await assertSucceeds(setDoc(doc(asStudentA, 'roteiros', 'rot_a', 'secoes', 'pelve'), { ...secao(STUDENT_A), title: 'Pelve e quadril' }));
});
await check('VIP lista os próprios roteiros (query filtrada por dono)', async () => {
  await assertSucceeds(getDocs(query(collection(asStudentA, 'roteiros'), where('ownerId', '==', STUDENT_A))));
});
await check('Lista de roteiros SEM filtro por dono é recusada', async () => {
  await assertFails(getDocs(collection(asStudentA, 'roteiros')));
});
await check('Aluno comum NÃO cria roteiro', async () => {
  await assertFails(setDoc(doc(asStudentC, 'roteiros', 'rot_c'), roteiro(STUDENT_C)));
});
await check('VIP NÃO cria roteiro em nome de outro', async () => {
  await assertFails(setDoc(doc(asStudentA, 'roteiros', 'rot_falso'), roteiro(STUDENT_C)));
});
await check('Outro aluno NÃO lê roteiro alheio', async () => {
  await assertFails(getDoc(doc(asStudentB, 'roteiros', 'rot_a')));
});
await check('Outro aluno NÃO lê seção alheia', async () => {
  await assertFails(getDoc(doc(asStudentB, 'roteiros', 'rot_a', 'secoes', 'pelve')));
});
await check('Visitante anônimo NÃO lê roteiro', async () => {
  await assertFails(getDoc(doc(asAnon, 'roteiros', 'rot_a')));
});
await check('VIP NÃO "toma" o roteiro de outro trocando o dono', async () => {
  await assertFails(setDoc(doc(asStudentA, 'roteiros', 'rot_e'), roteiro(STUDENT_A)));
});
await check('VIP vencido ainda LÊ o próprio roteiro', async () => {
  await assertSucceeds(getDoc(doc(asStudentE, 'roteiros', 'rot_e')));
});
await check('VIP vencido NÃO edita o roteiro', async () => {
  await assertFails(setDoc(doc(asStudentE, 'roteiros', 'rot_e'), { ...roteiro(STUDENT_E), title: 'Novo' }));
});
await check('VIP vencido apaga o próprio roteiro', async () => {
  await assertSucceeds(deleteDoc(doc(asStudentE, 'roteiros', 'rot_e')));
});
await check('VIP registra imagem na própria pasta do Storage', async () => {
  await assertSucceeds(setDoc(doc(asStudentA, 'roteiroImagens', 'img_a'), imagem(STUDENT_A)));
});
await check('VIP NÃO registra imagem apontando para a pasta de outro', async () => {
  await assertFails(setDoc(doc(asStudentA, 'roteiroImagens', 'img_x'), imagem(STUDENT_A, `roteiros/${STUDENT_B}/foto.webp`)));
});
await check('VIP renomeia a própria imagem sem trocar o arquivo', async () => {
  await assertSucceeds(updateDoc(doc(asStudentA, 'roteiroImagens', 'img_a'), { label: 'Quadril' }));
});
await check('VIP NÃO troca o arquivo de uma imagem registrada', async () => {
  await assertFails(updateDoc(doc(asStudentA, 'roteiroImagens', 'img_a'), { storagePath: `roteiros/${STUDENT_A}/outra.webp` }));
});
await check('VIP lista o próprio banco de imagens (query filtrada)', async () => {
  await assertSucceeds(getDocs(query(collection(asStudentA, 'roteiroImagens'), where('ownerId', '==', STUDENT_A))));
});
await check('Aluno comum NÃO lê imagem alheia (VIP lê por id desde a Fase 4)', async () => {
  await assertFails(getDoc(doc(asStudentC, 'roteiroImagens', 'img_a')));
});
await check('Admin cria roteiro (para montar modelos e testar)', async () => {
  await assertSucceeds(setDoc(doc(asAdmin, 'roteiros', 'rot_admin'), roteiro(ADMIN_UID)));
});

// === ROTEIROS — FASE 4: turma, referências de foto, banco público, modelos ===
// F e G: VIP do período p1; H: VIP do p2; C: p1 sem VIP; E: VIP vencido.
const STUDENT_F = 'student_f_uid';
const STUDENT_G = 'student_g_uid';
const STUDENT_H = 'student_h_uid';
const asStudentF = testEnv.authenticatedContext(STUDENT_F).firestore();
const asStudentG = testEnv.authenticatedContext(STUDENT_G).firestore();
const asStudentH = testEnv.authenticatedContext(STUDENT_H).firestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const future = new Date(Date.now() + 86_400_000);
  for (const [uid, periodId] of [[STUDENT_F, 'p1'], [STUDENT_G, 'p1'], [STUDENT_H, 'p2']]) {
    await setDoc(doc(db, 'users', uid), { uid, role: 'student', periodId });
    await setDoc(doc(db, 'vip', uid), { validUntil: future });
  }
  await setDoc(doc(db, 'users', STUDENT_E), { uid: STUDENT_E, role: 'student', periodId: 'p1' });
  await setDoc(doc(db, 'roteiros', 'rot_f'), { ...roteiro(STUDENT_F) });
  await setDoc(doc(db, 'roteiros', 'rot_f', 'secoes', 's1'), secao(STUDENT_F));
  await setDoc(doc(db, 'roteiroImagens', 'img_f'), imagem(STUDENT_F));
  await setDoc(doc(db, 'roteiroImagens', 'img_h'), imagem(STUDENT_H));
});
const shareAs = (db, period) => updateDoc(doc(db, 'roteiros', 'rot_f'), { sharedPeriodId: period });

await check('Turma: roteiro NÃO compartilhado não é lido pelo colega do mesmo período', async () => {
  await assertFails(getDoc(doc(asStudentG, 'roteiros', 'rot_f')));
});
await check('Turma: dono NÃO compartilha com período que não é o dele', async () => {
  await assertFails(shareAs(asStudentF, 'p2'));
});
await check('Turma: dono compartilha com o próprio período', async () => {
  await assertSucceeds(shareAs(asStudentF, 'p1'));
});
await check('Turma: VIP do mesmo período lê o roteiro e as seções', async () => {
  await assertSucceeds(getDoc(doc(asStudentG, 'roteiros', 'rot_f')));
  await assertSucceeds(getDocs(query(collection(asStudentG, 'roteiros', 'rot_f', 'secoes'), where('ownerId', '==', STUDENT_F))));
});
await check('Turma: VIP do mesmo período lista os compartilhados da turma', async () => {
  await assertSucceeds(getDocs(query(collection(asStudentG, 'roteiros'), where('sharedPeriodId', '==', 'p1'))));
});
await check('Turma: lista de compartilhados de OUTRO período é recusada', async () => {
  await assertFails(getDocs(query(collection(asStudentG, 'roteiros'), where('sharedPeriodId', '==', 'p2'))));
});
await check('Turma: admin (sem VIP) do mesmo período lista e lê', async () => {
  await testEnv.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'users', ADMIN_UID), { uid: ADMIN_UID, periodId: 'p1' }));
  await assertSucceeds(getDocs(query(collection(asAdmin, 'roteiros'), where('sharedPeriodId', '==', 'p1'))));
  await assertSucceeds(getDoc(doc(asAdmin, 'roteiros', 'rot_f', 'secoes', 's1')));
});
await check('Turma: VIP de outro período NÃO lê', async () => {
  await assertFails(getDoc(doc(asStudentH, 'roteiros', 'rot_f')));
  await assertFails(getDoc(doc(asStudentH, 'roteiros', 'rot_f', 'secoes', 's1')));
});
await check('Turma: aluno comum do mesmo período NÃO lê (só VIP)', async () => {
  await assertFails(getDoc(doc(asStudentC, 'roteiros', 'rot_f')));
});
await check('Turma: VIP vencido do mesmo período NÃO lê', async () => {
  await assertFails(getDoc(doc(asStudentE, 'roteiros', 'rot_f')));
});
await check('Turma: colega NÃO edita o roteiro compartilhado', async () => {
  await assertFails(updateDoc(doc(asStudentG, 'roteiros', 'rot_f'), { title: 'Meu agora' }));
  await assertFails(setDoc(doc(asStudentG, 'roteiros', 'rot_f', 'secoes', 's1'), secao(STUDENT_G)));
});
await check('Turma: dono que trocou de período continua editando (mantém o valor antigo)', async () => {
  await testEnv.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'users', STUDENT_F), { periodId: 'p2' }));
  await assertSucceeds(updateDoc(doc(asStudentF, 'roteiros', 'rot_f'), { title: 'Renomeado' }));
  await testEnv.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'users', STUDENT_F), { periodId: 'p1' }));
});

await check('Foto: qualquer VIP lê o registro de foto por id (como o Storage)', async () => {
  await assertSucceeds(getDoc(doc(asStudentG, 'roteiroImagens', 'img_f')));
});
await check('Foto: aluno comum NÃO lê registro de foto alheio', async () => {
  await assertFails(getDoc(doc(asStudentC, 'roteiroImagens', 'img_f')));
});
const referencia = (ownerId, source, fileOwnerId) => ({
  ...imagem(ownerId, `roteiros/${fileOwnerId}/foto1.webp`), sourceImageId: source, fileOwnerId,
});
await check('Foto: VIP cria referência a foto existente (sem copiar o arquivo)', async () => {
  await assertSucceeds(setDoc(doc(asStudentG, 'roteiroImagens', 'ref_g'), referencia(STUDENT_G, 'img_f', STUDENT_F)));
});
await check('Foto: referência com caminho diferente do registro de origem é recusada', async () => {
  await assertFails(setDoc(doc(asStudentG, 'roteiroImagens', 'ref_x'), {
    ...referencia(STUDENT_G, 'img_f', STUDENT_F), storagePath: `roteiros/${STUDENT_F}/outra.webp`,
  }));
});
await check('Foto: referência a registro inexistente é recusada', async () => {
  await assertFails(setDoc(doc(asStudentG, 'roteiroImagens', 'ref_y'), referencia(STUDENT_G, 'nao_existe', STUDENT_F)));
});
await check('Foto: foto própria NÃO pode vir marcada como referência falsa', async () => {
  await assertFails(setDoc(doc(asStudentG, 'roteiroImagens', 'ref_z'), { ...imagem(STUDENT_G), fileOwnerId: STUDENT_F }));
});
await check('Foto: aluno comum NÃO cria referência', async () => {
  await assertFails(setDoc(doc(asStudentC, 'roteiroImagens', 'ref_c'), referencia(STUDENT_C, 'img_f', STUDENT_F)));
});
await check('Foto: dono do arquivo lista quem usa a foto dele', async () => {
  await assertSucceeds(getDocs(query(collection(asStudentF, 'roteiroImagens'), where('fileOwnerId', '==', STUDENT_F))));
});
await check('Foto: referência NÃO troca de arquivo depois de criada', async () => {
  await assertFails(updateDoc(doc(asStudentG, 'roteiroImagens', 'ref_g'), { fileOwnerId: STUDENT_H }));
});

const entrada = (ownerId, imageId, extra = {}) => ({
  ownerId, imageId, storagePath: `roteiros/${ownerId}/foto1.webp`, width: 1600, height: 1200,
  answer: 'Acetábulo', roteiroId: 'rot_f', roteiroTitle: 'Membro inferior', sectionTitle: 'Pelve', createdAt: 0, ...extra,
});
await check('Banco público: VIP compartilha foto própria', async () => {
  await assertSucceeds(setDoc(doc(asStudentF, 'roteiroBanco', 'img_f_item1'), entrada(STUDENT_F, 'img_f')));
});
await check('Banco público: NÃO compartilha foto de outro aluno (referência)', async () => {
  await assertFails(setDoc(doc(asStudentG, 'roteiroBanco', 'ref_g_item1'), { ...entrada(STUDENT_G, 'ref_g'), storagePath: `roteiros/${STUDENT_F}/foto1.webp` }));
});
await check('Banco público: NÃO publica foto alheia em nome próprio', async () => {
  await assertFails(setDoc(doc(asStudentG, 'roteiroBanco', 'img_h_x'), { ...entrada(STUDENT_G, 'img_h') }));
});
await check('Banco público: aceita área, período e UC (opcionais)', async () => {
  await assertSucceeds(setDoc(doc(asStudentF, 'roteiroBanco', 'img_f_item3'), entrada(STUDENT_F, 'img_f', { area: 'histologia', periodId: 'p1', disciplineId: 'uc9' })));
});
await check('Banco público: campo extra é recusado', async () => {
  await assertFails(setDoc(doc(asStudentF, 'roteiroBanco', 'img_f_item2'), entrada(STUDENT_F, 'img_f', { marks: [] })));
});
await check('Banco público: VIP de qualquer período lê; aluno comum NÃO', async () => {
  await assertSucceeds(getDocs(collection(asStudentH, 'roteiroBanco')));
  await assertFails(getDocs(collection(asStudentC, 'roteiroBanco')));
});
await check('Banco público: outro VIP NÃO remove; admin remove', async () => {
  await assertFails(deleteDoc(doc(asStudentG, 'roteiroBanco', 'img_f_item1')));
  await assertSucceeds(deleteDoc(doc(asAdmin, 'roteiroBanco', 'img_f_item1')));
});

await check('Modelos: só admin publica', async () => {
  await assertFails(setDoc(doc(asStudentF, 'roteiroModelos', 'm1'), { title: 'Pelve', sections: [] }));
  await assertSucceeds(setDoc(doc(asAdmin, 'roteiroModelos', 'm1'), { title: 'Pelve', sections: [] }));
});
await check('Modelos: VIP lê; aluno comum e visitante NÃO', async () => {
  await assertSucceeds(getDocs(collection(asStudentF, 'roteiroModelos')));
  await assertFails(getDocs(collection(asStudentC, 'roteiroModelos')));
  await assertFails(getDocs(collection(asAnon, 'roteiroModelos')));
});

// === IA DOS ROTEIROS — FASE 6: teto mensal e cache de dicas ===
const monthNow = () => new Date().toISOString().slice(0, 7);
const usageRef = (db, uid, month = monthNow()) => doc(db, 'aiUsage', `${uid}_${month}`);
await check('Cota de IA: primeiro uso do mês cria com 1', async () => {
  await assertSucceeds(setDoc(usageRef(asStudentF, STUDENT_F), { count: 1 }));
});
await check('Cota de IA: soma de 1 em 1 (increment)', async () => {
  await assertSucceeds(updateDoc(usageRef(asStudentF, STUDENT_F), { count: increment(1) }));
});
await check('Cota de IA: NÃO volta o contador nem pula', async () => {
  await assertFails(updateDoc(usageRef(asStudentF, STUDENT_F), { count: 0 }));
  await assertFails(updateDoc(usageRef(asStudentF, STUDENT_F), { count: 10 }));
});
await check('Cota de IA: NÃO apaga para zerar (só admin)', async () => {
  await assertFails(deleteDoc(usageRef(asStudentF, STUDENT_F)));
});
await check('Cota de IA: NÃO cria já com saldo gasto baixo/alto nem em outro mês', async () => {
  await assertFails(setDoc(usageRef(asStudentG, STUDENT_G), { count: 0 }));
  await assertFails(setDoc(usageRef(asStudentG, STUDENT_G, '2020-01'), { count: 1 }));
});
await check('Cota de IA: NÃO mexe no contador de outro aluno', async () => {
  await assertFails(updateDoc(usageRef(asStudentG, STUDENT_F), { count: increment(1) }));
  await assertFails(getDoc(usageRef(asStudentG, STUDENT_F)));
});
await check('Cota de IA: para no teto (100)', async () => {
  await testEnv.withSecurityRulesDisabled((ctx) => setDoc(usageRef(ctx.firestore(), STUDENT_H), { count: 100 }));
  await assertFails(updateDoc(usageRef(asStudentH, STUDENT_H), { count: increment(1) }));
  await assertSucceeds(getDoc(usageRef(asStudentH, STUDENT_H)));
});
await check('Cota de IA: admin zera', async () => {
  await assertSucceeds(deleteDoc(usageRef(asAdmin, STUDENT_H)));
});

const dica = (uid, extra = {}) => ({
  answer: 'Fêmur', question: 'Qual osso?', createdBy: uid, createdAt: 0,
  hints: [{ type: 'Localização', text: 'Coxa' }, { type: 'Relações', text: 'x' }, { type: 'Função', text: 'y' }], ...extra,
});
await check('Cache de dicas: VIP cria e lê', async () => {
  await assertSucceeds(setDoc(doc(asStudentF, 'roteiroDicasCache', 'k1'), dica(STUDENT_F)));
  await assertSucceeds(getDoc(doc(asStudentG, 'roteiroDicasCache', 'k1')));
});
await check('Cache de dicas: NÃO reescreve entrada existente', async () => {
  await assertFails(setDoc(doc(asStudentG, 'roteiroDicasCache', 'k1'), dica(STUDENT_G)));
});
await check('Cache de dicas: NÃO cria em nome de outro nem com campo extra', async () => {
  await assertFails(setDoc(doc(asStudentG, 'roteiroDicasCache', 'k2'), dica(STUDENT_F)));
  await assertFails(setDoc(doc(asStudentG, 'roteiroDicasCache', 'k3'), dica(STUDENT_G, { extra: 1 })));
});
await check('Cache de dicas: aluno comum NÃO lê nem cria; admin apaga', async () => {
  await assertFails(getDoc(doc(asStudentC, 'roteiroDicasCache', 'k1')));
  await assertFails(setDoc(doc(asStudentC, 'roteiroDicasCache', 'k4'), dica(STUDENT_C)));
  await assertSucceeds(deleteDoc(doc(asAdmin, 'roteiroDicasCache', 'k1')));
});

// === PLANTÃO VIRTUAL DO ALUNO: limite mensal e custo por atendimento ===
const plantaoUsageRef = (db, uid, month = monthNow()) => doc(db, 'plantaoUsage', `${uid}_${month}`);
const attRef = (db, uid, n, month = monthNow()) => doc(db, 'plantaoAttendances', `${uid}_${month}_${n}`);
const att = (uid, n, extra = {}) => ({ uid, caseId: 'ubs-has-sem-adesao', month: monthNow(), n, costMicroUsd: 0, status: 'open', ...extra });
const startAtt = (db, uid, n, opts = {}) => {
  const b = writeBatch(db);
  if (opts.usage !== false) {
    if (n === 1) b.set(plantaoUsageRef(db, uid), { count: 1 });
    else b.update(plantaoUsageRef(db, uid), { count: increment(1) });
  }
  b.set(attRef(db, uid, opts.idN ?? n), att(uid, n, opts.extra));
  return b.commit();
};
await check('Plantão: VIP abre o 1º atendimento do mês (gasta 1 da cota)', async () => {
  await assertSucceeds(startAtt(asStudentF, STUDENT_F, 1));
  await assertSucceeds(getDoc(attRef(asStudentF, STUDENT_F, 1)));
});
await check('Plantão: NÃO abre atendimento sem gastar a cota', async () => {
  await assertFails(startAtt(asStudentF, STUDENT_F, 2, { usage: false }));
});
await check('Plantão: NÃO abre com número trocado, custo inicial ou em nome de outro', async () => {
  await assertFails(startAtt(asStudentF, STUDENT_F, 3));
  await assertFails(startAtt(asStudentF, STUDENT_F, 2, { idN: 5 }));
  await assertFails(startAtt(asStudentF, STUDENT_F, 2, { extra: { costMicroUsd: 5 } }));
  await assertFails(startAtt(asStudentF, STUDENT_F, 2, { extra: { uid: STUDENT_G } }));
});
await check('Plantão: aluno sem VIP NÃO abre atendimento', async () => {
  await assertFails(startAtt(asStudentC, STUDENT_C, 1));
});
await check('Plantão: custo só sobe; atendimento fechado não muda mais', async () => {
  await assertSucceeds(updateDoc(attRef(asStudentF, STUDENT_F, 1), { costMicroUsd: 1000 }));
  await assertFails(updateDoc(attRef(asStudentF, STUDENT_F, 1), { costMicroUsd: 10 }));
  await assertFails(updateDoc(attRef(asStudentF, STUDENT_F, 1), { caseId: 'outro' }));
  await assertSucceeds(updateDoc(attRef(asStudentF, STUDENT_F, 1), { costMicroUsd: increment(500), status: 'done' }));
  await assertFails(updateDoc(attRef(asStudentF, STUDENT_F, 1), { status: 'open' }));
});
await check('Plantão: colega NÃO lê nem mexe no atendimento/cota de outro', async () => {
  await assertFails(getDoc(attRef(asStudentG, STUDENT_F, 1)));
  await assertFails(getDoc(plantaoUsageRef(asStudentG, STUDENT_F)));
  await assertFails(updateDoc(attRef(asStudentG, STUDENT_F, 1), { costMicroUsd: 99999 }));
});
await check('Plantão: cota NÃO volta nem é apagada pelo aluno', async () => {
  await assertFails(updateDoc(plantaoUsageRef(asStudentF, STUDENT_F), { count: 0 }));
  await assertFails(deleteDoc(plantaoUsageRef(asStudentF, STUDENT_F)));
});
await check('Plantão: para no limite padrão (10)', async () => {
  await testEnv.withSecurityRulesDisabled((ctx) => setDoc(plantaoUsageRef(ctx.firestore(), STUDENT_H), { count: 10 }));
  await assertFails(startAtt(asStudentH, STUDENT_H, 11));
});
await check('Plantão: limite muda pelo admin (config/plantao), aluno não muda', async () => {
  await assertFails(setDoc(doc(asStudentH, 'config', 'plantao'), { monthlyLimit: 99 }));
  await assertSucceeds(setDoc(doc(asAdmin, 'config', 'plantao'), { monthlyLimit: 12 }));
  await assertSucceeds(startAtt(asStudentH, STUDENT_H, 11));
  await assertSucceeds(setDoc(doc(asAdmin, 'config', 'plantao'), { monthlyLimit: 2 }));
  await assertFails(startAtt(asStudentG, STUDENT_G, 1, {}).then(() => startAtt(asStudentG, STUDENT_G, 2)).then(() => startAtt(asStudentG, STUDENT_G, 3)));
  await assertSucceeds(getDoc(attRef(asStudentG, STUDENT_G, 2)));
});
await check('Plantão: admin zera a cota', async () => {
  await assertSucceeds(deleteDoc(plantaoUsageRef(asAdmin, STUDENT_H)));
  await assertSucceeds(getDoc(attRef(asAdmin, STUDENT_F, 1)));
});

// === BANCO DE QUESTÕES VIP ===
const BANK_VIP = 'bank_vip_uid';
const BANK_EXPIRED = 'bank_expired_uid';
const asBankVip = testEnv.authenticatedContext(BANK_VIP).firestore();
const asNeverVip = testEnv.authenticatedContext('never_vip_uid').firestore();
const asBankExpired = testEnv.authenticatedContext(BANK_EXPIRED).firestore();
await testEnv.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const days = (n) => new Date(Date.now() + n * 86_400_000);
  await setDoc(doc(db, 'vip', BANK_VIP), { validUntil: days(10) });
  await setDoc(doc(db, 'vip', BANK_EXPIRED), { validUntil: days(-1) });
  await setDoc(doc(db, 'bankQuestions', 'pub'), { status: 'published', q: 'x' });
  await setDoc(doc(db, 'bankQuestions', 'draft'), { status: 'draft', q: 'x' });
  await setDoc(doc(db, 'bankQuestions', 'susp'), { status: 'suspended', q: 'x' });
  await setDoc(doc(db, 'bankIndex', 'current'), { entries: { pub: '1|clinica|clinica-cardiologia|exam|2|IAM' } });
  await setDoc(doc(db, 'bankProgress', BANK_EXPIRED), { answers: { pub: '1|1|1|1|s' } });
});
await check('Banco: VIP lê o índice e a questão publicada', async () => {
  await assertSucceeds(getDoc(doc(asBankVip, 'bankIndex', 'current')));
  await assertSucceeds(getDoc(doc(asBankVip, 'bankQuestions', 'pub')));
});
await check('Banco: VIP NÃO lê rascunho nem suspensa, NÃO lista e NÃO escreve', async () => {
  await assertFails(getDoc(doc(asBankVip, 'bankQuestions', 'draft')));
  await assertFails(getDoc(doc(asBankVip, 'bankQuestions', 'susp')));
  await assertFails(getDocs(collection(asBankVip, 'bankQuestions')));
  await assertFails(getDocs(query(collection(asBankVip, 'bankQuestions'), where('status', '==', 'published'))));
  await assertFails(setDoc(doc(asBankVip, 'bankQuestions', 'pub'), { status: 'published' }));
  await assertFails(setDoc(doc(asBankVip, 'bankIndex', 'current'), { entries: {} }));
});
await check('Banco: visitante, aluno comum e VIP vencido NÃO leem', async () => {
  for (const db of [asAnon, asNeverVip, asBankExpired]) {
    await assertFails(getDoc(doc(db, 'bankQuestions', 'pub')));
    await assertFails(getDoc(doc(db, 'bankIndex', 'current')));
  }
});
await check('Banco: admin lista, grava e apaga', async () => {
  await assertSucceeds(getDocs(collection(asAdmin, 'bankQuestions')));
  await assertSucceeds(setDoc(doc(asAdmin, 'bankQuestions', 'nova'), { status: 'draft' }));
  await assertSucceeds(deleteDoc(doc(asAdmin, 'bankQuestions', 'nova')));
  await assertSucceeds(setDoc(doc(asAdmin, 'bankIndex', 'current'), { entries: { n: 'x' } }, { merge: true }));
});
await check('Banco: progresso é só do dono, e só VIP ativo grava', async () => {
  const mine = (db, uid) => doc(db, 'bankProgress', uid);
  await assertSucceeds(getDoc(mine(asBankVip, BANK_VIP)));
  await assertSucceeds(setDoc(mine(asBankVip, BANK_VIP), { answers: { pub: '1|1|0|0|g' } }, { merge: true }));
  await assertFails(setDoc(mine(asBankVip, BANK_VIP), { vip: true }, { merge: true }));
  await assertFails(getDoc(mine(asStudentA, BANK_VIP)));
  await assertFails(setDoc(mine(asBankVip, BANK_EXPIRED), { answers: {} }));
  await assertSucceeds(getDoc(mine(asBankExpired, BANK_EXPIRED)));
  await assertFails(setDoc(mine(asBankExpired, BANK_EXPIRED), { answers: {} }, { merge: true }));
  await assertSucceeds(deleteDoc(mine(asBankExpired, BANK_EXPIRED)));
});

// === AVISOS DE ERRO ===
const reportBy = (uid, itemId, extra = {}) => ({
  userId: uid, source: 'discipline', itemId, itemText: 'Enunciado', reason: 'answer', comment: '', status: 'open', createdAt: Date.now(), ...extra,
});
const reportRef = (db, uid, itemId) => doc(db, 'questionReports', `${uid}_${itemId}`);
await check('Aviso de erro: aluno envia um por questão e lê o próprio', async () => {
  await assertSucceeds(getDoc(reportRef(asStudentA, STUDENT_A, 'q1')));
  await assertSucceeds(setDoc(reportRef(asStudentA, STUDENT_A, 'q1'), reportBy(STUDENT_A, 'q1')));
  await assertSucceeds(setDoc(reportRef(asStudentA, STUDENT_A, 'q2'), reportBy(STUDENT_A, 'q2', { source: 'osce', disciplineId: 'hm1' })));
  await assertFails(setDoc(reportRef(asStudentA, STUDENT_A, 'q1'), reportBy(STUDENT_A, 'q1', { comment: 'de novo' })));
});
await check('Aviso de erro: NÃO em nome de outro, sem conta, já resolvido, com campo extra ou texto enorme', async () => {
  await assertFails(setDoc(reportRef(asStudentB, STUDENT_A, 'q3'), reportBy(STUDENT_A, 'q3')));
  await assertFails(setDoc(reportRef(asAnon, 'x', 'q3'), reportBy('x', 'q3')));
  await assertFails(setDoc(reportRef(asStudentB, STUDENT_B, 'q3'), reportBy(STUDENT_B, 'outra')));
  await assertFails(setDoc(reportRef(asStudentB, STUDENT_B, 'q3'), reportBy(STUDENT_B, 'q3', { status: 'resolved' })));
  await assertFails(setDoc(reportRef(asStudentB, STUDENT_B, 'q3'), reportBy(STUDENT_B, 'q3', { extra: 1 })));
  await assertFails(setDoc(reportRef(asStudentB, STUDENT_B, 'q3'), reportBy(STUDENT_B, 'q3', { comment: 'x'.repeat(1001) })));
});
await check('Aviso de erro: colega NÃO lê nem lista; admin lista e resolve', async () => {
  await assertFails(getDoc(reportRef(asStudentB, STUDENT_A, 'q1')));
  await assertFails(getDocs(collection(asStudentA, 'questionReports')));
  await assertSucceeds(getDocs(collection(asAdmin, 'questionReports')));
  await assertSucceeds(updateDoc(reportRef(asAdmin, STUDENT_A, 'q1'), { status: 'resolved' }));
});

await testEnv.cleanup();

console.log(`\n${failures === 0 ? '✅ Todos os testes passaram' : `❌ ${failures} teste(s) falharam`}`);
process.exit(failures === 0 ? 0 : 1);
