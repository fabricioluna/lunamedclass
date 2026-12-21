import React from 'react';
import { Home, Scissors, Siren, Stethoscope } from 'lucide-react';
import type { SimDoor } from '../../utils/simComparison';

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
