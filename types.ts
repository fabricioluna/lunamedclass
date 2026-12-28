import type { Mark as RoteiroMark } from './utils/roteiro';
export type ViewState = 'period-selection' | 'home' | 'discipline' | 'quiz-setup' | 'quiz' | 'admin' | 'summaries-list' | 'scripts-list' | 'osce-setup' | 'osce-quiz' | 'osce-ai-setup' | 'osce-ai-quiz' | 'osce-mode-selection' | 'calculators' | 'career-quiz' | 'references-view' | 'share-material' | 'lab-list' | 'lab-quiz' | 'survey' | 'survey-report' | 'medical-events';

/**
 * Utilitário global para gerenciar datas oriundas do Firebase (Firestore ou Realtime)
 * Evita o uso do tipo 'any' e previne crashes na renderização de datas.
 */
export type FirebaseTimestamp = number | string | { seconds: number; nanoseconds: number };

// === NOVOS TIPOS: CATEGORIZAÇÃO E UNIDADES ACADÊMICAS ===
export type DisciplineCategory = 'UC' | 'HABMED' | 'IESC' | 'UCCG';
export type AcademicUnit = 'N1' | 'N2';

export interface Period {
  id: string;
  name: string;
  description: string;
  semester: string;
  workload: string;
  icon: string;
  crest?: string; 
}

export interface Unit {
  id: string;
  title: string;
  description?: string;
}

export interface QuizDetail {
  questionId: string;
  isCorrect: boolean;
  theme: string;
  sessionId?: string;
  // Classificação da questão no momento da resposta: alimenta o desempenho por área.
  areaId?: string;
  subareaId?: string;
}

export interface Question {
  id: string;
  firebaseId?: string;
  disciplineId: string;
  unit?: AcademicUnit; // Suporte à separação N1/N2. Undefined = legado (N1)
  theme: string;
  // Classificação única (utils/classification.ts): a área é sempre a da subárea. Opcional: conteúdo novo
  // pode entrar sem e ser classificado depois no admin.
  areaConhecimentoId?: string;
  subareaConhecimentoId?: string;
  q: string;
  options: string[];
  answer: number;
  explanation: string;
  tag: string;
  isPractical: boolean;
  quizTitle?: string;
  author?: string;
  image?: string;
}

// Classificação por assunto, igual para todas as disciplinas (diferente do `theme`, que é por
// disciplina). As áreas são fixas em utils/classification.ts; as subáreas o admin edita.
export interface AreaConhecimento {
  id: string;
  label: string;
}

export interface SubareaConhecimento {
  id: string;
  label: string;
  areaId: string;
}

// === INTERFACES COMPARTILHADAS ===
export interface ClinicalState {
  hr: number;       // Heart Rate (Frequência Cardíaca)
  bp: string;       // Blood Pressure (Pressão Arterial. Ex: "120/80")
  sat: number;      // Saturação de O2 (%)
  rr: number;       // Respiratory Rate (Frequência Respiratória)
  status: string;   // Status visual/clínico (Ex: "cianótico", "estável", "inconsciente")
}

// === LUNA ENGINE 2.0: ESTRUTURAS DE FASES E TRANSIÇÕES (RPG DINÂMICO) ===
export interface PhaseTransition {
  triggers: string[];       
  nextPhaseId: string;      
  feedbackText: string;     
  isFatalError?: boolean;   
}

export interface SimulationPhase {
  phaseId: string;
  narrative: string;
  vitals: ClinicalState;
  backgroundUrl?: string;
  timeLimitSeconds?: number;
  timeoutPhaseId?: string;
  transitions: PhaseTransition[];
}

// === LUNA ENGINE: CONTRATO DA IA (GEMINI) ENTRE FRONTEND E api/chat.ts ===
export interface PhaseRules {
  transitions: PhaseTransition[];
  narrative?: string;
}

