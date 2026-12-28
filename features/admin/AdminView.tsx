import React, { useState, useEffect } from 'react';
import { Question, QuestionReport, OsceStation, LabSimulation, QuizResult, AcademicUnit } from '../../types';
import { BarChart3, FileText, ClipboardList, Stethoscope, Lock, ShieldAlert, Tags, Shield, UserCog, Bot, Trash2, Home, Crown, Flag } from 'lucide-react';

import { useData } from '../../contexts/DataContext';
import { useAuth } from '../../contexts/AuthContext';
import { PeriodRequest } from '../../services/authService';
import * as adminService from '../../services/adminService';
import * as questionsService from '../../services/questionsService';
import * as osceService from '../../services/osceService';
import * as labService from '../../services/labService';
import * as resultsService from '../../services/resultsService';
import * as configService from '../../services/configService';
import { subscribeToReports } from '../../services/reportsService';
import { isClassified } from '../../utils/classification';
import { isCountedResultType } from '../../utils/resultsPolicy';

import AdminStats from './components/AdminStats';
import AdminMaterials from './components/AdminMaterials';
import AdminQuestions from './components/AdminQuestions';
import AdminLabErase from './components/AdminLabErase';
import AdminPeriodRequests from './components/AdminPeriodRequests';
import AdminOsce from './components/AdminOsce';
import AdminAiModels from './components/AdminAiModels';
import AdminThemes from './components/AdminThemes';
import AdminDisciplines from './components/AdminDisciplines';
import AdminSubareas from './components/AdminSubareas';
import AdminClassify from './components/AdminClassify';
import AdminPeriods from './components/AdminPeriods';
import AdminUserAccess from './components/AdminUserAccess';
import AdminOverview from './components/AdminOverview';
import AdminReports from './components/AdminReports';
import AdminBank from './components/AdminBank';

type AdminTab = 'overview' | 'bank' | 'reports' | 'users' | 'stats' | 'access' | 'periods' | 'classification' | 'questions' | 'osce' | 'materials' | 'plantao' | 'lab';

interface AdminViewProps {
  onBack: () => void;
}

