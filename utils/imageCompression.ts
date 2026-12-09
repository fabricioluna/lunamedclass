import { fitWithin } from './roteiro';

// Compressão da foto no navegador antes do upload (item 6.26, Fase 2): uma foto de celular de
// 4–8 MB vira ~300 KB, sem custo de servidor. createImageBitmap já aplica a rotação do EXIF
// (foto "deitada" do iPhone). WebP quando o navegador gera; senão JPEG.

export interface CompressedImage {
  blob: Blob;
  contentType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
  hash: string; // SHA-256 do arquivo final: mesma foto enviada duas vezes vira uma só no banco
}

export const MAX_IMAGE_SIDE = 1600;
export const TARGET_IMAGE_BYTES = 350_000;

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

const sha256Hex = async (blob: Blob): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

// Histologia usa lado maior e alvo maior (utils/roteiroArea.ts): lâmina perde detalhe em 1600 px.
export const compressImage = async (
  file: Blob,
  { maxSide = MAX_IMAGE_SIDE, targetBytes = TARGET_IMAGE_BYTES }: { maxSide?: number; targetBytes?: number } = {}
): Promise<CompressedImage> => {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Este navegador não conseguiu processar a imagem.');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  // Safari antigo devolve PNG quando não sabe gerar WebP: confere o tipo que veio.
  let type: CompressedImage['contentType'] = 'image/webp';
  let blob: Blob | null = null;
  for (const quality of [0.82, 0.72, 0.6, 0.5]) {
    blob = await toBlob(canvas, type, quality);
    if (blob && blob.type !== type) {
      type = 'image/jpeg';
      blob = await toBlob(canvas, type, quality);
    }
    if (blob && blob.size <= targetBytes) break;
  }
  if (!blob) throw new Error('Não foi possível comprimir a imagem.');
  return { blob, contentType: type, width, height, hash: await sha256Hex(blob) };
};