export interface AIChatResponse {
  text: string;
  vitalsUpdate: ClinicalState | null;
  newPhaseId: string | null;
  modelUsed?: string;
}

// === INTERFACE 1: OSCE ESTÁTICO (Clássico - HM1) ===

// Formato de autoria (item 6.17): quem cadastra escreve os passos na ordem certa e os
// distratores, cada um com o "por quê" — sem calcular índice nem embaralhar à mão. A nuvem é
// montada e embaralhada pelo player (utils/osceStation.ts).
export interface StaticOsceStep {
  action: string;
  why?: string;
  // Passos seguidos com o mesmo grupo podem ser feitos em qualquer ordem entre si.
  group?: string;
  critical?: boolean; // Só destaca em vermelho se esquecido — não limita a nota (decisão 6.17)
}

export interface StaticOsceDistractor {
  action: string;
  why?: string;
}

export interface StaticOsceStation {
  mode: 'clinical'; // Identificador estrito para TypeScript
  id: string;
  firebaseId?: string;
  slug?: string; // Vira o id do documento: reimportar com o mesmo slug atualiza em vez de duplicar
  disciplineId: string;
  unit?: AcademicUnit; // Suporte à separação N1/N2
  theme: string;
  title: string;
  scenario: string;
  setting?: string;
  task: string;
  tip?: string;
  checklist: string[];
  steps?: StaticOsceStep[];
  distractors?: StaticOsceDistractor[];
  // Formato antigo (estações cadastradas antes do 6.17) — só lido quando `steps` não existe.
  actionCloud?: string[];
  correctOrderIndices?: number[];
}

// === INTERFACE 2: OSCE DINÂMICO (RPG / IA - Luna Engine 2.0 - HM2) ===
export interface RPGNodeOption {
  texto_acao: string;
  proximo_no: string;
  feedback_oculto: string;
  pontuacao_delta: {
    Tecnica: number;
    Comunicacao: number;
    Biosseguranca: number;
  };
}

export interface RPGNode {
  id_no: string;
  estado_paciente: string;
  sinais_vitais_atuais: string | ClinicalState; 
  opcoes_aluno: RPGNodeOption[];
}

export interface DynamicOsceStation {
  mode: 'rpg' | 'ai';
  id: string;
  firebaseId?: string;
  slug?: string;
  disciplineId: string;
  unit?: AcademicUnit; // Suporte à separação N1/N2
  theme: string;
  title: string;
  scenario: string;
  task: string;
  initialPhaseId: string;
  phases: Record<string, SimulationPhase>;
  checklist?: string[]; 
  initialVitals?: ClinicalState;
  inventory?: string[];
  setting?: string;
  tip?: string;
}

// === INTERFACE 3: RPG GUIADO (item 6.17, Fase 2) ===
// Caso interativo SEM IA: a cada cena o aluno escolhe uma conduta entre 4 a 6 opções. Nota,
// feedback e consequências saem do próprio cadastro — nada é julgado em tempo real por modelo,
// então é gratuito, previsível e seguro com acesso público (diferente do RPG por texto livre).
export interface GuidedChoice {
  action: string;
  correct?: boolean; // pode haver mais de uma correta quando o roteiro aceita mais de uma conduta
  feedback: string; // na errada: a consequência narrada + o porquê; na certa: o desfecho da ação
}

export interface GuidedReveal {
  label: string;
  value: string;
}

export interface GuidedScene {
  narrative: string;
  patient?: string; // fala do paciente (ou da equipe), exibida como balão
  prompt?: string; // pergunta ao aluno; padrão: "O que você faz agora?"
  hint?: string; // pista do modo digitado (nível 1); sem ela, o jogo usa uma pista genérica
  choices: GuidedChoice[];
  reveals?: GuidedReveal[]; // valores que só aparecem DEPOIS da escolha correta (técnica feita certo)
}

