import { useState, useEffect, lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from '../features/auth/ProtectedRoute';
import VipOnly from '../features/roteiros/VipOnly';
import { canAccessPeriod } from '../utils/periodAccess';
import { sortPeriods } from '../utils/periodList';

// ============================================================================
// CODE SPLITTING (LAZY LOADING) - PADRÃO BIG TECH
// ============================================================================
const EntranceView = lazy(() => import('../features/entrance/EntranceView'));
const VipHubView = lazy(() => import('../features/vip/VipHubView'));
const PeriodSelectionView = lazy(() => import('../views/PeriodSelectionView'));
const HomeView = lazy(() => import('../views/HomeView'));
const DisciplineView = lazy(() => import('../views/DisciplineView'));
const QuizSetupView = lazy(() => import('../features/quiz/QuizSetupView'));
const QuizView = lazy(() => import('../features/quiz/QuizView'));
const AdminView = lazy(() => import('../features/admin/AdminView'));
const SummariesListView = lazy(() => import('../features/materials/SummariesListView'));
const OsceView = lazy(() => import('../features/osce/OsceView'));
const OsceExamView = lazy(() => import('../features/osce/OsceExamView'));
const BankView = lazy(() => import('../features/bank/BankView'));
const OsceSetupView = lazy(() => import('../features/osce/OsceSetupView'));
const RoteirosHomeView = lazy(() => import('../features/roteiros/RoteirosHomeView'));
const RoteiroEditorView = lazy(() => import('../features/roteiros/RoteiroEditorView'));
const RoteiroStudyView = lazy(() => import('../features/roteiros/RoteiroStudyView'));
const CalculatorsView = lazy(() => import('../views/CalculatorsView'));
const CareerQuiz = lazy(() => import('../components/CareerQuiz'));
const SimulatorsView = lazy(() => import('../views/SimulatorsView'));
const AreaQuizSetupView = lazy(() => import('../features/simulators/AreaQuizSetupView'));
const TeoricoAreaListView = lazy(() => import('../features/simulators/TeoricoAreaListView'));
const SurveyView = lazy(() => import('../views/SurveyView'));
const SurveyReportView = lazy(() => import('../views/SurveyReportView'));
const MedicalEventsView = lazy(() => import('../views/MedicalEventsView'));
const StudentDashboardView = lazy(() => import('../views/StudentDashboardView'));
const PlantaoDoorView = lazy(() => import('../features/plantao/PlantaoDoorView'));
const PlantaoAttendanceView = lazy(() => import('../features/plantao/PlantaoAttendanceView'));

import { Question, StaticOsceStation, SimulationInfo, AcademicUnit } from '../types';
import { PERIODS } from '../data/periods';
import { saveQuizResult } from '../services/resultsService';
import { submitSurvey } from '../services/surveyService';
import { fetchOsceStationById } from '../services/osceService';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';

// ============================================================================
// HELPER PARA EXTRAIR A UNIDADE DA URL (?unit=N1)
// ============================================================================
const useAcademicUnit = (): AcademicUnit => {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  return (params.get('unit') as AcademicUnit) || 'N1';
};

// ============================================================================
// LOADER INLINE REUTILIZÁVEL (fetch por ID na rota de execução do OSCE)
// ============================================================================
const InlineSpinner = ({ label }: { label: string }) => (
  <div className="flex-grow flex flex-col items-center justify-center p-6 bg-[#f4f7f6]">
    <div className="w-12 h-12 border-4 border-[#003366]/10 border-t-[#D4A017] rounded-full animate-spin mb-4"></div>
    <h3 className="text-[#003366] font-black uppercase tracking-widest text-xs">{label}</h3>
  </div>
);

// ============================================================================
// FLUXOS DE ROTEAMENTO (MOTOR DE PROGRESSÃO CURRICULAR E ISOLAMENTO ESTrito)
// ============================================================================

// Quem entra pela porta VIP pode ser de fora da FMS: não pedimos período.
const VipRoute = ({ children }: { children: ReactNode }) => (
  <ProtectedRoute askPeriod={false} area="LunaMed VIP">{children}</ProtectedRoute>
);

const PeriodFlow = () => {
  const navigate = useNavigate();
  const { periods } = useData();
  const { userProfile, isLoadingAuth } = useAuth();

  if (isLoadingAuth || !userProfile) return null;

  // Só pula direto pro período de casa quando não há período extra pra escolher — com
  // extraPeriodIds preenchido (ex.: monitor de outro período, liberado pelo admin em
  // AdminUserAccess), o aluno precisa ver esta tela pra navegar entre os períodos liberados.
  if (userProfile.role === 'student' && userProfile.periodId && !userProfile.extraPeriodIds?.length) {
    return <Navigate to={`/periodo/${userProfile.periodId}`} replace />;
  }

  const handleSelectPeriod = (periodId: string) => {
    navigate(`/periodo/${periodId}`);
  };

  // Com período de casa definido, mostra só o que o aluno pode acessar (próprio + extras) —
  // sem isso, a lista completa deixaria clicável um período que a rota vai barrar de volta.
  const visiblePeriods = userProfile.role === 'student' && userProfile.periodId
    ? periods.filter(p => canAccessPeriod(userProfile, p.id))
    : periods;

  return <PeriodSelectionView periods={sortPeriods(visiblePeriods)} onSelectPeriod={handleSelectPeriod} />;
};

const HomeFlow = () => {
  const { periodId } = useParams();
  const navigate = useNavigate();
  const { disciplines } = useData();
  const { userProfile } = useAuth();

  const period = PERIODS.find(p => p.id === periodId);
  if (!period) return <Navigate to="/fms" replace />;

  if (periodId && !canAccessPeriod(userProfile, periodId)) {
    return <Navigate to={`/periodo/${userProfile?.periodId}`} replace />;
  }

  const periodDiscs = disciplines.filter(d => d.periodId === periodId);
  return <HomeView period={period} disciplines={periodDiscs} onSelectDiscipline={(id) => navigate(`/disciplina/${id}`)} />;
};

const DisciplineFlow = () => {
  const { disciplineId } = useParams();
  const navigate = useNavigate();
  const { disciplines } = useData();
  const { userProfile } = useAuth();

  const discipline = disciplines.find(d => d.id === disciplineId);
  if (!discipline) return <Navigate to="/" replace />;

  if (!canAccessPeriod(userProfile, discipline.periodId)) {
    return <Navigate to={`/periodo/${userProfile?.periodId}`} replace />;
  }

  const handleSelectOption = (type: string, unit?: AcademicUnit) => {
    const base = `/disciplina/${disciplineId}`;
    const query = unit ? `?unit=${unit}` : '';

    if (type === 'quiz-setup') navigate(`${base}/simulado${query}`);
    if (type === 'summaries-list') navigate(`${base}/materiais${query}`);
    if (type === 'osce') navigate(`${base}/osce${query}`);
  };

  return <DisciplineView disciplineId={disciplineId!} disciplines={disciplines} onSelectOption={handleSelectOption} />;
};

// --- SIMULADO: SETUP (rota inalterada) ---
const QuizFlow = () => {
  const { disciplineId } = useParams();
  const unit = useAcademicUnit();
  const navigate = useNavigate();
  const { disciplines } = useData();
  const { currentUser } = useAuth();
  const discipline = disciplines.find(d => d.id === disciplineId);

  if (!discipline) return <Navigate to="/" replace />;

  return (
    <QuizSetupView
      discipline={discipline}
      selectedUnit={unit}
      userId={currentUser?.uid}
      onBack={() => navigate(-1)}
      onStart={() => navigate(`/disciplina/${disciplineId}/simulado/executar${unit ? `?unit=${unit}` : ''}`)}
    />
  );
};

// --- SIMULADO: EXECUÇÃO (rota nova) ---
// QuizSetupView já grava as questões escolhidas no localStorage antes de chamar onStart
// (todo caminho: início normal ou "continuar simulado salvo") — só precisamos ler de volta.
const QuizExecFlow = () => {
  const { disciplineId } = useParams();
  const unit = useAcademicUnit();
  const navigate = useNavigate();
  const { disciplines } = useData();
  const { currentUser } = useAuth();
  const discipline = disciplines.find(d => d.id === disciplineId);

  const questionsKey = `quiz_questions_${disciplineId}_${unit}`;
  const [questions] = useState<Question[] | null>(() => {
    const raw = localStorage.getItem(questionsKey);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
    } catch {
      return null;
    }
  });

  if (!discipline) return <Navigate to="/" replace />;
  if (!questions) {
    return <Navigate to={`/disciplina/${disciplineId}/simulado${unit ? `?unit=${unit}` : ''}`} replace />;
  }

  return (
    <QuizView
      questions={questions}
      discipline={discipline}
      unit={unit}
      userId={currentUser?.uid}
      onBack={() => navigate(-1)}
      onSaveResult={(score, total, title, type, time, details) => {
        if (currentUser) saveQuizResult({ userId: currentUser.uid, userEmail: currentUser.email, score, total, date: new Date().toLocaleString(), discipline: discipline.id, unit, quizTitle: title || 'Misto', type: type || 'teorico', timeSpent: time || 0, details: details || [] });
      }}
    />
  );
};

