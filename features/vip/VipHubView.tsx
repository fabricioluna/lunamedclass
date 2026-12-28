import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, CalendarDays, ChevronRight, Clock, Compass, Crown, FileQuestion, Lock, Stethoscope } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface VipItem {
  title: string;
  description: string;
  icon: React.ReactElement;
  to?: string; // sem rota = em breve
}

const VIP_ITEMS: VipItem[] = [
  { title: 'Plantão Virtual', description: 'Atenda pacientes virtuais na UBS, na Emergência e no Consultório, com um preceptor ao seu lado.', icon: <Stethoscope size={26} />, to: '/simulators' },
  { title: 'Banco de questões', description: 'Questões no estilo Enamed e residência, por área e subárea.', icon: <FileQuestion size={26} />, to: '/vip/questoes' },
  { title: 'Roteiros de prática', description: 'Monte e estude roteiros de anatomia e histologia com as suas fotos.', icon: <BookOpenCheck size={26} />, to: '/roteiros' },
  { title: 'Congressos', description: 'Agenda dos congressos nacionais, com datas e prazos de resumo.', icon: <CalendarDays size={26} />, to: '/medical-events' },
  { title: 'Qual a minha especialidade?', description: 'Teste de perfil para descobrir as áreas que combinam com você.', icon: <Compass size={26} />, to: '/career-quiz' },
];

// Vitrine da porta VIP: qualquer visitante vê o que existe. Quem barra o conteúdo é a rota de cada
// item (login + VipOnly) e, para dado de verdade, firestore.rules e o servidor.
const VipHubView: React.FC = () => {
  const { currentUser, isVip, isAdmin, vipUntil, isLoadingAuth } = useAuth();
  const unlocked = isVip || isAdmin;

  return (
    <div className="max-w-6xl w-full mx-auto px-4 py-10 animate-in fade-in duration-500">
      <div className="rounded-[2rem] bg-[#003366] text-white p-8 md:p-10 mb-8 flex flex-col md:flex-row md:items-center gap-6">
        <span className="w-14 h-14 shrink-0 rounded-2xl bg-[#D4A017] text-[#003366] flex items-center justify-center"><Crown size={28} /></span>
        <div className="flex-grow">
          <h1 className="text-3xl font-black tracking-tight">LunaMed VIP</h1>
          <p className="mt-2 text-sm text-blue-100 leading-relaxed">
            {isLoadingAuth ? 'Conferindo sua assinatura...'
              : isVip && vipUntil ? `Sua assinatura vale até ${vipUntil.toLocaleDateString('pt-BR')}.`
              : isAdmin ? 'Acesso de administrador.'
              : currentUser ? 'Sua conta ainda não é VIP. Para assinar, fale com o administrador.'
              : 'Veja o que o assinante tem. Para assinar, crie sua conta e fale com o administrador.'}
          </p>
        </div>
        {!isLoadingAuth && !currentUser && (
          <Link to="/vip/entrar" className="shrink-0 text-center bg-[#D4A017] text-[#003366] px-6 py-4 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-white transition-all">
            Entrar ou criar conta
          </Link>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {VIP_ITEMS.map((item) => {
          const content = (
            <>
              <div className="flex items-start justify-between mb-5">
                <span className="w-12 h-12 rounded-xl bg-[#003366]/5 text-[#003366] flex items-center justify-center">{item.icon}</span>
                {!item.to
                  ? <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 text-gray-600 px-3 py-1 text-[10px] font-black uppercase tracking-widest"><Clock size={11} /> Em breve</span>
                  : !unlocked && !isLoadingAuth && <span className="inline-flex items-center gap-1 rounded-full bg-[#D4A017]/15 text-[#8a6500] px-3 py-1 text-[10px] font-black uppercase tracking-widest"><Lock size={11} /> VIP</span>}
              </div>
              <h2 className="text-lg font-black text-[#003366]">{item.title}</h2>
              <p className="mt-2 text-sm text-gray-600 leading-relaxed flex-grow">{item.description}</p>
              {item.to && unlocked && (
                <span className="mt-5 inline-flex items-center gap-1 text-xs font-black uppercase tracking-widest text-[#8a6500]">Abrir <ChevronRight size={14} /></span>
              )}
            </>
          );
          const box = 'flex flex-col bg-white rounded-2xl border p-6 shadow-sm';
          return item.to
            ? <Link key={item.title} to={item.to} className={`${box} border-gray-200 hover:border-[#D4A017] hover:shadow-md transition-all`}>{content}</Link>
            : <div key={item.title} className={`${box} border-gray-100 opacity-80`}>{content}</div>;
        })}
      </div>
    </div>
  );
};

export default VipHubView;
