// Prompt do "importar roteiro" (item 6.26, Fase 5). Uma chamada, só texto: a IA não inventa
// estruturas — só extrai e organiza as que estão no material do aluno.

import { AREA_PROMPTS, type PromptArea } from './roteiroAreaPrompt.js';

export const MAX_IMPORT_CHARS = 30_000; // igual a utils/roteiroImport.ts

export const buildImportPrompt = (text: string, fileName: string, area: PromptArea = 'anatomia'): string => {
  const a = AREA_PROMPTS[area];
  return `
Você organiza roteiros de aula prática de ${a.subject} para um app de estudo.

Abaixo está o texto extraído de um material do aluno (arquivo: "${fileName.slice(0, 80)}").
Extraia a lista de ${a.itemsKind} que o aluno precisa identificar ${a.material} e sugira uma
divisão em seções por região ou tema (ex.: ${a.sectionExample}).

Regras:
- Use SOMENTE estruturas que aparecem no texto. Não invente, não complete listas.
- Cada item é só o NOME da estrutura, curto, em português, sem explicação (ex.: ${a.itemExample}).
- Mantenha a ordem do material. Não repita a mesma estrutura na mesma seção.
- Ignore cabeçalhos, nomes de professores, datas, instruções e bibliografia.
- Se o material não tiver divisão natural, devolva uma seção só.
- Seções com no máximo 40 caracteres no título.

Responda APENAS com JSON neste formato:
{"title": "título curto do roteiro", "sections": [{"title": "Pelve", "items": ["Ílio", "Acetábulo"]}]}

TEXTO:
"""
${text.slice(0, MAX_IMPORT_CHARS)}
"""
`.trim();
};
