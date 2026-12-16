import type { FirestoreFields } from './aiAccess.js';
import { monthKeyUtc } from './roteiroAi.js';
import { estimateCostUsd, USD_TO_BRL, type TokenUsage } from '../../utils/aiModels.js';

// Plantão Virtual para o aluno VIP (pedido do usuário em 2026-12-16): limite mensal de atendimentos
// e teto de custo por atendimento, conferidos no SERVIDOR. Sem credencial de serviço: tudo no
// Firestore vai com o token do próprio aluno, e quem garante o limite mensal é a Security Rule de
// plantaoUsage/plantaoAttendances (firestore.rules). O teto por atendimento é igual ao da tela do
// admin (utils/freeSim.ts): R$ 1,00 com o feedback incluído.

export const DEFAULT_MONTHLY_LIMIT = 10; // igual a plantaoLimit() em firestore.rules
export const BUDGET_BRL = 1;
export const FEEDBACK_RESERVE_BRL = 0.35;

const brlToMicroUsd = (brl: number) => Math.round((brl / USD_TO_BRL) * 1_000_000);
// Falas, exames com IA e ajudas param aqui; o feedback ainda pode usar a reserva até o teto.
export const TURN_CAP_MICRO_USD = brlToMicroUsd(BUDGET_BRL - FEEDBACK_RESERVE_BRL);
export const FEEDBACK_CAP_MICRO_USD = brlToMicroUsd(BUDGET_BRL);

export const costMicroUsd = (modelId: string, usage: TokenUsage): number => Math.ceil(estimateCostUsd(modelId, usage) * 1_000_000);

export const usagePath = (uid: string, ms: number) => `plantaoUsage/${uid}_${monthKeyUtc(ms)}`;
export const attendanceId = (uid: string, ms: number, n: number) => `${uid}_${monthKeyUtc(ms)}_${n}`;

const ATTENDANCE_ID = /^[A-Za-z0-9]{1,128}_[0-9]{4}-[0-9]{2}_[0-9]{1,3}$/;
export const isAttendanceIdOf = (id: unknown, uid: string): id is string =>
  typeof id === 'string' && ATTENDANCE_ID.test(id) && id.startsWith(`${uid}_`);

export const usageCount = (fields: FirestoreFields | null): number => Number(fields?.count?.integerValue ?? 0);

export const parseMonthlyLimit = (fields: FirestoreFields | null): number => {
  const raw = Number(fields?.monthlyLimit?.integerValue ?? NaN);
  return Number.isInteger(raw) && raw >= 0 ? raw : DEFAULT_MONTHLY_LIMIT;
};

export interface Attendance {
  uid: string;
  caseId: string;
  status: string;
  costMicroUsd: number;
}

export const parseAttendance = (fields: FirestoreFields | null): Attendance | null => {
  if (!fields) return null;
  const uid = fields.uid?.stringValue;
  const caseId = fields.caseId?.stringValue;
  const status = fields.status?.stringValue;
  const cost = Number(fields.costMicroUsd?.integerValue ?? NaN);
  if (!uid || !caseId || !status || !Number.isFinite(cost)) return null;
  return { uid, caseId, status, costMicroUsd: cost };
};

// Exames que a tela mostra como imagem (utils/simImages.ts): o laudo escrito só sai quando o aluno
// pede ao preceptor para interpretar. Fica aqui porque o servidor não importa utils/simImages.ts.
const EXAMS_WITH_IMAGE: Readonly<Record<string, readonly string[]>> = {
  'emerg-iam-inferior-vd': ['ecg', 'ecg-direitas'],
};

export const examHasImage = (caseId: string, examId: string): boolean => (EXAMS_WITH_IMAGE[caseId] ?? []).includes(examId);
export const casesWithExamImages = (): Readonly<Record<string, readonly string[]>> => EXAMS_WITH_IMAGE;

export type AttendanceCheck = 'ok' | 'not-found' | 'closed' | 'over-budget';

// Pode chamar a IA neste atendimento? O feedback ainda cabe depois que as falas param.
export const checkAttendance = (a: Attendance | null, uid: string, caseId: string, forFeedback: boolean): AttendanceCheck => {
  if (!a || a.uid !== uid || a.caseId !== caseId) return 'not-found';
  if (a.status !== 'open') return 'closed';
  if (a.costMicroUsd >= (forFeedback ? FEEDBACK_CAP_MICRO_USD : TURN_CAP_MICRO_USD)) return 'over-budget';
  return 'ok';
};

// --- REST do Firestore (com o token do aluno) ------------------------------------------------

export const plantaoRest = (projectId: string, apiKey: string, host = 'https://firestore.googleapis.com') => {
  const root = `projects/${projectId}/databases/(default)/documents`;
  const commit = async (idToken: string, writes: unknown[]): Promise<Response> =>
    fetch(`${host}/v1/${root}:commit?key=${apiKey}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes }),
    });

  return {
    // Soma 1 no uso do mês e cria o atendimento na mesma escrita. 'limit' = a regra recusou.
    async startAttendance(idToken: string, uid: string, caseId: string, now: number, n: number): Promise<'ok' | 'limit'> {
      const id = attendanceId(uid, now, n);
      const response = await commit(idToken, [
        { transform: { document: `${root}/${usagePath(uid, now)}`, fieldTransforms: [{ fieldPath: 'count', increment: { integerValue: '1' } }] } },
        {
          update: {
            name: `${root}/plantaoAttendances/${id}`,
            fields: {
              uid: { stringValue: uid },
              caseId: { stringValue: caseId },
              month: { stringValue: monthKeyUtc(now) },
              n: { integerValue: String(n) },
              costMicroUsd: { integerValue: '0' },
              status: { stringValue: 'open' },
            },
          },
          currentDocument: { exists: false },
        },
      ]);
      if (response.status === 403) return 'limit';
      if (!response.ok) throw new Error(`Firestore REST ${response.status} ao abrir o atendimento`);
      return 'ok';
    },

    // Soma o custo de uma chamada; no feedback, fecha o atendimento junto.
    async addCost(idToken: string, id: string, micro: number, close: boolean): Promise<void> {
      const document = `${root}/plantaoAttendances/${id}`;
      const increment = { fieldPath: 'costMicroUsd', increment: { integerValue: String(Math.max(0, micro)) } };
      const write = close
        ? { update: { name: document, fields: { status: { stringValue: 'done' } } }, updateMask: { fieldPaths: ['status'] }, updateTransforms: [increment] }
        : { transform: { document, fieldTransforms: [increment] } };
      const response = await commit(idToken, [write]);
      if (!response.ok) throw new Error(`Firestore REST ${response.status} ao somar o custo`);
    },
  };
};
