import React from 'react';
import { AREAS, hintTypesListId, type RoteiroArea } from '../../utils/roteiroArea';

// Escolha do tipo de cada uma das 3 dicas (origem, inserção, ação...). O tipo vira o título do
// card da dica, como no Lab (item 6.25). Aceita tipo digitado fora da lista. As sugestões
// dependem da área (anatomia, histologia).

export const HintTypesDatalist: React.FC<{ area: RoteiroArea }> = ({ area }) => (
  <datalist id={hintTypesListId(area)}>
    {AREAS[area].hintTypeOptions.map((t) => <option key={t} value={t} />)}
  </datalist>
);

const HintTypesPicker: React.FC<{ value: string[]; onChange: (next: string[]) => void; area: RoteiroArea; compact?: boolean }> = ({ value, onChange, area, compact }) => (
  <div className={`grid gap-2 ${compact ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-3'}`}>
    {[0, 1, 2].map((i) => (
      <label key={i} className="flex flex-col gap-1">
        {!compact && <span className="text-[9px] font-black uppercase tracking-widest text-gray-400">Dica {i + 1}</span>}
        <input
          list={hintTypesListId(area)}
          value={value[i] ?? ''}
          onChange={(e) => onChange([0, 1, 2].map((j) => (j === i ? e.target.value : value[j] ?? '')))}
          placeholder="Tipo da dica"
          maxLength={30}
          className="p-2.5 bg-white rounded-lg border border-gray-200 text-xs font-bold text-[#003366] outline-none focus:border-[#D4A017]"
        />
      </label>
    ))}
    <HintTypesDatalist area={area} />
  </div>
);

export default HintTypesPicker;