// --- OSCE: LISTA DE ESTAÇÕES ---
// Só HabMed tem OSCE, e só no formato estático (decisão do usuário em 2026-12-21).
const OsceSetupFlow = () => {
  const { disciplineId } = useParams();
  const [searchParams] = useSearchParams();
  const unit = useAcademicUnit();
  const navigate = useNavigate();
  const { disciplines } = useData();
  const discipline = disciplines.find(d => d.id === disciplineId);

  if (!discipline) return <Navigate to="/" replace />;
  if (discipline.category !== 'HABMED') return <Navigate to={`/disciplina/${disciplineId}`} replace />;

  return (
    <OsceSetupView
      discipline={discipline}
      selectedUnit={unit}
      onBack={() => navigate(`/disciplina/${disciplineId}`)}
      initialTheme={searchParams.get('tema') ?? undefined}
      onStartExam={() => navigate(`/disciplina/${disciplineId}/osce/prova?unit=${unit}`)}
      onStart={(station) => navigate(`/disciplina/${disciplineId}/osce/estacao/${station.firebaseId}${unit ? `?unit=${unit}` : ''}`)}
    />
  );
};

// --- OSCE: MODO PROVA ---
const OsceExamFlow = () => {
  const { disciplineId } = useParams();
  const unit = useAcademicUnit();
  const navigate = useNavigate();
  const { disciplines } = useData();
  const { currentUser } = useAuth();
  const discipline = disciplines.find(d => d.id === disciplineId);

  if (!discipline) return <Navigate to="/" replace />;
  if (discipline.category !== 'HABMED') return <Navigate to={`/disciplina/${disciplineId}`} replace />;

  return (
    <OsceExamView
      discipline={discipline}
      unit={unit}
      onBack={() => navigate(`/disciplina/${disciplineId}/osce?unit=${unit}`)}
      onSaveResult={(average, timeSpent, stationCount) => {
        if (!currentUser) return;
        saveQuizResult({ userId: currentUser.uid, userEmail: currentUser.email, score: average, total: 10, timeSpent, date: new Date().toLocaleString(), discipline: discipline.id, unit, quizTitle: `Prova OSCE (${stationCount} estações)`, type: 'osce-estatico' })
          .catch((error) => console.error('Erro ao gravar a nota da prova:', error));
      }}
    />
  );
};

