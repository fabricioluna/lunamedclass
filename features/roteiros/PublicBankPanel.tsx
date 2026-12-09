import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { listPublicBank, removeFromPublicBank } from '../../services/roteiroBankService';
import { groupBankByRoteiro, matchesBankSearch, type PublicBankEntry } from '../../utils/roteiroCopy';
import RoteiroImage from './RoteiroImage';
import DisciplineFilter from './DisciplineFilter';
import { AreaFilter } from './AreaControls';
import { matchesArea, type RoteiroArea } from '../../utils/roteiroArea';
import { matchesDiscipline } from '../../utils/roteiroClass';

// Banco público de fotos (item 6.26, Fase 4): fotos que os VIPs escolheram compartilhar,
// organizadas por roteiro e pesquisáveis pelo nome da estrutura. Sem marcações — quem usa marca
// do seu jeito. `onPick`: escolher para um item; sem ele, só navegar (admin pode remover).

interface Props {
  onPick?: (entry: PublicBankEntry) => void;
  busyEntryId?: string | null;
}

const PublicBankPanel: React.FC<Props> = ({ onPick, busyEntryId }) => {
  const { currentUser, isAdmin } = useAuth();
  const [entries, setEntries] = useState<PublicBankEntry[] | null>(null);
  const [search, setSearch] = useState('');
  const [ucFilter, setUcFilter] = useState<string | null>(null);
  const [areaFilter, setAreaFilter] = useState<RoteiroArea | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    listPublicBank()
      .then(setEntries)
      .catch((err) => {
        console.error('Erro ao carregar o banco público:', err);
        setEntries([]);
        setError('Não foi possível carregar o banco público. Verifique a conexão.');
      });
  }, []);

  const groups = useMemo(
    () => groupBankByRoteiro((entries ?? []).filter((e) => matchesBankSearch(e, search) && matchesDiscipline(e, ucFilter) && matchesArea(e, areaFilter))),
    [entries, search, ucFilter, areaFilter]
  );

  const handleRemove = async (entry: PublicBankEntry) => {
    const own = entry.ownerId === currentUser?.uid;
    if (!confirm(own ? `Tirar "${entry.answer}" do banco público? A foto continua no seu banco.` : `Remover "${entry.answer}" do banco público?`)) return;
    try {
      await removeFromPublicBank(entry.id);
      setEntries((prev) => (prev ?? []).filter((e) => e.id !== entry.id));
    } catch (err) {
      console.error('Erro ao remover do banco público:', err);
      alert('Não foi possível remover agora.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar estrutura, roteiro ou seção (ex.: acetábulo)"
          className="w-full pl-9 pr-3 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-[#D4A017] outline-none text-sm font-bold text-[#003366]"
        />
      </div>
      {entries && <AreaFilter items={entries} value={areaFilter} onChange={setAreaFilter} />}
      {entries && <DisciplineFilter items={entries} value={ucFilter} onChange={setUcFilter} />}
      {error && <p className="text-xs font-bold text-red-700 bg-red-50 rounded-xl p-3">{error}</p>}

      {entries === null ? (
        <div className="py-8 flex justify-center"><Loader2 size={22} className="animate-spin text-gray-300" /></div>
      ) : groups.length === 0 ? (
        <p className="text-center py-8 text-gray-400 text-sm font-bold">
          {entries.length === 0 ? 'Ninguém compartilhou fotos no banco público ainda.' : 'Nada encontrado com essa busca.'}
        </p>
      ) : (
        groups.map((group) => (
          <div key={`${group.entries[0].ownerId}/${group.entries[0].roteiroId}`} className="space-y-2">
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{group.title}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {group.entries.map((entry) => (
                <div key={entry.id} className="rounded-xl border border-gray-100 bg-gray-50 overflow-hidden">
                  <button
                    onClick={() => onPick?.(entry)}
                    disabled={!onPick || !!busyEntryId}
                    className={`relative block w-full aspect-[4/3] bg-black ${onPick ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                    title={onPick ? 'Usar esta foto' : entry.answer}
                  >
                    <RoteiroImage storagePath={entry.storagePath} alt={entry.answer} className="w-full h-full object-contain" />
                    {busyEntryId === entry.id && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/50"><Loader2 className="animate-spin text-white" /></span>
                    )}
                  </button>
                  <div className="p-2 flex items-start gap-1">
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-bold text-[#003366] truncate" title={entry.answer}>{entry.answer}</p>
                      {entry.sectionTitle && <p className="text-[9px] font-bold text-gray-400 truncate">{entry.sectionTitle}</p>}
                    </div>
                    {(isAdmin || entry.ownerId === currentUser?.uid) && (
                      <button onClick={() => handleRemove(entry)} title="Remover do banco público" className="p-1 text-gray-300 hover:text-red-500"><Trash2 size={13} /></button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default PublicBankPanel;