const AdminView: React.FC<AdminViewProps> = ({ onBack }) => {
  const { periods, disciplines, subareasConhecimento } = useData();
  const { isAdmin, isLoadingAuth } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const [adminQuestions, setAdminQuestions] = useState<Question[]>([]);
  const [adminOsceStations, setAdminOsceStations] = useState<OsceStation[]>([]);
  const [adminLabSimulations, setAdminLabSimulations] = useState<LabSimulation[]>([]);
  const [adminQuizResults, setAdminQuizResults] = useState<QuizResult[]>([]);
  const [adminRequests, setAdminRequests] = useState<PeriodRequest[]>([]);
  const [adminReports, setAdminReports] = useState<QuestionReport[]>([]);

  useEffect(() => {
    if (!isAdmin) return;

    const unsubscribes = [
      questionsService.subscribeToQuestions(setAdminQuestions),
      osceService.subscribeToOsceStations(setAdminOsceStations),
      labService.subscribeToLabSimulations(setAdminLabSimulations),
      resultsService.subscribeToAllResults(setAdminQuizResults),
      adminService.subscribeToPeriodRequests(setAdminRequests),
      subscribeToReports(setAdminReports),
    ];

    return () => unsubscribes.forEach(unsub => unsub());
  }, [isAdmin]);

  // =========================================================================
  // FUNÇÕES DE APROVAÇÃO DE PERÍODO
  // =========================================================================
  const handleApproveRequest = async (req: PeriodRequest) => {
    try {
      await adminService.approvePeriodRequest(req);
    } catch (error) {
      console.error("Erro ao aprovar requisição:", error);
    }
  };

  const handleRejectRequest = async (req: PeriodRequest) => {
    try {
      await adminService.rejectPeriodRequest(req);
    } catch (error) {
      console.error("Erro ao rejeitar requisição:", error);
    }
  };

  // =========================================================================
  // DEMAIS FUNÇÕES DE BANCO DE DADOS
  // =========================================================================
  // Autoridade real é a Security Rule (Custom Claim `admin`, ver firestore.rules). Os botões que
  // apagavam o banco inteiro ou as notas de todos saíram daqui de propósito (2026-12-21).
  const handleClearQuestions = async (discId?: string) => {
    await questionsService.clearQuestions(discId);
  };

  const handleClearOsce = async (discId?: string) => {
    await osceService.clearOsceStations(discId);
  };

  const handleAddTheme = async (disciplineId: string, themeName: string) => {
    const disc = disciplines.find(d => d.id === disciplineId);
    if (disc) await configService.updateDisciplineThemes(disciplineId, Array.from(new Set([...(disc.themes || []), themeName])));
  };

  const handleRemoveTheme = async (disciplineId: string, themeName: string) => {
    const disc = disciplines.find(d => d.id === disciplineId);
    if (disc) await configService.updateDisciplineThemes(disciplineId, (disc.themes || []).filter(t => t !== themeName));
  };

  const handleToggleStatus = async (disciplineId: string, currentStatus: string) => {
    await configService.toggleDisciplineStatus(disciplineId, currentStatus);
  };

  const handleSetFeatureLock = async (
    disciplineId: string,
    featureId: string,
    scope: AcademicUnit | 'all',
    shouldLock: boolean
  ) => {
    await configService.setDisciplineFeatureLock(disciplineId, featureId, scope, shouldLock);
  };

  // =========================================================================

  if (isLoadingAuth) {
    return <div className="min-h-[80vh] flex items-center justify-center">Verificando autoridade...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 animate-in fade-in duration-500">
        <div className="bg-white p-10 rounded-[2.5rem] shadow-2xl border border-red-100 w-full max-w-md text-center">
          <div className="w-20 h-20 bg-red-50 text-red-600 rounded-3xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-sm border border-red-100">
            <ShieldAlert size={36} />
          </div>
          <h2 className="text-2xl font-black text-[#003366] mb-4 uppercase tracking-tighter">Área Classificada</h2>
          <p className="text-xs text-gray-500 font-bold tracking-widest uppercase mb-8 leading-relaxed">
            Seu perfil atual não possui privilégios de Administrador.
          </p>
          <button
            onClick={onBack}
            className="w-full bg-[#003366] text-white py-4 rounded-xl font-black uppercase tracking-widest shadow-lg hover:bg-[#D4A017] transition-all"
          >
            Voltar ao Campus
          </button>
        </div>
      </div>
    );
  }

  const pendingRequests = adminRequests.filter(r => r.status === 'pending');
  const openReports = adminReports.filter(r => r.status === 'open').length;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-12 print:p-0 print:m-0">

      <div className="flex flex-col md:flex-row justify-between items-center mb-10 border-b pb-8 gap-4 print:hidden">
        <div className="flex items-center gap-4">
           <button onClick={onBack} className="bg-gray-100 p-3 rounded-xl hover:bg-gray-200 transition-all text-[#003366]">←</button>
           <div>
             <h2 className="text-3xl font-black text-[#003366] tracking-tighter uppercase">Painel de Controle</h2>
             <p className="text-[10px] font-black text-[#D4A017] uppercase tracking-widest">Gestão de Dados em Nuvem • Master Admin</p>
           </div>
        </div>
      </div>

      <nav className="flex flex-wrap gap-2 mb-12 print:hidden">
        {([
          { id: 'overview', label: 'Visão geral', icon: <Home size={16}/> },
          { id: 'users', label: `Usuários${pendingRequests.length > 0 ? ` (${pendingRequests.length})` : ''}`, icon: <UserCog size={16}/> },
          { id: 'stats', label: 'Estatísticas', icon: <BarChart3 size={16}/> },
          { id: 'questions', label: 'Questões', icon: <FileText size={16}/> },
          { id: 'bank', label: 'Banco VIP', icon: <Crown size={16}/> },
          { id: 'osce', label: 'OSCE', icon: <Stethoscope size={16}/> },
          { id: 'materials', label: 'Materiais', icon: <ClipboardList size={16}/> },
          { id: 'reports', label: `Erros reportados${openReports > 0 ? ` (${openReports})` : ''}`, icon: <Flag size={16}/> },
          { id: 'periods', label: 'Períodos', icon: <Shield size={16}/> },
          { id: 'access', label: 'Acessos', icon: <Lock size={16}/> },
          { id: 'classification', label: 'Classificação', icon: <Tags size={16}/> },
          { id: 'plantao', label: 'Plantão Virtual', icon: <Bot size={16}/> },
          // Some sozinha depois que o acervo antigo for apagado.
          ...(adminLabSimulations.length > 0 ? [{ id: 'lab', label: 'Apagar Lab antigo', icon: <Trash2 size={16}/> }] : []),
        ] as { id: AdminTab; label: string; icon: React.ReactElement }[]).map(tab => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id); }}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all
              ${activeTab === tab.id ? 'bg-[#003366] text-white shadow-xl scale-105' : 'bg-white text-gray-400 border border-gray-100 hover:border-gray-300'}
            `}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </nav>

      {/* RENDERIZAÇÃO DOS COMPONENTES */}

      {activeTab === 'overview' && (
        <AdminOverview
          openReports={openReports}
          pendingRequests={pendingRequests.length}
          unclassified={adminQuestions.filter(q => !isClassified(q, subareasConhecimento)).length}
          questions={adminQuestions}
          stations={adminOsceStations}
          disciplines={disciplines}
          periods={periods}
          onOpen={setActiveTab}
        />
      )}

      {activeTab === 'bank' && <AdminBank subareas={subareasConhecimento} />}

      {activeTab === 'reports' && <AdminReports reports={adminReports} disciplines={disciplines} />}

      {activeTab === 'stats' && (
        <AdminStats
          quizResults={adminQuizResults.filter(r => isCountedResultType(r.type))}
          questions={adminQuestions}
          labSimulations={adminLabSimulations}
          disciplines={disciplines}
        />
      )}

      {activeTab === 'access' && (
        <>
          <AdminDisciplines
            disciplines={disciplines}
            onToggleStatus={handleToggleStatus}
            onSetFeatureLock={handleSetFeatureLock}
          />
        </>
      )}

      {activeTab === 'materials' && (
        <AdminMaterials disciplines={disciplines} />
      )}

      {activeTab === 'questions' && (
        <AdminQuestions
          questions={adminQuestions}
          disciplines={disciplines}
          periods={periods}
          subareasConhecimento={subareasConhecimento}
          onAddQuestions={async (qs) => {
            await questionsService.addQuestions(qs).catch(console.error);
          }}
          onUpdateQuestion={async (q) => {
            await questionsService.updateQuestion(q).catch(console.error);
          }}
          onRemoveQuestion={async (id) => {
            const q = adminQuestions.find(item => item.id === id);
            if (q?.firebaseId) {
              await questionsService.removeQuestion(q.firebaseId).catch(console.error);
            }
          }}
          onClearQuestions={handleClearQuestions}
          onRemoveQuiz={async (title, discId) => {
            await questionsService.removeQuizByTitle(title, discId).catch(console.error);
          }}
        />
      )}

      {activeTab === 'lab' && <AdminLabErase simulations={adminLabSimulations} />}

      {activeTab === 'plantao' && <AdminAiModels />}

      {activeTab === 'osce' && (
        <>
        <AdminOsce
          periods={periods}
          disciplines={disciplines}
          osceStations={adminOsceStations}
          onSaveOsceStations={osceService.saveOsceStations}
          onRemoveOsceStation={async (id) => {
            const o = adminOsceStations.find(item => item.id === id);
            if (o?.firebaseId) {
              await osceService.removeOsceStation(o.firebaseId).catch(console.error);
            }
          }}
          onClearOsce={handleClearOsce}
        />
        </>
      )}

      {activeTab === 'classification' && (
        <>
          <AdminClassify questions={adminQuestions} disciplines={disciplines} subareas={subareasConhecimento} />
          <AdminSubareas
            subareas={subareasConhecimento}
            questions={adminQuestions}
            onCreate={configService.createSubareaConhecimento}
            onRename={configService.renameSubareaConhecimento}
            onDelete={configService.deleteSubareaConhecimento}
          />
          <AdminThemes
            periods={periods}
            disciplines={disciplines}
            onAddTheme={handleAddTheme}
            onRemoveTheme={handleRemoveTheme}
          />
        </>
      )}

      {activeTab === 'users' && (
        <div className="space-y-8">
          <AdminUserAccess periods={periods} />
          <AdminPeriodRequests
            requests={adminRequests}
            periods={periods}
            onApprove={handleApproveRequest}
            onReject={handleRejectRequest}
          />
        </div>
      )}

      {activeTab === 'periods' && (
        <AdminPeriods
          periods={periods}
          onUpdateIcon={configService.updatePeriodIcon}
          onUpdateCrest={configService.updatePeriodCrest}
        />
      )}
    </div>
  );
};

export default AdminView;
