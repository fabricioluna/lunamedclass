import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Loader2, Sparkles, ListPlus, X, Plus, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { createRoteiroFromOutline } from '../../services/roteirosService';
import { organizeRoteiroWithAi } from '../../services/roteiroAiService';
import { extractPdfText } from '../../utils/pdfText';
import {
  clampImportText, countOutlineItems, mergeSections, MIN_PDF_TEXT_CHARS, parsePlainOutline, type ImportedOutline,
} from '../../utils/roteiroImport';
import type { RoteiroMeta } from '../../services/roteirosService';

// Importar roteiro de PDF ou texto colado (item 6.26, Fase 5). Passos: material → organizar (IA
// ou sem IA) → revisar (renomear seções, tirar itens, dividir ou não) → criar.

interface Props {
  hintTypes: string[];
  klass: RoteiroMeta;
  onCancel: () => void;
}

const ImportRoteiroPanel: React.FC<Props> = ({ hintTypes, klass, onCancel }) => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [reading, setReading] = useState(false);
  const [organizing, setOrganizing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [suggested, setSuggested] = useState<ImportedOutline | null>(null);
  const [outline, setOutline] = useState<ImportedOutline | null>(null);
  const [divided, setDivided] = useState(true);
  const [newItem, setNewItem] = useState<Record<number, string>>({});

  const baseTitle = () => fileName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();

  const handlePdf = async (file: File | undefined) => {
    if (!file) return;
    setReading(true);
    setError('');
    setNotice('');
    try {
      const { text: extracted, pages } = await extractPdfText(file);
      setFileName(file.name);
      if (extracted.replace(/\s/g, '').length < MIN_PDF_TEXT_CHARS) {
        setText('');
        setError('Este PDF parece ser uma imagem (escaneado ou foto) — não há texto para ler. Digite ou cole a lista de estruturas abaixo.');
        return;
      }
      const clamped = clampImportText(extracted);
      setText(clamped.text);
      setNotice(`${pages} página(s) lida(s).${clamped.truncated ? ' O material é longo: só o começo será usado — se faltar algo, importe o resto em outro roteiro.' : ''}`);
    } catch (err) {
      console.error('Erro ao ler PDF:', err);
      setError('Não foi possível ler este PDF. Tente outro arquivo ou cole o texto.');
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const show = (result: ImportedOutline) => {
    const withTitle = { ...result, title: result.title || baseTitle() };
    setSuggested(withTitle);
    setOutline(withTitle);
    setDivided(withTitle.sections.length > 1);
  };

  const organizeWithAi = async () => {
    setOrganizing(true);
    setError('');
    try {
      show(await organizeRoteiroWithAi(clampImportText(text).text, fileName || 'texto colado', klass.area));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'A IA não respondeu agora.');
    } finally {
      setOrganizing(false);
    }
  };

  const organizeWithoutAi = () => {
    setError('');
    const result = parsePlainOutline(text, baseTitle());
    if (!result) { setError('Nenhuma estrutura encontrada. Escreva uma por linha.'); return; }
    show(result);
  };

  const toggleDivided = () => {
    if (!suggested || !outline) return;
    if (divided) { setOutline(mergeSections(outline)); setDivided(false); }
    else { setOutline({ ...suggested, title: outline.title }); setDivided(true); }
  };

  const updateSection = (index: number, change: (s: ImportedOutline['sections'][number]) => ImportedOutline['sections'][number]) =>
    setOutline((prev) => prev && { ...prev, sections: prev.sections.map((s, i) => (i === index ? change(s) : s)) });

  const addItem = (index: number) => {
    const value = (newItem[index] ?? '').trim();
    if (!value) return;
    updateSection(index, (s) => ({ ...s, items: [...s.items, value.slice(0, 120)] }));
    setNewItem((prev) => ({ ...prev, [index]: '' }));
  };

  const create = async () => {
    if (!currentUser || !outline) return;
    const final = { ...outline, sections: outline.sections.filter((s) => s.items.length > 0) };
    if (final.sections.length === 0) { setError('O roteiro ficou sem estruturas.'); return; }
    setCreating(true);
    try {
      const roteiro = await createRoteiroFromOutline(final, currentUser.uid, hintTypes, klass);
      navigate(`/roteiros/${roteiro.id}`);
    } catch (err) {
      console.error('Erro ao criar roteiro importado:', err);
      setError('Não foi possível criar o roteiro. Confira se o seu VIP está ativo.');
      setCreating(false);
    }
  };

  if (outline) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={outline.title}
            onChange={(e) => setOutline({ ...outline, title: e.target.value })}
            maxLength={80}
            placeholder="Nome do roteiro"
            className="flex-1 min-w-[200px] p-3 bg-gray-50 rounded-xl border-2 border-gray-200 focus:border-[#D4A017] outline-none font-bold text-[#003366]"
          />
          <button onClick={toggleDivided} className="px-4 py-3 rounded-xl border-2 border-gray-200 text-[10px] font-black uppercase tracking-widest text-[#003366] hover:border-[#D4A017]">
            {divided ? 'Não dividir em seções' : 'Usar a divisão sugerida'}
          </button>
        </div>
        <p className="text-xs text-gray-500 font-medium">
          {countOutlineItems(outline)} estruturas em {outline.sections.length} {outline.sections.length === 1 ? 'seção' : 'seções'}. Revise: renomeie, tire o que não for estrutura e acrescente o que faltou. Fotos, perguntas e dicas você completa depois.
        </p>
        <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
          {outline.sections.map((section, index) => (
            <div key={index} className="rounded-2xl border bg-gray-50 p-3 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  value={section.title}
                  onChange={(e) => updateSection(index, (s) => ({ ...s, title: e.target.value.slice(0, 40) }))}
                  className="flex-1 min-w-0 p-2 rounded-lg bg-white border font-black text-sm text-[#003366] outline-none focus:border-[#D4A017]"
                />
                <button onClick={() => setOutline({ ...outline, sections: outline.sections.filter((_, i) => i !== index) })} title="Tirar seção" className="p-2 text-gray-300 hover:text-red-500"><X size={16} /></button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {section.items.map((item, k) => (
                  <span key={`${item}-${k}`} className="flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-white border text-xs font-bold text-[#003366]">
                    {item}
                    <button onClick={() => updateSection(index, (s) => ({ ...s, items: s.items.filter((_, j) => j !== k) }))} className="p-0.5 text-gray-300 hover:text-red-500" title="Tirar"><X size={12} /></button>
                  </span>
                ))}
                <span className="flex items-center gap-1">
                  <input
                    value={newItem[index] ?? ''}
                    onChange={(e) => setNewItem((prev) => ({ ...prev, [index]: e.target.value }))}
                    onKeyDown={(e) => { if (e.key === 'Enter') addItem(index); }}
                    placeholder="+ estrutura"
                    maxLength={120}
                    className="w-32 px-3 py-1 rounded-full border border-dashed text-xs outline-none focus:border-[#D4A017]"
                  />
                  <button onClick={() => addItem(index)} className="p-1 text-[#003366]" title="Acrescentar"><Plus size={14} /></button>
                </span>
              </div>
            </div>
          ))}
        </div>
        {error && <p className="text-xs font-bold text-red-700 bg-red-50 rounded-xl p-3">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button onClick={create} disabled={creating || !outline.title.trim()} className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#003366] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#D4A017] disabled:opacity-50">
            {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Criar roteiro
          </button>
          <button onClick={() => { setOutline(null); setSuggested(null); }} className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400">Voltar ao texto</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => fileRef.current?.click()} disabled={reading} className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[#003366] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#D4A017] hover:text-[#003366] disabled:opacity-50">
          {reading ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Escolher PDF
        </button>
        <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => handlePdf(e.target.files?.[0])} />
        {fileName && <span className="text-xs font-bold text-gray-500 truncate max-w-[220px]">{fileName}</span>}
      </div>
      {notice && <p className="text-xs font-bold text-blue-800 bg-blue-50 rounded-xl p-3">{notice}</p>}
      {error && <p className="text-xs font-bold text-amber-800 bg-amber-50 rounded-xl p-3 flex gap-2"><AlertTriangle size={14} className="shrink-0" /> {error}</p>}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        placeholder={'Ou cole aqui o texto do roteiro.\n\nSem IA: uma estrutura por linha; títulos de seção em MAIÚSCULAS ou terminando com ":" (ex.: "Pelve:").'}
        className="w-full p-3 rounded-xl bg-gray-50 border-2 border-gray-200 focus:border-[#D4A017] outline-none text-xs text-[#003366] font-mono"
      />
      <div className="flex flex-wrap gap-2">
        <button onClick={organizeWithAi} disabled={!text.trim() || organizing} className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D4A017] text-[#003366] text-[10px] font-black uppercase tracking-widest hover:bg-[#003366] hover:text-white disabled:opacity-50">
          {organizing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} {organizing ? 'Organizando…' : 'Organizar com IA'}
        </button>
        <button onClick={organizeWithoutAi} disabled={!text.trim() || organizing} className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white border-2 border-gray-200 text-[#003366] text-[10px] font-black uppercase tracking-widest hover:border-[#D4A017] disabled:opacity-50">
          <ListPlus size={14} /> Organizar sem IA
        </button>
        <button onClick={onCancel} className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400">Cancelar</button>
      </div>
      <p className="text-[11px] text-gray-400">O PDF é lido no seu aparelho; só o texto vai para a IA, e só se você clicar em "Organizar com IA".</p>
    </div>
  );
};

export default ImportRoteiroPanel;