// Links antigos (escolha de modo, laboratório, referências) caem na página nova equivalente.
const OldOsceSetupRedirect = () => {
  const { disciplineId } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/disciplina/${disciplineId}/osce${search}`} replace />;
};
const ToDisciplineRedirect = () => {
  const { disciplineId } = useParams();
  return <Navigate to={`/disciplina/${disciplineId}`} replace />;
};

// --- OSCE: EXECUÇÃO DA ESTAÇÃO (rota nova) ---
// Busca a estação por ID no Firestore (sobrevive a F5). Estações de RPG Guiado continuam no banco,
// arquivadas: o link delas volta para a lista.
type OsceExecState =
  | { status: 'loading' }
  | { status: 'ready'; station: StaticOsceStation }
  | { status: 'not-found' };

const OsceExecFlow = () => {
  const { disciplineId, stationId } = useParams();
  const unit = useAcademicUnit();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [state, setState] = useState<OsceExecState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });

    if (!stationId) {
      setState({ status: 'not-found' });
      return;
    }

    fetchOsceStationById(stationId)
      .then((station) => {
        if (cancelled) return;
        setState(station?.mode === 'clinical' ? { status: 'ready', station } : { status: 'not-found' });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'not-found' });
      });

    return () => { cancelled = true; };
  }, [stationId]);

  if (state.status === 'loading') return <InlineSpinner label="Carregando estação..." />;
  if (state.status === 'not-found') {
    return <Navigate to={`/disciplina/${disciplineId}/osce${unit ? `?unit=${unit}` : ''}`} replace />;
  }

  const { station } = state;
  const onBack = () => navigate(-1);

  return (
    <OsceView
      station={station}
      onBack={onBack}
      onSaveResult={(score, total, time) => {
        if (currentUser) {
          saveQuizResult({ userId: currentUser.uid, userEmail: currentUser.email, score, total, timeSpent: time, date: new Date().toLocaleString(), discipline: station.disciplineId, unit, quizTitle: station.title, type: 'osce-estatico' })
            .catch((error) => console.error('Erro ao gravar a nota do OSCE:', error));
        }
      }}
    />
  );
};

// --- SIMULADORES › SIMULADO TEÓRICO POR ÁREA: SETUP (Etapa 6) ---
// /simulators (tipos) e /simulators/teorico (áreas) são públicas, mas configurar/executar
// exige login (ProtectedRoute) — mesmo padrão de acesso do resto do app; só a navegação até
// aqui é aberta (D6-style).
const AreaSetupFlow = () => {
  const { areaId } = useParams();
  const navigate = useNavigate();
  const { areasConhecimento } = useData();
  const area = areasConhecimento.find(a => a.id === areaId);

  if (!area) return <Navigate to="/simulators/teorico" replace />;

  return (
    <AreaQuizSetupView
      areaId={area.id}
      areaLabel={area.label}
      onBack={() => navigate(-1)}
      onStart={() => navigate(`/simulators/teorico/${area.id}/executar`)}
    />
  );
};

// --- SIMULADORES › SIMULADO TEÓRICO POR ÁREA: EXECUÇÃO (Etapa 6) ---
// Reaproveita QuizView sem modificação — só usa discipline.title/.references (confirmado por
// leitura), então um objeto sintético satisfazendo SimulationInfo resolve sem tocar no componente.
const AreaExecFlow = () => {
  const { areaId } = useParams();
  const navigate = useNavigate();
  const { areasConhecimento } = useData();
  const { currentUser } = useAuth();
  const area = areasConhecimento.find(a => a.id === areaId);

  const questionsKey = `quiz_questions_area_${areaId}`;
  const [questions] = useState<Question[] | null>(() => {
    const raw = localStorage.getItem(questionsKey);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
    } catch {
      return null;
    }
  });

  if (!area) return <Navigate to="/simulators/teorico" replace />;
  if (!questions) return <Navigate to={`/simulators/teorico/${area.id}`} replace />;

  const syntheticDiscipline: SimulationInfo = {
    id: area.id,
    periodId: '',
    title: area.label,
    category: 'UC',
    description: '',
    meta: '',
    icon: '📚',
    status: 'active',
    themes: [],
  };

  return (
    <QuizView
      questions={questions}
      discipline={syntheticDiscipline}
      onBack={() => navigate(-1)}
      onSaveResult={(score, total, _title, type, time, details) => {
        if (currentUser) {
          saveQuizResult({
            userId: currentUser.uid,
            userEmail: currentUser.email,
            score,
            total,
            date: new Date().toLocaleString(),
            discipline: area.id,
            quizTitle: area.label,
            type: type || 'teorico',
            timeSpent: time || 0,
            details: details || [],
          });
        }
      }}
    />
  );
};

const MaterialsFlow = () => {
  const { disciplineId } = useParams();
  const unit = useAcademicUnit();
  const navigate = useNavigate();
  const { disciplines } = useData();
  const discipline = disciplines.find(d => d.id === disciplineId);

  if (!discipline) return <Navigate to="/" replace />;

  return <SummariesListView disciplineId={discipline.id} disciplines={disciplines} selectedUnit={unit} onBack={() => navigate(-1)} />;
};

// ============================================================================
// LOADER DE SUSPENSE REUTILIZÁVEL (UI LIMPA)
// ============================================================================
const SuspenseLoader = () => (
  <div className="flex-grow flex flex-col items-center justify-center p-6 bg-[#f4f7f6]">
    <div className="w-12 h-12 border-4 border-[#003366]/20 border-t-[#D4A017] rounded-full animate-spin mb-4"></div>
    <h2 className="text-[#003366] font-black uppercase tracking-widest text-xs">A Carregar Módulo...</h2>
  </div>
);

// ============================================================================
// APP ROUTER COM LAZY LOADING APLICADO
// ============================================================================
const AppRoutes: React.FC = () => {
  return (
    <Router>
      <AppLayout>
        <Suspense fallback={<SuspenseLoader />}>
          <Routes>
            {/* Públicas de propósito (2026-12-28): só apresentam as portas, sem dado nenhum. */}
            <Route path="/" element={<EntranceView />} />
            <Route path="/vip" element={<VipHubView />} />
            <Route path="/vip/entrar" element={<VipRoute><Navigate to="/vip" replace /></VipRoute>} />

            <Route path="/vip/questoes" element={<VipRoute><BankView /></VipRoute>} />

            <Route path="/fms" element={<ProtectedRoute area="Alunos FMS"><PeriodFlow /></ProtectedRoute>} />
            <Route path="/periodo/:periodId" element={<ProtectedRoute><HomeFlow /></ProtectedRoute>} />
            <Route path="/disciplina/:disciplineId" element={<ProtectedRoute><DisciplineFlow /></ProtectedRoute>} />

            <Route path="/disciplina/:disciplineId/simulado" element={<ProtectedRoute><QuizFlow /></ProtectedRoute>} />
            <Route path="/disciplina/:disciplineId/simulado/executar" element={<ProtectedRoute><QuizExecFlow /></ProtectedRoute>} />

            <Route path="/disciplina/:disciplineId/osce" element={<ProtectedRoute><OsceSetupFlow /></ProtectedRoute>} />
            <Route path="/disciplina/:disciplineId/osce/configurar/:mode" element={<OldOsceSetupRedirect />} />
            <Route path="/disciplina/:disciplineId/osce/prova" element={<ProtectedRoute><OsceExamFlow /></ProtectedRoute>} />
            <Route path="/disciplina/:disciplineId/osce/estacao/:stationId" element={<ProtectedRoute><OsceExecFlow /></ProtectedRoute>} />

            <Route path="/disciplina/:disciplineId/lab" element={<ToDisciplineRedirect />} />
            <Route path="/disciplina/:disciplineId/lab/simulacao/:simId" element={<ToDisciplineRedirect />} />

            <Route path="/disciplina/:disciplineId/materiais" element={<ProtectedRoute><MaterialsFlow /></ProtectedRoute>} />
            <Route path="/disciplina/:disciplineId/referencias" element={<ToDisciplineRedirect />} />

            <Route path="/admin" element={<ProtectedRoute askPeriod={false}><AdminView onBack={() => window.history.back()} /></ProtectedRoute>} />

            {/* ROTA DO DASHBOARD DO ALUNO */}
            <Route path="/roteiros" element={<VipRoute><RoteirosHomeView /></VipRoute>} />
            <Route path="/roteiros/:roteiroId" element={<VipRoute><RoteiroEditorView /></VipRoute>} />
            <Route path="/roteiros/:roteiroId/estudar" element={<VipRoute><RoteiroStudyView /></VipRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute askPeriod={false}><StudentDashboardView onBack={() => window.history.back()} /></ProtectedRoute>} />

            <Route path="/survey" element={
              <SurveyView
                onBack={() => window.location.href = '/'}
                onSaveResult={(data) => {
                  submitSurvey(data.unit, data.answers);
                }}
              />
            } />

            <Route path="/survey-report" element={
              <SurveyReportView onBack={() => window.location.href = '/'} />
            } />

            <Route path="/calculators" element={<CalculatorsView onBack={() => window.history.back()} />} />
            <Route path="/career-quiz" element={<VipRoute><VipOnly message="O teste de especialidade é um recurso VIP. Para virar VIP, fale com o administrador."><CareerQuiz onBack={() => window.history.back()} /></VipOnly></VipRoute>} />
            <Route path="/medical-events" element={<VipRoute><VipOnly message="A agenda de congressos é um recurso VIP. Para virar VIP, fale com o administrador."><MedicalEventsView /></VipOnly></VipRoute>} />
            <Route path="/simulators" element={<SimulatorsView />} />
            <Route path="/simulators/teorico" element={<TeoricoAreaListView />} />
            <Route path="/simulators/teorico/:areaId" element={<ProtectedRoute><AreaSetupFlow /></ProtectedRoute>} />
            <Route path="/simulators/teorico/:areaId/executar" element={<ProtectedRoute><AreaExecFlow /></ProtectedRoute>} />
            <Route path="/simulators/:typeSlug" element={<Navigate to="/simulators" replace />} />
            <Route path="/plantao/:door" element={<VipRoute><PlantaoDoorView /></VipRoute>} />
            <Route path="/plantao/:door/:caseId" element={<VipRoute><PlantaoAttendanceView /></VipRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppLayout>
    </Router>
  );
};

export default AppRoutes;
