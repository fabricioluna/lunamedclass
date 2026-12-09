import React, { useEffect, useRef, useState } from 'react';
import { Camera, Upload, Loader2, Trash2, Pencil, Check, Globe2, Images } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { addImageToBank, deleteImage, ensureInMyBank, listMyImages, renameImage } from '../../services/roteiroImagesService';
import { listAllMySections } from '../../services/roteirosService';
import { compressImage } from '../../utils/imageCompression';
import { usedImageIds, type RoteiroImage as RoteiroImageRecord } from '../../utils/roteiro';
import type { PublicBankEntry } from '../../utils/roteiroCopy';
import { formatMb, ownStorageBytes, STORAGE_QUOTA_BYTES } from '../../utils/roteiroQuota';
import { AREAS, DEFAULT_AREA, type RoteiroArea } from '../../utils/roteiroArea';
import RoteiroImage from './RoteiroImage';
import PublicBankPanel from './PublicBankPanel';

// "Meu banco" de fotos (item 6.26, Fase 2). Modo `pick`: escolher uma foto para um item do
// roteiro (com upload/câmera no próprio painel, ou do banco público — Fase 4). Modo `manage`:
// renomear e apagar.

interface Props {
  mode: 'pick' | 'manage';
  area?: RoteiroArea; // tamanho da foto: histologia guarda maior (utils/roteiroArea.ts)
  onPick?: (image: RoteiroImageRecord) => void;
  defaultLabel?: string;
}

const formatKb = (bytes: number) => `${Math.round(bytes / 1024)} KB`;

