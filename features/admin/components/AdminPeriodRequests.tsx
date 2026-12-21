import React from 'react';
import { CheckCircle, UserCheck, XCircle } from 'lucide-react';
import type { Period } from '../../../types';
import type { PeriodRequest } from '../../../services/authService';

interface AdminPeriodRequestsProps {
  requests: PeriodRequest[];
  periods: Period[];
  onApprove: (req: PeriodRequest) => void;
  onReject: (req: PeriodRequest) => void;
}

const AdminPeriodRequests: React.FC<AdminPeriodRequestsProps> = ({ requests, periods, onApprove, onReject }) => (
    <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 animate-in fade-in">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 bg-[#D4A017]/10 text-[#D4A017] rounded-xl">
          <UserCheck size={24} />
        </div>
        <div>
          <h2 className="text-xl font-black text-[#003366] uppercase tracking-tighter">Trocas de Período</h2>
          <p className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">O aluno troca sozinho — aqui fica o histórico. Pedidos antigos pendentes ainda podem ser aprovados.</p>
        </div>
      </div>

      {requests.length === 0 ? (
        <div className="text-center py-12 text-gray-400 font-bold uppercase tracking-widest text-xs">
          Nenhuma troca de período registrada.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map(req => {
            const isPending = req.status === 'pending';
            const currentName = periods.find(p => p.id === req.currentPeriodId)?.name || req.currentPeriodId;
            const requestedName = periods.find(p => p.id === req.requestedPeriodId)?.name || req.requestedPeriodId;

            return (
              <div key={req.id} className={`flex flex-col md:flex-row items-center justify-between p-4 rounded-2xl border ${isPending ? 'border-[#D4A017]/30 bg-[#D4A017]/5' : 'border-gray-100 bg-gray-50'}`}>
                <div className="flex flex-col mb-4 md:mb-0 w-full md:w-auto">
                  <span className="font-black text-[#003366]">{req.userName}</span>
                  <span className="text-xs text-gray-500 mb-2">{req.userEmail}</span>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest">
                    <span className="bg-gray-200 text-gray-600 px-2 py-1 rounded-md">{currentName}</span>
                    <span className="text-gray-400">➔</span>
                    <span className="bg-[#003366] text-white px-2 py-1 rounded-md">{requestedName}</span>
                  </div>
                  <span className="text-[9px] text-gray-400 mt-2">{new Date(req.timestamp).toLocaleString()}</span>
                </div>

                <div className="flex gap-2 w-full md:w-auto">
                  {isPending ? (
                    <>
                      <button onClick={() => onReject(req)} className="flex-1 md:flex-none flex items-center justify-center gap-1 bg-white border border-red-200 text-red-500 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-50 transition-all">
                        <XCircle size={14} /> Rejeitar
                      </button>
                      <button onClick={() => onApprove(req)} className="flex-1 md:flex-none flex items-center justify-center gap-1 bg-green-500 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-green-600 shadow-md transition-all">
                        <CheckCircle size={14} /> Aprovar
                      </button>
                    </>
                  ) : (
                    <div className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-1 ${req.status === 'self' ? 'bg-blue-50 text-[#003366]' : req.status === 'approved' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {req.status === 'self'
                        ? <><UserCheck size={14}/> Feita pelo aluno</>
                        : req.status === 'approved' ? <><CheckCircle size={14}/> Aprovado</> : <><XCircle size={14}/> Rejeitado</>}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
);

export default AdminPeriodRequests;
