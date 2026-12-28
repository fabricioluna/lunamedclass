import React, { useState } from 'react';
import { Flag } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { DuplicateReportError, sendReport } from '../services/reportsService';
import { MAX_REPORT_COMMENT, REPORT_REASONS } from '../utils/reports';
import type { ReportReason, ReportSource } from '../types';

interface ReportButtonProps {
  source: ReportSource;
  itemId: string;
  itemText: string;
  disciplineId?: string;
}

// Quem usa deve passar key={itemId}: trocar de questão fecha e limpa o formulário.
const ReportButton: React.FC<ReportButtonProps> = ({ source, itemId, itemText, disciplineId }) => {
  const { currentUser } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('answer');
  const [comment, setComment] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'duplicate' | 'error'>('idle');

  if (!currentUser) return null;

  const handleSend = async () => {
    setStatus('sending');
    try {
      await sendReport({ userId: currentUser.uid, source, itemId, itemText, disciplineId, reason, comment });
      setStatus('sent');
    } catch (error) {
      if (!(error instanceof DuplicateReportError)) console.error('Erro ao enviar aviso:', error);
      setStatus(error instanceof DuplicateReportError ? 'duplicate' : 'error');
    }
  };

  if (status === 'sent' || status === 'duplicate') {
    return (
      <p role="status" className="text-xs font-bold text-green-700">
        {status === 'sent' ? 'Aviso enviado. Obrigado por ajudar a corrigir.' : 'Você já avisou sobre este item. Ele está na fila de correção.'}
      </p>
    );
  }

  if (!isOpen) {
    return (
      <button onClick={() => setIsOpen(true)} className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-red-600 transition-colors">
        <Flag size={14} /> Reportar erro
      </button>
    );
  }

  return (
    <div className="w-full bg-white border border-gray-200 rounded-2xl p-4 space-y-3 text-left">
      <label className="block text-xs font-bold text-gray-600">
        O que está errado?
        <select value={reason} onChange={(e) => setReason(e.target.value as ReportReason)} className="mt-1 w-full p-3 bg-gray-50 rounded-xl text-sm font-medium border outline-none focus:border-[#003366]">
          {REPORT_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
      </label>
      <label className="block text-xs font-bold text-gray-600">
        Conte mais, se quiser
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={MAX_REPORT_COMMENT} rows={3} className="mt-1 w-full p-3 bg-gray-50 rounded-xl text-sm font-medium border outline-none focus:border-[#003366]" />
      </label>
      {status === 'error' && <p role="alert" className="text-xs font-bold text-red-600">Não foi possível enviar agora. Tente de novo.</p>}
      <div className="flex gap-2">
        <button onClick={() => void handleSend()} disabled={status === 'sending'} className="px-5 py-3 rounded-xl bg-[#003366] text-white text-xs font-black hover:bg-[#D4A017] disabled:opacity-50 transition-colors">
          {status === 'sending' ? 'Enviando...' : 'Enviar aviso'}
        </button>
        <button onClick={() => setIsOpen(false)} className="px-5 py-3 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-100">Cancelar</button>
      </div>
    </div>
  );
};

export default ReportButton;
