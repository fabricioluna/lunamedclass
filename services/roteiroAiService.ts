import { accessErrorFrom, aiHeaders, AiAccessError } from './aiService';
import { parseModelJson, sanitizeOutline, type ImportedOutline } from '../utils/roteiroImport';
import type { GeneratedHints } from '../utils/roteiroQuota';
import type { RoteiroArea } from '../utils/roteiroArea';

// IA dos roteiros (item 6.26): organizar o texto importado (Fase 5) e gerar pergunta + dicas
// (Fase 6). Teto mensal estourado volta 429 com a mensagem pronta.

export const organizeRoteiroWithAi = async (text: string, fileName: string, area: RoteiroArea): Promise<ImportedOutline> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  try {
    const response = await fetch('/api/roteiro-import', {
      method: 'POST',
      headers: await aiHeaders(),
      body: JSON.stringify({ text, fileName, area }),
      signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403) throw await accessErrorFrom(response);
    const body = (await response.json().catch(() => null)) as { raw?: string; error?: string } | null;
    if (!response.ok) throw new Error(body?.error || `Erro ${response.status}`);
    const outline = sanitizeOutline(parseModelJson(body?.raw ?? ''));
    if (!outline) throw new Error('A IA não encontrou estruturas neste texto. Tente o modo sem IA.');
    return outline;
  } catch (error) {
    if (error instanceof AiAccessError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('A IA demorou demais. Tente de novo.', { cause: error });
    throw error instanceof Error ? error : new Error(String(error), { cause: error });
  } finally {
    clearTimeout(timeout);
  }
};

export interface HintsResult {
  results: (GeneratedHints | null)[];
  fromCache: number;
  generated: number;
}

export const generateRoteiroHints = async (
  items: { answer: string; hintTypes: string[] }[],
  context: { roteiroTitle: string; sectionTitle: string; area: RoteiroArea }
): Promise<HintsResult> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);
  try {
    const response = await fetch('/api/roteiro-hints', {
      method: 'POST',
      headers: await aiHeaders(),
      body: JSON.stringify({ items, ...context }),
      signal: controller.signal,
    });
    if (response.status === 401 || response.status === 403) throw await accessErrorFrom(response);
    const body = (await response.json().catch(() => null)) as (HintsResult & { error?: string }) | null;
    if (!response.ok || !body) throw new Error(body?.error || `Erro ${response.status}`);
    return { results: Array.isArray(body.results) ? body.results : [], fromCache: Number(body.fromCache ?? 0), generated: Number(body.generated ?? 0) };
  } catch (error) {
    if (error instanceof AiAccessError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('A IA demorou demais. Tente de novo.', { cause: error });
    throw error instanceof Error ? error : new Error(String(error), { cause: error });
  } finally {
    clearTimeout(timeout);
  }
};
