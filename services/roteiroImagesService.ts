import { firestoreDB } from '../firebase';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import type { RoteiroImage } from '../utils/roteiro';
import { findOwnEquivalent } from '../utils/roteiroCopy';
import type { CompressedImage } from '../utils/imageCompression';
import { deleteAt, getBlobAt, uploadBlobAt } from './storageService';

// "Meu banco" de fotos do aluno VIP (item 6.26, Fase 2). Metadados em roteiroImagens/{id};
// arquivo em roteiros/{uid}/{id}.webp no Storage. Foto repetida (mesmo hash) não sobe de novo.

const imagesCollection = collection(firestoreDB, 'roteiroImagens');

const toImage = (id: string, data: Record<string, unknown>): RoteiroImage => ({
  id,
  ownerId: String(data.ownerId ?? ''),
  storagePath: String(data.storagePath ?? ''),
  width: Number(data.width ?? 0),
  height: Number(data.height ?? 0),
  sizeBytes: Number(data.sizeBytes ?? 0),
  hash: String(data.hash ?? ''),
  label: String(data.label ?? ''),
  createdAt: Number(data.createdAt ?? 0),
  ...(data.sourceImageId ? { sourceImageId: String(data.sourceImageId), fileOwnerId: String(data.fileOwnerId ?? '') } : {}),
});

export const listMyImages = async (uid: string): Promise<RoteiroImage[]> => {
  const snap = await getDocs(query(imagesCollection, where('ownerId', '==', uid)));
  return snap.docs.map((d) => toImage(d.id, d.data())).sort((a, b) => b.createdAt - a.createdAt);
};

const findByHash = async (uid: string, hash: string): Promise<RoteiroImage | null> => {
  const snap = await getDocs(query(imagesCollection, where('ownerId', '==', uid), where('hash', '==', hash)));
  return snap.empty ? null : toImage(snap.docs[0].id, snap.docs[0].data());
};

export const addImageToBank = async (
  uid: string,
  image: CompressedImage,
  label: string
): Promise<{ image: RoteiroImage; reused: boolean }> => {
  const existing = await findByHash(uid, image.hash);
  if (existing) return { image: existing, reused: true };

  const id = doc(imagesCollection).id;
  const extension = image.contentType === 'image/webp' ? 'webp' : 'jpg';
  const record: RoteiroImage = {
    id,
    ownerId: uid,
    storagePath: `roteiros/${uid}/${id}.${extension}`,
    width: image.width,
    height: image.height,
    sizeBytes: image.blob.size,
    hash: image.hash,
    label: label.trim(),
    createdAt: Date.now(),
  };
  // Arquivo primeiro: registro sem arquivo quebraria a tela; arquivo sem registro é só lixo.
  await uploadBlobAt(record.storagePath, image.blob, image.contentType);
  const { id: _id, ...data } = record;
  await setDoc(doc(imagesCollection, id), data);
  return { image: record, reused: false };
};

export const renameImage = async (imageId: string, label: string) => {
  await updateDoc(doc(imagesCollection, imageId), { label: label.trim() });
};

// Apagar do banco: o registro sai sempre. O arquivo só é apagado se for meu (não referência) e
// nenhum outro aluno o usa por referência (duplicou meu roteiro ou pegou do banco público) — nesse
// caso o arquivo fica, e as entradas do banco público dessa foto saem.
export const deleteImage = async (image: RoteiroImage): Promise<{ fileKept: boolean }> => {
  await deleteDoc(doc(imagesCollection, image.id));
  if (image.fileOwnerId) return { fileKept: true };
  const [references] = await Promise.all([
    getDocs(query(imagesCollection, where('fileOwnerId', '==', image.ownerId), where('storagePath', '==', image.storagePath))),
    removeBankEntriesForImage(image.ownerId, image.id),
  ]);
  if (!references.empty) return { fileKept: true };
  await deleteAt(image.storagePath);
  forgetObjectUrl(image.storagePath);
  return { fileKept: false };
};

const removeBankEntriesForImage = async (uid: string, imageId: string) => {
  const snap = await getDocs(query(collection(firestoreDB, 'roteiroBanco'), where('ownerId', '==', uid), where('imageId', '==', imageId)));
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
};

// Fase 4: fotos de um roteiro de outro aluno (a regra deixa VIP ler registro por id).
export const getImagesByIds = async (ids: string[]): Promise<RoteiroImage[]> => {
  const snaps = await Promise.all(ids.map((id) => getDoc(doc(imagesCollection, id)).catch(() => null)));
  return snaps.flatMap((snap) => (snap?.exists() ? [toImage(snap.id, snap.data())] : []));
};

// Põe no meu banco uma foto de outro aluno sem copiar o arquivo (referência). Se eu já tenho a
// mesma foto, usa a minha.
export const ensureInMyBank = async (uid: string, source: RoteiroImage, mine: RoteiroImage[]): Promise<RoteiroImage> => {
  const own = source.ownerId === uid ? source : findOwnEquivalent(source, mine);
  if (own) return own;
  const id = doc(imagesCollection).id;
  const record: RoteiroImage = {
    id,
    ownerId: uid,
    storagePath: source.storagePath,
    width: source.width,
    height: source.height,
    sizeBytes: source.sizeBytes,
    hash: source.hash,
    label: source.label,
    createdAt: Date.now(),
    sourceImageId: source.id,
    fileOwnerId: source.fileOwnerId || source.ownerId,
  };
  const { id: _id, ...data } = record;
  await setDoc(doc(imagesCollection, id), data);
  return record;
};

// Cache das fotos baixadas nesta aba (blob → URL local): trocar de item não baixa de novo.
const objectUrls = new Map<string, Promise<string>>();

export const imageObjectUrl = (storagePath: string): Promise<string> => {
  let url = objectUrls.get(storagePath);
  if (!url) {
    url = getBlobAt(storagePath).then((blob) => URL.createObjectURL(blob));
    url.catch(() => objectUrls.delete(storagePath));
    objectUrls.set(storagePath, url);
  }
  return url;
};

const forgetObjectUrl = (storagePath: string) => {
  const url = objectUrls.get(storagePath);
  objectUrls.delete(storagePath);
  url?.then((u) => URL.revokeObjectURL(u)).catch(() => {});
};
