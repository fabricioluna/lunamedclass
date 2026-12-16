import React from 'react';
import { Crown } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

// Telas de roteiro são VIP (item 6.26). Aqui só se orienta; quem barra é firestore.rules e
// storage.rules.
const ROTEIRO_MESSAGE = 'Montar o próprio roteiro de anatomia, com fotos e marcações, é um recurso VIP. Para virar VIP, fale com o administrador.';

const VipOnly: React.FC<{ children: React.ReactNode; message?: string }> = ({ children, message = ROTEIRO_MESSAGE }) => {
  const { isVip, isAdmin } = useAuth();
  if (isVip || isAdmin) return <>{children}</>;
  return (
    <div className="max-w-lg mx-auto my-12 px-4">
      <div className="bg-white rounded-[2rem] border shadow-sm p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#D4A017]/10 text-[#D4A017] flex items-center justify-center"><Crown size={30} /></div>
        <h2 className="text-2xl font-black text-[#003366] uppercase tracking-tighter">Exclusivo VIP</h2>
        <p className="text-sm text-gray-600 font-medium mt-3 leading-relaxed">
          {message}
        </p>
      </div>
    </div>
  );
};

export default VipOnly;