const ImageBankPanel: React.FC<Props> = ({ mode, onPick, defaultLabel = '', area = DEFAULT_AREA }) => {
  const { currentUser, isAdmin } = useAuth();
  const [images, setImages] = useState<RoteiroImageRecord[] | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<{ id: string; label: string } | null>(null);
  const [source, setSource] = useState<'mine' | 'public'>('mine');
  const [pickingEntry, setPickingEntry] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!currentUser) return;
    listMyImages(currentUser.uid)
      .then(setImages)
      .catch((error) => {
        console.error('Erro ao carregar o banco de imagens:', error);
        setImages([]);
        setMessage('Não foi possível carregar suas fotos. Verifique a conexão.');
      });
  }, [currentUser]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !currentUser) return;
    setMessage('');
    const added: RoteiroImageRecord[] = [];
    // Cota de 200 MB por VIP (Fase 6), conferida no aparelho antes de enviar. Admin não tem cota.
    let used = ownStorageBytes(images ?? []);
    try {
      for (const [index, file] of [...files].entries()) {
        setUploading(files.length > 1 ? `Enviando ${index + 1} de ${files.length}...` : 'Enviando...');
        const compressed = await compressImage(file, { maxSide: AREAS[area].maxImageSide, targetBytes: AREAS[area].targetImageBytes });
        if (!isAdmin && used + compressed.blob.size > STORAGE_QUOTA_BYTES) {
          setMessage(`Seu banco chegou ao limite de ${formatMb(STORAGE_QUOTA_BYTES)}. Apague fotos que não usa para enviar novas (fotos do banco público não ocupam espaço).`);
          break;
        }
        used += compressed.blob.size;
        const { image, reused } = await addImageToBank(currentUser.uid, compressed, defaultLabel || file.name.replace(/\.[^.]+$/, ''));
        if (reused) setMessage('Essa foto já estava no seu banco — usei a mesma, sem duplicar.');
        added.push(image);
      }
      setImages((prev) => [...added.filter((a) => !(prev ?? []).some((p) => p.id === a.id)), ...(prev ?? [])]);
      if (mode === 'pick' && added.length === 1) onPick?.(added[0]);
    } catch (error) {
      console.error('Erro ao enviar foto:', error);
      setMessage('Não foi possível enviar a foto. Confira a conexão e se o seu VIP está ativo.');
    } finally {
      setUploading(null);
      if (cameraRef.current) cameraRef.current.value = '';
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleDelete = async (image: RoteiroImageRecord) => {
    if (!currentUser) return;
    try {
      const used = usedImageIds(await listAllMySections(currentUser.uid));
      if (used.has(image.id)) {
        alert('Esta foto está em uso num roteiro. Remova-a dos itens antes de apagar.');
        return;
      }
      if (!confirm(`Apagar "${image.label || 'foto'}" do seu banco?`)) return;
      const { fileKept } = await deleteImage(image);
      setImages((prev) => (prev ?? []).filter((i) => i.id !== image.id));
      if (fileKept && !image.fileOwnerId) {
        setMessage('A foto saiu do seu banco, mas o arquivo foi mantido porque outro aluno a usa num roteiro.');
      }
    } catch (error) {
      console.error('Erro ao apagar foto:', error);
      alert('Não foi possível apagar a foto agora.');
    }
  };

  // Foto do banco público vira referência no meu banco (sem copiar o arquivo).
  const handlePublicPick = async (entry: PublicBankEntry) => {
    if (!currentUser) return;
    setPickingEntry(entry.id);
    try {
      const record = await ensureInMyBank(currentUser.uid, {
        id: entry.imageId, ownerId: entry.ownerId, storagePath: entry.storagePath, width: entry.width, height: entry.height,
        sizeBytes: 0, hash: '', label: entry.answer, createdAt: 0,
      }, images ?? []);
      setImages((prev) => (prev ?? []).some((i) => i.id === record.id) ? prev : [record, ...(prev ?? [])]);
      onPick?.(record);
    } catch (error) {
      console.error('Erro ao usar foto do banco público:', error);
      setMessage('Não foi possível usar essa foto — talvez o dono a tenha apagado.');
    } finally {
      setPickingEntry(null);
    }
  };

  const handleRename = async () => {
    if (!editing) return;
    const { id, label } = editing;
    setEditing(null);
    try {
      await renameImage(id, label);
      setImages((prev) => (prev ?? []).map((i) => (i.id === id ? { ...i, label: label.trim() } : i)));
    } catch (error) {
      console.error('Erro ao renomear foto:', error);
    }
  };

  const sourceTabs = mode === 'pick' && (
    <div className="flex gap-2">
      {([['mine', 'Meu banco', <Images key="i" size={14} />], ['public', 'Banco público', <Globe2 key="g" size={14} />]] as const).map(([id, label, icon]) => (
        <button
          key={id}
          onClick={() => setSource(id)}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest ${source === id ? 'bg-[#D4A017] text-[#003366]' : 'bg-white border text-gray-400'}`}
        >
          {icon} {label}
        </button>
      ))}
    </div>
  );

  if (mode === 'pick' && source === 'public') {
    return (
      <div className="space-y-4">
        {sourceTabs}
        {message && <p className="text-xs font-bold text-amber-700 bg-amber-50 rounded-xl p-3">{message}</p>}
        <PublicBankPanel onPick={handlePublicPick} busyEntryId={pickingEntry} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {sourceTabs}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => cameraRef.current?.click()}
          disabled={!!uploading}
          className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[#003366] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#D4A017] hover:text-[#003366] disabled:opacity-50"
        >
          <Camera size={16} /> Tirar foto
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={!!uploading}
          className="flex items-center gap-2 px-4 py-3 rounded-xl bg-white border-2 border-gray-200 text-[#003366] text-[10px] font-black uppercase tracking-widest hover:border-[#D4A017] disabled:opacity-50"
        >
          <Upload size={16} /> Enviar do aparelho
        </button>
        {/* capture="environment": no celular abre direto a câmera traseira. */}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
        {uploading && <span className="flex items-center gap-2 text-xs font-bold text-gray-500"><Loader2 size={14} className="animate-spin" /> {uploading}</span>}
      </div>
      {images && !isAdmin && (
        <div className="space-y-1">
          <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full bg-[#D4A017]" style={{ width: `${Math.min(100, (ownStorageBytes(images) / STORAGE_QUOTA_BYTES) * 100)}%` }} />
          </div>
          <p className="text-[10px] font-bold text-gray-400">{formatMb(ownStorageBytes(images))} de {formatMb(STORAGE_QUOTA_BYTES)} usados</p>
        </div>
      )}
      {message && <p className="text-xs font-bold text-amber-700 bg-amber-50 rounded-xl p-3">{message}</p>}

      {images === null ? (
        <div className="py-8 flex justify-center"><Loader2 size={22} className="animate-spin text-gray-300" /></div>
      ) : images.length === 0 ? (
        <p className="text-center py-8 text-gray-400 text-sm font-bold">Nenhuma foto ainda. Tire uma foto da peça ou envie do aparelho.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {images.map((image) => (
            <div key={image.id} className="rounded-xl border border-gray-100 bg-gray-50 overflow-hidden">
              <button
                onClick={() => mode === 'pick' && onPick?.(image)}
                className={`block w-full aspect-[4/3] bg-black ${mode === 'pick' ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                title={mode === 'pick' ? 'Usar esta foto' : image.label}
              >
                <RoteiroImage storagePath={image.storagePath} alt={image.label} className="w-full h-full object-contain" />
              </button>
              <div className="p-2">
                {editing?.id === image.id ? (
                  <div className="flex gap-1">
                    <input
                      value={editing.label}
                      onChange={(e) => setEditing({ id: image.id, label: e.target.value })}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleRename(); if (e.key === 'Escape') setEditing(null); }}
                      maxLength={60}
                      autoFocus
                      className="flex-1 min-w-0 text-xs font-bold p-1 rounded border"
                    />
                    <button onClick={handleRename} className="p-1 text-green-600"><Check size={14} /></button>
                  </div>
                ) : (
                  <p className="text-[11px] font-bold text-[#003366] truncate" title={image.label}>{image.label || 'Sem nome'}</p>
                )}
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[9px] font-bold text-gray-400">
                    {image.fileOwnerId ? 'de outro aluno' : formatKb(image.sizeBytes)}
                  </span>
                  {mode === 'manage' && (
                    <div className="flex gap-1">
                      <button onClick={() => setEditing({ id: image.id, label: image.label })} title="Renomear" className="p-1 text-gray-400 hover:text-[#003366]"><Pencil size={13} /></button>
                      <button onClick={() => handleDelete(image)} title="Apagar" className="p-1 text-gray-400 hover:text-red-500"><Trash2 size={13} /></button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ImageBankPanel;
