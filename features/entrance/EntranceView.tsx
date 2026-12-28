import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Crown, GraduationCap } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';

// Primeira tela do site: duas portas (decisão do usuário em 2026-12-21). É pública e não depende
// de login nem de dado do Firestore para aparecer.
const EntranceView: React.FC = () => {
  const { userProfile, isVip } = useAuth();
  const { periods } = useData();
  const myPeriod = periods.find((p) => p.id === userProfile?.periodId)?.name;

  return (
    <div className="flex-grow flex flex-col justify-center max-w-5xl w-full mx-auto px-4 py-10 md:py-16 animate-in fade-in duration-500">
      <div className="text-center mb-10">
        <h1 className="text-3xl md:text-5xl font-black text-[#003366] tracking-tighter">
          Bem-vindo ao Luna<span className="text-[#D4A017]">Med</span>
        </h1>
        <p className="mt-3 text-gray-500 text-sm md:text-base">Seu monitor virtual no estudo da medicina. Por onde você quer entrar?</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Link to="/vip" className="group flex flex-col rounded-[2rem] p-8 md:p-10 bg-[#003366] text-white border-2 border-[#003366] hover:border-[#D4A017] shadow-xl transition-all">
          <span className="w-14 h-14 rounded-2xl bg-[#D4A017] text-[#003366] flex items-center justify-center mb-6"><Crown size={28} /></span>
          <h2 className="text-2xl md:text-3xl font-black tracking-tight">LunaMed VIP</h2>
          <p className="mt-3 text-sm text-blue-100 leading-relaxed flex-grow">
            Plantão Virtual, roteiros de prática, congressos e teste de especialidade. Em breve, banco de questões. Para assinantes de qualquer faculdade.
          </p>
          <span className="mt-8 inline-flex items-center gap-2 text-[#D4A017] text-xs font-black uppercase tracking-widest">
            {isVip ? 'Abrir minha área' : 'Conhecer'} <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
          </span>
        </Link>

        <Link to="/fms" className="group flex flex-col rounded-[2rem] p-8 md:p-10 bg-white text-[#003366] border-2 border-gray-200 hover:border-[#D4A017] shadow-xl transition-all">
          <span className="w-14 h-14 rounded-2xl bg-[#003366]/10 flex items-center justify-center mb-6"><GraduationCap size={28} /></span>
          <h2 className="text-2xl md:text-3xl font-black tracking-tight">Alunos FMS</h2>
          <p className="text-xs font-bold text-[#8a6500] mt-1">Faculdade de Medicina do Sertão</p>
          <p className="mt-3 text-sm text-gray-600 leading-relaxed flex-grow">
            Simulados teóricos, OSCE e materiais do 1º ao 12º período, separados por disciplina.
          </p>
          <span className="mt-8 inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest">
            {myPeriod ? `Ir para o ${myPeriod}` : 'Entrar'} <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
          </span>
        </Link>
      </div>

      <p className="mt-8 text-center text-xs text-gray-500">Produção independente.</p>
    </div>
  );
};

export default EntranceView;
