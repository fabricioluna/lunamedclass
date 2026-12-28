import React, { useMemo, useState } from 'react';
import { ChevronDown, Pencil, Plus, Tags, XCircle } from 'lucide-react';
import { Question, SubareaConhecimento } from '../../../types';
import { groupByArea, hasSubareaLabel } from '../../../utils/classification';

interface AdminSubareasProps {
  subareas: SubareaConhecimento[];
  questions: Question[];
  onCreate: (areaId: string, label: string) => Promise<void>;
  onRename: (id: string, label: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const MAX_LABEL = 60;

const AdminSubareas: React.FC<AdminSubareasProps> = ({ subareas, questions, onCreate, onRename, onDelete }) => {
  const [openArea, setOpenArea] = useState('');

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    questions.forEach((q) => {
      if (q.subareaConhecimentoId) map.set(q.subareaConhecimentoId, (map.get(q.subareaConhecimentoId) ?? 0) + 1);
    });
    return map;
  }, [questions]);

  const run = (action: Promise<void>) => action.catch((error: unknown) => {
    console.error('Erro ao salvar subárea:', error);
    alert('Não foi possível salvar agora. Tente de novo.');
  });

  const askLabel = (areaId: string, message: string, current?: SubareaConhecimento) => {
    const label = prompt(message, current?.label ?? '')?.trim().slice(0, MAX_LABEL);
    if (!label || label === current?.label) return null;
    if (hasSubareaLabel(subareas, areaId, label, current?.id)) {
      alert(`Já existe "${label}" nesta área.`);
      return null;
    }
    return label;
  };

  const handleCreate = (areaId: string, areaLabel: string) => {
    const label = askLabel(areaId, `Nova subárea de ${areaLabel}:`);
    if (label) void run(onCreate(areaId, label));
  };

  const handleRename = (subarea: SubareaConhecimento) => {
    const label = askLabel(subarea.areaId, 'Novo nome:', subarea);
    if (label) void run(onRename(subarea.id, label));
  };

  const handleDelete = (subarea: SubareaConhecimento) => {
    const count = counts.get(subarea.id) ?? 0;
    const warning = count > 0 ? ` As ${count} questões dela voltam para "sem classificação".` : '';
    if (confirm(`Apagar a subárea "${subarea.label}"?${warning}`)) void run(onDelete(subarea.id));
  };

  return (
    <section className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-100 mb-8">
      <div className="flex items-center gap-3 mb-6 border-b border-gray-100 pb-6">
        <div className="p-3 bg-[#003366]/10 text-[#003366] rounded-xl"><Tags size={24} /></div>
        <div>
          <h2 className="text-xl font-black text-[#003366] uppercase tracking-tighter">Áreas e subáreas</h2>
          <p className="text-xs text-gray-500 font-medium">As 8 áreas são fixas. As subáreas de cada uma você pode criar, renomear e apagar.</p>
        </div>
      </div>

      <div className="space-y-3">
        {groupByArea(subareas).map(({ area, subareas: items }) => {
          const isOpen = openArea === area.id;
          const total = items.reduce((sum, s) => sum + (counts.get(s.id) ?? 0), 0);
          return (
            <div key={area.id} className="border border-gray-100 rounded-2xl overflow-hidden">
              <button
                onClick={() => setOpenArea(isOpen ? '' : area.id)}
                aria-expanded={isOpen}
                className="w-full flex items-center justify-between gap-4 p-5 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
              >
                <span className="font-black text-[#003366] text-sm">{area.label}</span>
                <span className="flex items-center gap-3 text-xs text-gray-500 font-bold shrink-0">
                  {items.length} subáreas, {total} questões
                  <ChevronDown size={18} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </span>
              </button>
              {isOpen && (
                <div className="p-4 space-y-1">
                  {items.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-4 px-3 py-2 rounded-xl hover:bg-gray-50">
                      <span className="text-sm font-bold text-gray-700">
                        {s.label} <span className="text-gray-400 font-medium">({counts.get(s.id) ?? 0})</span>
                      </span>
                      <span className="flex items-center gap-3 shrink-0">
                        <button onClick={() => handleRename(s)} className="p-1 text-gray-400 hover:text-[#003366]" title="Renomear" aria-label={`Renomear ${s.label}`}><Pencil size={16} /></button>
                        <button onClick={() => handleDelete(s)} className="p-1 text-red-400 hover:text-red-600" title="Apagar" aria-label={`Apagar ${s.label}`}><XCircle size={18} /></button>
                      </span>
                    </div>
                  ))}
                  <button
                    onClick={() => handleCreate(area.id, area.label)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-black text-[#003366] hover:text-[#D4A017]"
                  >
                    <Plus size={16} /> Nova subárea
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default AdminSubareas;
