import { firestoreDB } from '../firebase';
import { collection, deleteDoc, doc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import type { RoteiroImage } from '../utils/roteiro';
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

export const deleteImage = async (image: RoteiroImage) => {
  await deleteDoc(doc(imagesCollection, image.id));
  await deleteAt(image.storagePath);
  forgetObjectUrl(image.storagePath);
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