export interface GuidedOsceStation {
  mode: 'guided';
  id: string;
  firebaseId?: string;
  slug?: string;
  disciplineId: string;
  unit?: AcademicUnit;
  theme: string;
  title: string;
  scenario: string;
  setting?: string;
  task: string;
  tip?: string;
  checklist?: string[];
  scenes: GuidedScene[];
}

// === UNIÃO DISCRIMINADA ===
export type OsceStation = StaticOsceStation | DynamicOsceStation | GuidedOsceStation;

export interface SimulationInfo {
  id: string;
  periodId: string; 
  title: string;
  category: DisciplineCategory; // Obrigatório para o roteador saber se exige filtro N1/N2
  description: string;
  meta: string;
  icon: string;
  status: 'active' | 'locked' | 'coming-soon'; 
  themes: string[];
  references?: ReferenceMaterial[];
  lockedFeatures?: string[]; 
  isHidden?: boolean; 
  units?: Unit[]; // Divisão opcional obrigatória para práticas longitudinais
}

export interface Summary {
  id: string;
  firebaseId?: string;
  disciplineId: string;
  unit?: AcademicUnit; // Suporte à separação N1/N2
  theme?: string; // Tema da disciplina (mesma lista de SimulationInfo.themes usada por Question.theme) — opcional, Etapa 6.14
  label: string;
  url: string;
  type: 'summary' | 'script' | 'other';
  isFolder?: boolean;
  date: string;
  title?: string;
  author?: string;
  description?: string;
  size?: string;
  createdAt?: FirebaseTimestamp;
  views?: number; 
  isVerified?: boolean; 
}

export interface QuizResult {
  id?: string;
  userId?: string; 
  userEmail?: string | null; 
  score: number;
  total: number;
  date: string;
  discipline?: string;
  unit?: AcademicUnit; // Estatística vinculada à unidade correta
  quizTitle?: string; 
  type?: 'teorico' | 'laboratorio' | 'osce' | 'osce-rpg' | 'osce-estatico' | 'banco';
  timeSpent?: number; 
  details?: QuizDetail[]; 
  createdAt?: FirebaseTimestamp; 
}

export interface ReferenceMaterial {
  id: string;
  title: string;
  author?: string;
  type: 'book' | 'article' | 'link' | 'video';
  url?: string;
}

// Firestore não aceita array dentro de array: a linha guarda as coordenadas "achatadas"
// (x1, y1, z1, x2, y2, z2, ...) em vez de uma lista de pontos [x, y, z].
// `direction` é para onde a haste do alfinete sai: inclinada em relação à superfície, para a
// cabeça não cobrir justamente a estrutura que ele aponta.
// Marca-texto: cada traço guarda os pontos da superfície por onde o pincel passou (com a
// normal de cada um, para a tinta não atravessar para o outro lado de um osso fino) e o raio.
export interface AnatomyPaintStroke {
  radius: number;
  points: number[];
  normals: number[];
}

export type AnatomyMarker =
  | { type: 'pin'; position: number[]; direction: number[] }
  // radius = espessura do traço (item 6.23); ausente nas linhas salvas antes, que usam o padrão.
  | { type: 'line'; points: number[]; radius?: number }
  | { type: 'paint'; strokes: AnatomyPaintStroke[] };

export interface AnatomyCameraView {
  position: number[];
  target: number[];
}

// Uma questão pode ter várias marcas (estruturas pares, mais de um ponto) — item 6.22.
// `marker` (uma só) é o formato das questões salvas antes disso; leia sempre via
// questionMarkers() em utils/anatomyMarkers.ts, que entende os dois.
export interface LabModel3D {
  modelUrl: string;
  modelName: string;
  markers?: AnatomyMarker[];
  marker?: AnatomyMarker;
  camera?: AnatomyCameraView;
}

