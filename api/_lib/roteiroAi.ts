import { createHash } from 'node:crypto';
import type { FirestoreFields, FirestoreValue } from './aiAccess.js';
import { AREA_PROMPTS, type PromptArea } from './roteiroAreaPrompt.js';

// IA dos roteiros (item 6.26, Fase 6): teto mensal por VIP, cache compartilhado das dicas e o
// prompt das dicas. Tudo que toca o Firestore usa o ID token do PRÓPRIO aluno (REST) — o
// servidor não tem credencial de serviço; quem garante o teto é a Security Rule de aiUsage.

export const AI_MONTHLY_LIMIT = 100; // igual a firestore.rules (aiUsage) e utils/aiUsage.ts
export const MAX_HINT_ITEMS = 40;

export const monthKeyUtc = (ms: number) => new Date(ms).toISOString().slice(0, 7);
export const usageDocPath = (uid: string, ms: number) => `aiUsage/${uid}_${monthKeyUtc(ms)}`;

const normalize = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// "Fêmur" e "femur " com os mesmos tipos (em qualquer caixa) caem na mesma entrada. A área entra
// na chave fora da anatomia ("Núcleo" de histologia ≠ núcleo da base), sem mudar as chaves de
// anatomia já gravadas.
export const hintCacheKey = (answer: string, hintTypes: string[], area: PromptArea = 'anatomia') =>
  createHash('sha256')
    .update(`${area === 'anatomia' ? '' : `${area}|`}${normalize(answer)}|${hintTypes.map(normalize).join('|')}`)
    .digest('hex').slice(0, 40);

// --- REST do Firestore ---------------------------------------------------------------------

