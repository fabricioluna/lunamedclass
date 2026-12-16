import React from 'react';
import { Loader2 } from 'lucide-react';
import { remainingAttendances } from '../../utils/plantao';

interface Props {
  quota: { used: number; limit: number } | null;
  loading: boolean;
  isAdmin: boolean;
}

const QuotaBadge: React.FC<Props> = ({ quota, loading, isAdmin }) => {
  if (isAdmin) return <span className="text-[11px] font-bold text-gray-500">Administrador: sem limite de atendimentos.</span>;
  if (!quota && !loading) return null;
  if (!quota) return <span className="text-[11px] text-gray-400 flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Conferindo seus atendimentos do mês...</span>;
  const left = remainingAttendances(quota.used, quota.limit);
  return (
    <span className={`text-[11px] font-bold ${left === 0 ? 'text-red-600' : 'text-gray-600'}`}>
      Você usou {quota.used} de {quota.limit} atendimentos deste mês{left === 0 ? '. O limite renova no início do próximo mês.' : ` (restam ${left}).`}
    </span>
  );
};

export default QuotaBadge;
