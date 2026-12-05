import React, { useEffect, useState } from 'react';
import { FlaskConical, Loader2, Save } from 'lucide-react';
import type { OsceStation } from '../../../types';
import { fetchAiTrialConfig, saveAiTrialConfig, trialUsesLeftToday, type AiTrialConfig } from '../../../services/aiTrialService';
import { TRIAL_DAILY_LIMIT } from '../../../utils/aiTrial';

// Área Teste da IA (item 6.26, Fase 1): o admin escolhe UM caso de cada modo com IA para quem
// não é VIP experimentar. Fica em config/aiTrial, separado da estação — reimportar o JSON da
// estação não apaga a marcação (o id do documento é o slug e não muda).

const MODES: { key: 'rpg' | 'ai'; label: string }[] = [
  { key: 'rpg', label: 'RPG com IA' },
  { key: 'ai', label: 'Paciente Virtual' },
];

interface Props {
  osceStations: OsceStation[];
}

const AdminAiTrial: React.FC<Props> = ({ osceStations }) => {
  const [saved, setSaved] = useState<AiTrialConfig['byMode'] | null>(null);
  const [draft, setDraft] = useState<AiTrialConfig['byMode']>({});
  const [usesLeft, setUsesLeft] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchAiTrialConfig().then((config) => {
      setSaved(config.byMode);
      setDraft(config.byMode);
    });
    trialUsesLeftToday().then(setUsesLeft).catch(() => setUsesLeft(null));
  }, []);

  const stationsOf = (mode: 'rpg' | 'ai') => osceStations.filter((s) => s.mode === mode && s.firebaseId);
  const isDirty = saved !== null && (draft.rpg ?? '') + '|' + (draft.ai ?? '') !== (saved.rpg ?? '') + '|' + (saved.ai ?? '');

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const clean = { ...(draft.rpg ? { rpg: draft.rpg } : {}), ...(draft.ai ? { ai: draft.ai } : {}) };
      await saveAiTrialConfig(clean);
      setSaved(clean);
    } catch (error) {
      console.error('Erro ao salvar os casos de Teste:', error);
      alert('Não foi possível salvar. Verifique se as regras novas foram publicadas.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border shadow-sm mb-6">
      <div className="flex items-start gap-3 mb-5">
        <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl"><FlaskConical size={22} /></div>
        <div>
          <h3 className="text-xl font-black text-[#003366] uppercase tracking-tighter">Casos de Teste da IA</h3>
          <p className="text-xs text-gray-500 font-medium mt-1 leading-relaxed">
            Os modos com IA são exclusivos de VIP. O caso escolhido aqui fica liberado para qualquer pessoa experimentar,
            com ou sem login, até {TRIAL_DAILY_LIMIT} casos por dia somando todo mundo.
            {usesLeft !== null && <> Hoje restam <strong>{usesLeft}</strong>.</>}
          </p>
        </div>
      </div>

      {saved === null ? (
        <Loader2 size={18} className="animate-spin text-gray-300" />
      ) : (
        <div className="space-y-3">
          {MODES.map(({ key, label }) => {
            const options = stationsOf(key);
            return (
              <label key={key} className="flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-500 sm:w-40 shrink-0">{label}</span>
                <select
                  value={draft[key] ?? ''}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value || undefined }))}
                  className="flex-1 p-3 bg-gray-50 rounded-xl border-2 border-gray-200 font-bold text-sm text-[#003366] outline-none focus:border-[#D4A017]"
                >
                  <option value="">{options.length === 0 ? 'Nenhuma estação deste modo cadastrada' : 'Sem caso de Teste'}</option>
                  {options.map((s) => (
                    <option key={s.firebaseId} value={s.firebaseId}>{s.title} · {s.disciplineId}{s.unit ? ` ${s.unit}` : ''}</option>
                  ))}
                </select>
              </label>
            );
          })}
          <button
            onClick={handleSave}
            disabled={!isDirty || isSaving}
            className="flex items-center gap-2 px-6 py-3 rounded-xl font-black uppercase text-[10px] tracking-widest bg-[#003366] text-white hover:bg-[#D4A017] disabled:bg-gray-100 disabled:text-gray-300"
          >
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Salvar casos de Teste
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminAiTrial;