// `host`: o emulador nos testes (scripts/test-roteiro-ai-rest.mjs).
export const firestoreRest = (projectId: string, apiKey: string, host = 'https://firestore.googleapis.com') => {
  const root = `projects/${projectId}/databases/(default)/documents`;
  const base = `${host}/v1/${root}`;
  const headers = (idToken: string) => ({ Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' });

  return {
    // +1 no uso do mês. 'limit' = a regra recusou (teto atingido).
    async incrementUsage(idToken: string, path: string): Promise<'ok' | 'limit'> {
      const response = await fetch(`${base}:commit?key=${apiKey}`, {
        method: 'POST',
        headers: headers(idToken),
        body: JSON.stringify({
          writes: [{ transform: { document: `${root}/${path}`, fieldTransforms: [{ fieldPath: 'count', increment: { integerValue: '1' } }] } }],
        }),
      });
      if (response.status === 403) return 'limit';
      if (!response.ok) throw new Error(`Firestore REST ${response.status} ao contar uso`);
      return 'ok';
    },

    async batchGet(idToken: string, paths: string[]): Promise<Map<string, FirestoreFields>> {
      const found = new Map<string, FirestoreFields>();
      if (paths.length === 0) return found;
      const response = await fetch(`${base}:batchGet?key=${apiKey}`, {
        method: 'POST',
        headers: headers(idToken),
        body: JSON.stringify({ documents: paths.map((p) => `${root}/${p}`) }),
      });
      if (!response.ok) throw new Error(`Firestore REST ${response.status} ao ler o cache`);
      const body = (await response.json()) as { found?: { name: string; fields?: FirestoreFields } }[];
      for (const entry of body) {
        if (entry.found) found.set(entry.found.name.slice(root.length + 1), entry.found.fields ?? {});
      }
      return found;
    },

    // Cria documentos que ainda não existem (precondição exists:false); falha de um não importa.
    async createDocs(idToken: string, docs: { path: string; fields: FirestoreFields }[]): Promise<void> {
      await Promise.all(docs.map((d) => fetch(`${base}:commit?key=${apiKey}`, {
        method: 'POST',
        headers: headers(idToken),
        body: JSON.stringify({
          writes: [{ update: { name: `${root}/${d.path}`, fields: d.fields }, currentDocument: { exists: false } }],
        }),
      }).catch(() => null)));
    },
  };
};

// --- Dicas --------------------------------------------------------------------------------

export interface HintRequestItem {
  answer: string;
  hintTypes: string[]; // 3 tipos
}

export interface GeneratedHints {
  question: string;
  hints: { type: string; text: string }[]; // sempre 3
}

const str = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export const sanitizeHintRequest = (raw: unknown): HintRequestItem[] | null => {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_HINT_ITEMS) return null;
  const items = raw.map((r) => {
    const item = (r ?? {}) as { answer?: unknown; hintTypes?: unknown };
    const types = Array.isArray(item.hintTypes) ? item.hintTypes : [];
    return { answer: str(item.answer, 120), hintTypes: [0, 1, 2].map((k) => str(types[k], 30)) };
  });
  return items.every((i) => i.answer) ? items : null;
};

export const sanitizeGenerated = (raw: unknown, requestedTypes: string[]): GeneratedHints | null => {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as { question?: unknown; hints?: unknown };
  const hints = Array.isArray(data.hints) ? data.hints : [];
  const out = [0, 1, 2].map((k) => {
    const h = (hints[k] ?? {}) as { type?: unknown; text?: unknown };
    return { type: str(h.type, 30) || requestedTypes[k] || '', text: str(h.text, 400) };
  });
  if (out.every((h) => !h.text)) return null;
  return { question: str(data.question, 200), hints: out };
};

export const buildHintsPrompt = (
  items: HintRequestItem[],
  context: { roteiroTitle: string; sectionTitle: string; area?: PromptArea }
) => {
  const a = AREA_PROMPTS[context.area ?? 'anatomia'];
  return `
Você escreve dicas de estudo para flashcards de ${a.subject} (aula prática, identificação de
estruturas ${a.material} e em fotos). Roteiro: "${context.roteiroTitle.slice(0, 80)}". Seção: "${context.sectionTitle.slice(0, 40)}".

Para cada estrutura abaixo, escreva:
- "question": a pergunta do card, curta, sem dizer o nome (ex.: ${a.questionExamples}).
- "hints": exatamente 3 dicas, na ordem dos tipos pedidos. Cada dica tem "type" e "text".

Regras das dicas:
- A dica NUNCA contém o nome da estrutura nem palavras que o entreguem diretamente.
- Texto curto e objetivo (até 160 caracteres), em português do Brasil, com informação anatômica
  correta segundo os livros-texto de referência (${a.references}). Na dúvida, escreva menos — não invente.
- Siga o TIPO pedido (ex.: ${a.hintTypesExample}). Se um tipo não se aplica à estrutura, troque o
  "type" por um que se aplique e não repita tipos.

Responda APENAS com JSON: {"items": [{"i": 0, "question": "...", "hints": [{"type": "...", "text": "..."}, ...]}]}

ESTRUTURAS:
${items.map((item, i) => `${i}. ${item.answer} — tipos: ${item.hintTypes.map((t) => t || 'livre').join(', ')}`).join('\n')}
`.trim();
};

// Resposta do modelo → dicas por índice do pedido.
export const parseHintsResponse = (rawText: string, items: HintRequestItem[]): Map<number, GeneratedHints> => {
  const out = new Map<number, GeneratedHints>();
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    return out;
  }
  const list = (parsed as { items?: unknown })?.items;
  if (!Array.isArray(list)) return out;
  list.forEach((entry, position) => {
    const index = typeof (entry as { i?: unknown })?.i === 'number' ? (entry as { i: number }).i : position;
    if (index < 0 || index >= items.length || out.has(index)) return;
    const hints = sanitizeGenerated(entry, items[index].hintTypes);
    if (hints) out.set(index, hints);
  });
  return out;
};

// --- conversão cache ↔ Firestore ------------------------------------------------------------

export const hintsToFields = (answer: string, hints: GeneratedHints, uid: string, now: number): FirestoreFields => ({
  answer: { stringValue: answer },
  question: { stringValue: hints.question },
  hints: {
    arrayValue: {
      values: hints.hints.map((h) => ({ mapValue: { fields: { type: { stringValue: h.type }, text: { stringValue: h.text } } } })),
    },
  },
  createdBy: { stringValue: uid },
  createdAt: { integerValue: String(now) },
});

export const hintsFromFields = (fields: FirestoreFields, requestedTypes: string[]): GeneratedHints | null => {
  const values = (fields.hints?.arrayValue?.values ?? []) as FirestoreValue[];
  return sanitizeGenerated({
    question: fields.question?.stringValue ?? '',
    hints: values.map((v) => ({ type: v.mapValue?.fields?.type?.stringValue, text: v.mapValue?.fields?.text?.stringValue })),
  }, requestedTypes);
};
