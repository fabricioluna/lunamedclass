import React from 'react';
import { Clock, FlaskConical } from 'lucide-react';
import { VIRTUAL_PATIENT_SCENARIOS } from '../features/simulators/simulatorTypesConfig';

// Página de Simuladores = hospital virtual com pacientes de IA (decisão do usuário em 2026-12-15):
// só os cenários de VIRTUAL_PATIENT_SCENARIOS (UBS, Emergência, Consultório; Cirurgia depois).
// Laboratórios e OSCE saíram desta página e seguem pelo caminho Período → Disciplina; as rotas
// /simulators/:typeSlug continuam existindo para links antigos.
const SimulatorsView: React.FC = () => (
  <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8">
    <div className="max-w-7xl mx-auto">
      <div className="text-center mb-12">
        <h2 className="text-3xl font-black tracking-tight text-[#003366] sm:text-4xl uppercase">
          Simuladores
        </h2>
        <p className="mt-3 max-w-2xl mx-auto text-base text-gray-500 sm:mt-4">
          Hospital virtual: atendimentos com pacientes virtuais e um preceptor acompanhando cada conduta. Exclusivo para assinantes VIP.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {VIRTUAL_PATIENT_SCENARIOS.map((scenario) => (
          <div
            key={scenario.title}
            className={`relative bg-white border rounded-2xl p-6 shadow-sm flex flex-col justify-between cursor-not-allowed ${
              scenario.status === 'em-breve' ? 'border-gray-100 opacity-70 grayscale' : 'border-gray-200'
            }`}
          >
            <div
              className={`absolute top-4 right-4 text-white px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest shadow-lg flex items-center gap-1 z-10 ${
                scenario.status === 'em-breve' ? 'bg-gray-400/90' : 'bg-[#D4A017]'
              }`}
            >
              {scenario.status === 'em-breve' ? <><Clock size={11} /> Em breve</> : <><FlaskConical size={11} /> Em teste</>}
            </div>
            <div>
              <div className="p-3 bg-[#003366]/5 rounded-xl w-fit mb-4">{scenario.icon}</div>
              <h3 className="text-lg font-bold text-[#003366]">{scenario.title}</h3>
              <p className="mt-2 text-sm text-gray-500 leading-relaxed">{scenario.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export default SimulatorsView;
