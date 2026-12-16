import React from 'react';
import { Activity, Gamepad2, Microscope, Pill, ClipboardList, FileSearch, Home, Scissors, Siren, Stethoscope } from 'lucide-react';
import type { SimDoor } from '../../utils/simComparison';

export interface SimulatorTypeConfig {
  slug: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  source: 'lab' | 'osce';
  matchValue: string; // category (lab, ex.: "anatomia") ou mode (osce, ex.: "rpg")
  buildPath: (disciplineId: string) => string;
}

// Cada tipo OSCE casa com exatamente um `mode` de estação. Só há dois formatos ativos para o aluno:
// Estático (`clinical`) e RPG Guiado (`guided`). Os motores `rpg` (Luna Engine) e `ai` (Paciente
// Virtual) continuam no código, mas sem cartão: ver PLANO-REESTRUTURACAO.md.
export const stationModeMatchesType = (stationMode: string, matchValue: string): boolean => stationMode === matchValue;

// Fonte única de título/descrição/ícone/destino dos tipos de simulador em /simulators — usada
// tanto pela lista de tipos (views/SimulatorsView.tsx) quanto pelo seletor de disciplina que
// cada tipo abre (routes/AppRoutes.tsx, TypeDisciplineListFlow). Ver PLANO-REESTRUTURACAO.md,
// Etapa 6.
//
// Cada tipo aqui já é uma feature real, usada hoje dentro do fluxo por disciplina — o
// `buildPath` sempre aponta pra uma rota que JÁ EXISTE e já funciona (LabListView já entende
// `?cat=`, OsceSetupView já entende `/configurar/:mode`); esta tela só resolve "em qual
// disciplina esse tipo de conteúdo existe", que antes não tinha atalho nenhum.
//
// `source: 'osce'` roda sem login (item 6.16, decisão explícita do usuário) — as rotas
// `/disciplina/:id/osce/*` não têm <ProtectedRoute>. `source: 'lab'` continua exigindo conta
// (`labSimulations` não é público). Mudar o `source` de um tipo muda essa exigência de login
// automaticamente em routes/AppRoutes.tsx (TypeDisciplineListFlow) — não é só cosmético.
export const AVAILABLE_SIMULATOR_TYPES: SimulatorTypeConfig[] = [
  {
    slug: 'lab-anatomia',
    title: 'Laboratório de Anatomia',
    description: 'Identificação de peças anatômicas.',
    icon: <Activity className="w-8 h-8 text-[#D4A017]" />,
    source: 'lab',
    matchValue: 'anatomia',
    buildPath: (id) => `/disciplina/${id}/lab?cat=anatomia`,
  },
  {
    slug: 'lab-histologia',
    title: 'Laboratório de Histologia/Morfofuncional',
    description: 'Identificação de lâminas e estruturas microscópicas.',
    icon: <Microscope className="w-8 h-8 text-[#D4A017]" />,
    source: 'lab',
    matchValue: 'histologia',
    buildPath: (id) => `/disciplina/${id}/lab?cat=histologia`,
  },
  {
    slug: 'lab-farmacologia',
    title: 'Laboratório de Farmacologia',
    description: 'Identificação de fármacos e classes medicamentosas.',
    icon: <Pill className="w-8 h-8 text-[#D4A017]" />,
    source: 'lab',
    matchValue: 'farmacologia',
    buildPath: (id) => `/disciplina/${id}/lab?cat=farmacologia`,
  },
  {
    slug: 'lab-exames',
    title: 'Laboratório de Exames',
    description: 'Identificação de exames de imagem e laboratoriais.',
    icon: <FileSearch className="w-8 h-8 text-[#D4A017]" />,
    source: 'lab',
    matchValue: 'exames',
    buildPath: (id) => `/disciplina/${id}/lab?cat=exames`,
  },
  {
    slug: 'osce-estatico',
    title: 'OSCE Estático',
    description: 'Checklists sequenciais e protocolos técnicos.',
    icon: <ClipboardList className="w-8 h-8 text-[#D4A017]" />,
    source: 'osce',
    matchValue: 'clinical',
    buildPath: (id) => `/disciplina/${id}/osce/configurar/static`,
  },
  {
    slug: 'osce-rpg-guiado',
    title: 'OSCE RPG Guiado',
    description: 'Casos de técnica, cena a cena, escolhendo a conduta entre alternativas. Sem IA.',
    icon: <Gamepad2 className="w-8 h-8 text-[#D4A017]" />,
    source: 'osce',
    matchValue: 'guided',
    buildPath: (id) => `/disciplina/${id}/osce/configurar/guided`,
  },
];

// Hospital virtual com pacientes de IA, exclusivo VIP (decisão do usuário em 2026-12-15): só estes
// cenários existem; outros, como Cirurgia, abrem no futuro. Os três em teste abrem /plantao/:door
// (tela do aluno VIP, 2026-12-16). Substituem os antigos planos "Em breve" (Prescrição,
// Interpretação de Exames, Propedêutica, Evolução) e os motores RPG IA / Paciente Virtual.
export interface VirtualPatientScenario {
  title: string;
  description: string;
  icon: React.ReactNode;
  status: 'em-teste' | 'em-breve';
  door?: SimDoor; // porta do Plantão Virtual; sem porta, o card não abre
  image?: string; // cenário ilustrado (public/plantao/), aprovado pelo usuário em 2026-12-15
}

export const VIRTUAL_PATIENT_SCENARIOS: VirtualPatientScenario[] = [
  {
    title: 'UBS',
    description: 'Consultas na atenção básica: anamnese, exame, prescrição completa e orientação do paciente.',
    icon: <Home className="w-8 h-8 text-[#D4A017]" />,
    status: 'em-teste',
    door: 'ubs',
    image: '/plantao/ubs-consultorio.webp',
  },
  {
    title: 'Emergência',
    description: 'Pronto-socorro: reconhecer o grave, pedir os exames certos e agir no tempo certo.',
    icon: <Siren className="w-8 h-8 text-[#D4A017]" />,
    status: 'em-teste',
    door: 'emergencia',
    image: '/plantao/emerg-sala.webp',
  },
  {
    title: 'Consultório de especialidade',
    description: 'Ambulatório de especialidades: seguimento de doenças crônicas e ajuste de tratamento.',
    icon: <Stethoscope className="w-8 h-8 text-[#D4A017]" />,
    status: 'em-teste',
    door: 'consultorio',
    image: '/plantao/consult-consultorio.webp',
  },
  {
    title: 'Cirurgia',
    description: 'Atendimento cirúrgico: avaliação, indicação e cuidados perioperatórios.',
    icon: <Scissors className="w-8 h-8 text-[#D4A017]" />,
    status: 'em-breve',
  },
];
