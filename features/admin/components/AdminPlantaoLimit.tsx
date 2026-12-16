import React, { useEffect, useState } from 'react';
import { CalendarClock, Loader2, Save } from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import { fetchPlantaoLimit, savePlantaoLimit } from '../../../services/plantaoService';
import { DEFAULT_PLANTAO_LIMIT, MAX_PLANTAO_LIMIT, parseLimitInput } from '../../../utils/plantao';

// Limite mensal de atendimentos do Plantão Virtual por VIP (config/plantao). Quem barra de verdade é
// a regra do Firestore, que lê este mesmo número.
const AdminPlantaoLimit: React.FC = () => {
  const { currentUser } = useAuth();
  const [saved, setSaved] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchPlantaoLimit()
      .then((limit) => {
        setSaved(limit);
        setDraft(String(limit));
      })
      .catch(() => {
        setSaved(DEFAULT_PLANTAO_LIMIT);
        setDraft(String(DEFAULT_PLANTAO_LIMIT));
      });
  }, []);

  const parsed = parseLimitInput(draft);

  const save = async () => {
    if (!currentUser || parsed === null) return;
    setSaving(true);
    setMessage('');
    try {
      await savePlantaoLimit(parsed, currentUser.uid);
      setSaved(parsed);
      setMessage('Limite salvo.');
    } catch (error) {
      console.error('Erro ao salvar o limite do Plantão Virtual:', error);
      setMessage('Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border shadow-sm">
      <div className="flex items-start gap-3 mb-4">
        <div className="p-3 bg-amber-50 text-amber-700 rounded-xl"><CalendarClock size={22} /></div>
        <div>
          <h3 className="text-xl font-black text-[#003366] uppercase tracking-tighter">Limite do Plantão Virtual</h3>
          <p className="text-xs text-gray-500 font-medium mt-1 leading-relaxed">
            Quantos atendimentos cada VIP pode abrir por mês (padrão {DEFAULT_PLANTAO_LIMIT}). Cada atendimento custa no máximo R$ 1,00.
            Administradores não têm limite.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="number"
          min={1}
          max={MAX_PLANTAO_LIMIT}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={saved === null}
          className="w-24 p-2 bg-gray-50 rounded-lg border-2 border-gray-200 text-sm font-bold outline-none focus:border-[#D4A017]"
        />
        <span className="text-xs text-gray-500">atendimentos por mês</span>
        <button
          onClick={() => void save()}
          disabled={saving || parsed === null || parsed === saved}
          className="flex items-center gap-2 bg-[#003366] text-white px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Salvar
        </button>
        {parsed === null && draft !== '' && <span className="text-[11px] font-bold text-red-600">Use um número de 1 a {MAX_PLANTAO_LIMIT}.</span>}
        {message && <span className="text-[11px] font-bold text-gray-600">{message}</span>}
      </div>
    </div>
  );
};

export default AdminPlantaoLimit;
