import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, FlaskConical, Lock, ArrowLeft } from 'lucide-react';
import type { DynamicOsceStation, OsceStation } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { fetchAiTrialConfig, startTrialSession, trialUsesLeftToday } from '../../services/aiTrialService';
import { fetchOsceStationById } from '../../services/osceService';
import { setAiTrialSession } from '../../services/aiService';
import { TRIAL_DAILY_LIMIT } from '../../utils/aiTrial';

// Item 6.26, Fase 1: RPG com IA e Paciente Virtual só para VIP (e admin). Quem não é VIP pode
// experimentar o caso marcado como Teste de cada modo, dentro do limite de 10 por dia.
// Esta tela só orienta: quem barra de verdade é /api/chat (api/_lib/aiAccess.ts).

type GateState =
  | { status: 'checking' }
  | { status: 'allowed' }
  | { status: 'trial-offer'; usesLeft: number }
  | { status: 'starting' }
  | { status: 'trial-exhausted' }
  | { status: 'locked'; trialLinks: OsceStation[] };

const MODE_LABEL: Record<DynamicOsceStation['mode'], string> = {
  rpg: 'RPG com IA',
  ai: 'Paciente Virtual',
};

interface Props {
  station: DynamicOsceStation;
  onBack: () => void;
  children: React.ReactNode;
}

const AiAccessGate: React.FC<Props> = ({ station, onBack, children }) => {
  const { isAdmin, isVip, isLoadingAuth, currentUser } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState<GateState>({ status: 'checking' });
  const stationId = station.firebaseId ?? station.id;

  useEffect(() => {
    if (isLoadingAuth) return;
    let cancelled = false;

    if (isAdmin || isVip) {
      setAiTrialSession(null);
      setState({ status: 'allowed' });
      return;
    }

    (async () => {
      const config = await fetchAiTrialConfig();
      if (cancelled) return;

      if (config.stationIds.includes(stationId)) {
        const usesLeft = await trialUsesLeftToday().catch(() => 0);
        if (!cancelled) setState(usesLeft > 0 ? { status: 'trial-offer', usesLeft } : { status: 'trial-exhausted' });
        return;
      }

      const trialLinks = (await Promise.all(
        Object.values(config.byMode).filter((id): id is string => !!id).map((id) => fetchOsceStationById(id).catch(() => null))
      )).filter((s): s is OsceStation => !!s);
      if (!cancelled) setState({ status: 'locked', trialLinks });
    })();

    return () => { cancelled = true; };
  }, [isLoadingAuth, isAdmin, isVip, stationId]);

  // Sair da estação encerra o uso da sessão de Teste neste navegador.
  useEffect(() => () => setAiTrialSession(null), []);

  const handleStartTrial = async () => {
    setState({ status: 'starting' });
    try {
      const sessionId = await startTrialSession(stationId);
      if (!sessionId) {
        setState({ status: 'trial-exhausted' });
        return;
      }
      setAiTrialSession(sessionId);
      setState({ status: 'allowed' });
    } catch (error) {
      console.error('Erro ao iniciar o caso de Teste:', error);
      setState({ status: 'trial-exhausted' });
    }
  };

  if (state.status === 'allowed') return <>{children}</>;

  const card = (icon: React.ReactNode, title: string, body: React.ReactNode, actions?: React.ReactNode) => (
    <div className="max-w-lg mx-auto my-10 px-4">
      <div className="bg-white rounded-[2rem] border shadow-sm p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#D4A017]/10 text-[#D4A017] flex items-center justify-center">{icon}</div>
        <h2 className="text-2xl font-black text-[#003366] uppercase tracking-tighter">{title}</h2>
        <div className="text-sm text-gray-600 font-medium mt-3 leading-relaxed space-y-2">{body}</div>
        <div className="mt-6 flex flex-col gap-2">
          {actions}
          <button onClick={onBack} className="flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest text-gray-400 hover:text-[#003366] py-2">
            <ArrowLeft size={14} /> Voltar
          </button>
        </div>
      </div>
    </div>
  );

  if (state.status === 'checking' || state.status === 'starting') {
    return (
      <div className="py-20 flex justify-center">
        <div className="w-8 h-8 border-4 border-[#003366]/10 border-t-[#D4A017] rounded-full animate-spin" />
      </div>
    );
  }

  if (state.status === 'trial-offer') {
    return card(
      <FlaskConical size={30} />,
      'Caso de Teste',
      <>
        <p>
          Este é o caso gratuito do <strong>{MODE_LABEL[station.mode]}</strong>, para você experimentar a simulação com IA.
        </p>
        <p className="text-xs text-gray-500">
          Restam <strong>{state.usesLeft} de {TRIAL_DAILY_LIMIT}</strong> testes hoje, somando todos os usuários. O caso vale por 1 hora depois de iniciado.
        </p>
      </>,
      <button onClick={handleStartTrial} className="w-full bg-[#003366] text-white py-4 rounded-xl font-black uppercase tracking-widest shadow-lg hover:bg-[#D4A017] hover:text-[#003366] transition-all">
        Começar o teste
      </button>
    );
  }

  if (state.status === 'trial-exhausted') {
    return card(
      <FlaskConical size={30} />,
      'Testes de hoje esgotados',
      <p>Os testes gratuitos de hoje acabaram. Volte amanhã ou fale com o administrador sobre o acesso VIP.</p>
    );
  }

  return card(
    <Crown size={30} />,
    'Exclusivo VIP',
    <>
      <p>
        O <strong>{MODE_LABEL[station.mode]}</strong> usa inteligência artificial e é exclusivo para usuários VIP.
        {!currentUser && ' Se você já é VIP, entre na sua conta.'}
      </p>
      <p className="text-xs text-gray-500 flex items-center justify-center gap-1">
        <Lock size={12} /> Para virar VIP, fale com o administrador.
      </p>
    </>,
    state.trialLinks.map((trial) => (
      <button
        key={trial.firebaseId ?? trial.id}
        onClick={() => navigate(`/disciplina/${trial.disciplineId}/osce/estacao/${trial.firebaseId ?? trial.id}`)}
        className="w-full bg-[#003366] text-white py-3 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-[#D4A017] hover:text-[#003366] transition-all"
      >
        Experimentar o caso de Teste{trial.mode === 'rpg' || trial.mode === 'ai' ? ` — ${MODE_LABEL[trial.mode]}` : ''}
      </button>
    ))
  );
};

export default AiAccessGate;
