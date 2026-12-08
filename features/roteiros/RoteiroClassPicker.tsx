import React from 'react';
import { useData } from '../../contexts/DataContext';
import { changePeriod, disciplinesOfPeriod, type RoteiroClass } from '../../utils/roteiroClass';

// Período e UC do roteiro, os dois opcionais. Trocar o período limpa a UC de outro período.
const RoteiroClassPicker: React.FC<{ value: RoteiroClass; onChange: (value: RoteiroClass) => void }> = ({ value, onChange }) => {
  const { periods, disciplines } = useData();
  const options = value.periodId ? disciplinesOfPeriod(disciplines, value.periodId) : [];
  const select = 'flex-1 min-w-[160px] p-3 bg-gray-50 rounded-xl border-2 border-gray-200 focus:border-[#D4A017] outline-none text-sm font-bold text-[#003366]';

  return (
    <div className="flex flex-wrap gap-2">
      <select
        aria-label="Período"
        value={value.periodId}
        onChange={(e) => onChange(changePeriod(value, e.target.value, disciplines))}
        className={select}
      >
        <option value="">Período (opcional)</option>
        {periods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <select
        aria-label="UC"
        value={value.disciplineId}
        onChange={(e) => onChange({ ...value, disciplineId: e.target.value })}
        disabled={!value.periodId}
        className={`${select} disabled:opacity-50`}
      >
        <option value="">{value.periodId ? 'UC / disciplina (opcional)' : 'Escolha o período para ver as UCs'}</option>
        {options.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
      </select>
    </div>
  );
};

export default RoteiroClassPicker;
