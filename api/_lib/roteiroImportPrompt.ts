// Prompt do "importar roteiro" (item 6.26, Fase 5). Uma chamada, só texto: a IA não inventa
// estruturas — só extrai e organiza as que estão no material do aluno.

export const MAX_IMPORT_CHARS = 30_000; // igual a utils/roteiroImport.ts

export const buildImportPrompt = (text: string, fileName: string): string => `
Você organiza roteiros de aula prática de ANATOMIA para um app de estudo.

Abaixo está o texto extraído de um material do aluno (arquivo: "${fileName.slice(0, 80)}").
Extraia a lista de ESTRUTURAS ANATÔMICAS que o aluno precisa identificar nas peças e sugira uma
divisão em seções por região ou tema (ex.: "Pelve", "Coxa", "Perna e pé").

Regras:
- Use SOMENTE estruturas que aparecem no texto. Não invente, não complete listas.
- Cada item é só o NOME da estrutura, curto, em português, sem explicação (ex.: "Espinha ilíaca anterossuperior").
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
