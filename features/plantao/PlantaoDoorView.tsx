import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import VipOnly from '../roteiros/VipOnly';
import QuotaBadge from './QuotaBadge';
import { usePlantaoQuota } from './usePlantaoQuota';
import { isSimDoor } from '../../utils/plantao';
import { SIM_CASES, SIM_DOOR_LABELS } from '../../utils/simComparison';
import { SIM_CASE_IMAGES } from '../../utils/simImages';

export const PLANTAO_VIP_MESSAGE =
  'O Plantão Virtual, com pacientes virtuais e um preceptor ao seu lado, é um recurso VIP. Para virar VIP, fale com o administrador.';

const PlantaoDoor: React.FC = () => {
  const { door } = useParams<{ door: string }>();
  const { quota, loading, isAdmin } = usePlantaoQuota();
  if (!isSimDoor(door)) return <Navigate to="/simulators" replace />;
  const cases = SIM_CASES.filter((c) => c.door === door);

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <Link to="/simulators" className="inline-flex items-center gap-1 text-xs font-bold text-[#003366] mb-6">
          <ArrowLeft size={14} /> Plantão Virtual
        </Link>
        <h2 className="text-3xl font-black tracking-tight text-[#003366] uppercase">{SIM_DOOR_LABELS[door]}</h2>
        <p className="mt-2 text-sm text-gray-500">Escolha o paciente. Você conduz a consulta digitando, pede exames pela lista e recebe o feedback do preceptor no fim.</p>
        <div className="mt-2"><QuotaBadge quota={quota} loading={loading} isAdmin={isAdmin} /></div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {cases.map((c) => {
            const images = SIM_CASE_IMAGES[c.id];
            return (
              <Link
                key={c.id}
                to={`/plantao/${door}/${c.id}`}
                className="group bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:border-[#D4A017] transition-all flex flex-col"
              >
                {images && <img src={images.portraits.neutro} alt={c.patientName} loading="lazy" className="h-48 w-full object-cover object-top" />}
                <div className="p-5 flex-1 flex flex-col">
                  <h3 className="text-lg font-bold text-[#003366]">{c.patientName}</h3>
                  <p className="mt-1 text-sm text-gray-500 leading-relaxed flex-1">{c.complaint}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-widest text-[#D4A017]">
                    Atender <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const PlantaoDoorView: React.FC = () => (
  <VipOnly message={PLANTAO_VIP_MESSAGE}><PlantaoDoor /></VipOnly>
);

export default PlantaoDoorView;
