import app from '../firebase';

// O SDK do Storage só é usado por quem envia ou apaga arquivo (admin, materiais), mas
// ficava no pacote inicial de todo aluno. Carregado sob demanda desde o item 6.19.
const loadStorage = async () => {
  const mod = await import('firebase/storage');
  return { ...mod, storage: mod.getStorage(app) };
};

export const uploadFile = async (path: string, file: File): Promise<string> => {
  const { storage, ref, uploadBytes, getDownloadURL } = await loadStorage();
  const snap = await uploadBytes(ref(storage, path), file);
  return getDownloadURL(snap.ref);
};

export const deleteFileByUrl = async (url: string): Promise<void> => {
  if (!url.includes('firebasestorage')) return;
  try {
    const { storage, ref, deleteObject } = await loadStorage();
    await deleteObject(ref(storage, url));
  } catch {
    // arquivo já apagado ou nunca existiu no Storage — não bloqueia a exclusão do registro
  }
};

// Exclusão em massa: diferente de deleteFileByUrl, falha de rede ou de permissão interrompe, senão
// o registro que aponta para o arquivo seria apagado e o arquivo ficaria órfão no Storage.
export const deleteFileByUrlOrThrow = async (url: string): Promise<void> => {
  if (!url.includes('firebasestorage')) return;
  const { storage, ref, deleteObject } = await loadStorage();
  try {
    await deleteObject(ref(storage, url));
  } catch (error) {
    if ((error as { code?: string }).code !== 'storage/object-not-found') throw error;
  }
};

// Fotos dos roteiros VIP (item 6.26): sobem já comprimidas e são lidas pelo SDK (getBlob), que
// respeita storage.rules — diferente do link de download, que vale para quem tiver o link.
export const uploadBlobAt = async (path: string, blob: Blob, contentType: string): Promise<void> => {
  const { storage, ref, uploadBytes } = await loadStorage();
  await uploadBytes(ref(storage, path), blob, { contentType, cacheControl: 'private, max-age=31536000' });
};

export const getBlobAt = async (path: string): Promise<Blob> => {
  const { storage, ref, getBlob } = await loadStorage();
  return getBlob(ref(storage, path));
};

export const deleteAt = async (path: string): Promise<void> => {
  try {
    const { storage, ref, deleteObject } = await loadStorage();
    await deleteObject(ref(storage, path));
  } catch {
    // já apagado — não bloqueia a exclusão do registro
  }
};