// Peça do banco de peças 3D (item 6.24): o arquivo é subido uma vez e usado por quantos Labs
// precisarem. As questões apontam para ela pela URL (`model3d.modelUrl`).
export interface AnatomyModelAsset {
  id: string;
  name: string;
  url: string;
  sizeBytes: number;
  createdAt: number;
}

// Questão do Lab é de imagem (imageUrl) OU de peça 3D (model3d) — item 6.18.
export interface LabQuestion {
  id: string;
  imageUrl?: string;
  model3d?: LabModel3D;
  // Só em memória: card gerado de um roteiro VIP (item 6.26, Fase 3) — foto lida pelo SDK do
  // Storage com as marcações desenhadas por cima. Nunca é gravado em labSimulations.
  roteiroImage?: RoteiroCardImage;
  imageName?: string;
  question: string;
  answer: string;
  aiIdentification?: string; 
  aiLocation?: string;       
  aiFunctions?: string;      
}

export interface RoteiroCardImage {
  storagePath: string;
  width: number;
  height: number;
  marks: RoteiroMark[];
}

export interface LabSimulation {
  id: string;
  firebaseId?: string;
  disciplineId: string;
  unit?: AcademicUnit; // Suporte à separação N1/N2
  title: string;
  author: string;
  description: string;
  category?: string; 
  questions: LabQuestion[];
  createdAt?: FirebaseTimestamp;
  views?: number; 
}

// === INTERFACES DE PESQUISA INSTITUCIONAL ===
export interface SurveyAnswers {
  usagePattern: string;
  q2_timeSaved: number;
  q3_interface: number;
  q4_simulators: number;
  q5_finalImpact: number;
  q6_bestFeature: string;
  q7_nextUnit: string;
  q8_nps: number; 
}

export interface SurveyResponse {
  id?: string;
  unit: string; 
  answers: SurveyAnswers;
  createdAt?: FirebaseTimestamp; 
}

// === MÓDULO: CONGRESSOS MÉDICOS ===
export interface MedicalEvent {
  id: string;
  congress: string;
  description: string;
  specialty: string;
  location: string;
  eventDate: string;
  registrationPeriod: string;
  submissionPeriod: string;
  link: string;
}

// === BANCO DE QUESTÕES VIP (Enamed e residência) ===
// Produto separado das questões das disciplinas (`Question`): toda questão passa por revisão antes
// de ser publicada e só o publicado chega ao aluno. Regras em utils/questionBank.ts.
export type BankQuestionStatus = 'draft' | 'published' | 'suspended';
export type BankQuestionType = 'diagnosis' | 'management' | 'exam' | 'concept';
export type BankDifficulty = 1 | 2 | 3;

export interface BankReference {
  text: string;
  year: number | null;
  url?: string;
}

export interface BankQuestion {
  id: string;
  status: BankQuestionStatus;
  // Sobe quando a correção muda o gabarito ou o sentido: quem já respondeu volta a vê-la como inédita.
  version: number;
  areaId: string;
  subareaId: string;
  theme: string;
  type: BankQuestionType;
  difficulty: BankDifficulty;
  q: string;
  options: string[];
  answer: number;
  explanation: string;
  optionNotes: string[]; // por que cada alternativa está errada; a posição da correta fica vazia
  references: BankReference[];
  image?: string;
  aiAssisted: boolean;
  reviewedBy?: string;
  reviewedAt?: number;
  createdAt: number;
  updatedAt: number;
}

// === AVISOS DE ERRO DOS ALUNOS ===
export type ReportSource = 'bank' | 'discipline' | 'osce';
export type ReportReason = 'answer' | 'text' | 'outdated' | 'image' | 'other';

export interface QuestionReport {
  id: string;
  userId: string;
  source: ReportSource;
  itemId: string;
  itemText: string; // começo do enunciado, para o admin reconhecer sem abrir
  disciplineId?: string;
  reason: ReportReason;
  comment: string;
  status: 'open' | 'resolved';
  createdAt: number;
}
