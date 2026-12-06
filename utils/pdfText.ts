// Texto de um PDF lido no navegador (item 6.26, Fase 5): o arquivo nunca sobe para o servidor —
// só o texto, e só se o aluno pedir para organizar com IA. pdf.js carregado sob demanda (é grande).

interface TextLike {
  str?: string;
  hasEOL?: boolean;
}

export const pdfItemsToText = (items: TextLike[]): string =>
  items.map((i) => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join('').replace(/[ \t]+\n/g, '\n');

export const extractPdfText = async (file: File, maxPages = 40): Promise<{ text: string; pages: number }> => {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await task.promise;
  const pages: string[] = [];
  for (let n = 1; n <= Math.min(pdf.numPages, maxPages); n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    pages.push(pdfItemsToText(content.items as TextLike[]));
  }
  await task.destroy();
  return { text: pages.join('\n\n'), pages: pdf.numPages };
};
