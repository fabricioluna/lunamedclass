import React, { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import type { LabSimulation } from '../../../types';
import { eraseOldLabArchive, fetchOldLabArchive } from '../../../services/labService';

// Apaga de vez o acervo do antigo Laboratório Virtual (decisão do usuário em 2026-12-21). Quem
// aperta é o admin: não há volta. Antes de apagar, baixa uma cópia dos textos (perguntas,
// respostas e dicas); as imagens e as peças 3D não vão na cópia.
const downloadCopy = async () => {
  const archive = await fetchOldLabArchive();
  const url = URL.createObjectURL(new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'laboratorio-virtual-textos.json';
  link.click();
  URL.revokeObjectURL(url);
};

const AdminLabErase: React.FC<{ simulations: LabSimulation[] }> = ({ simulations }) => {
  const [progress, setProgress] = useState<string | null>(null);
  const pieces = simulations.reduce((sum, sim) => sum + (sim.questions?.length ?? 0), 0);

  const handleErase = async () => {
    if (prompt(`Isto apaga ${simulations.length} práticas e ${pieces} peças, com as imagens e as peças 3D. Não há como desfazer.\n\nDigite APAGAR para confirmar:`) !== 'APAGAR') return;
    setProgress('Salvando a cópia dos textos...');
    try {
      await downloadCopy();
      await eraseOldLabArchive((done, total) => setProgress(`Apagando arquivos: ${done} de ${total}`));
      alert('Laboratório Virtual apagado.');
    } catch (error) {
      console.error('Erro ao apagar o Laboratório Virtual:', error);
      alert('Não foi possível terminar. Verifique a conexão e tente de novo: continua de onde parou.');
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="bg-white p-8 rounded-[2.5rem] border shadow-sm max-w-2xl">
      <h3 className="text-xl font-black text-[#003366] uppercase tracking-tighter mb-3">Laboratório Virtual antigo</h3>
      <p className="text-sm text-gray-600 leading-relaxed mb-6">
        Os alunos já não veem o laboratório. Ainda estão guardadas {simulations.length} práticas com {pieces} peças.
        Ao apagar, uma cópia dos textos é baixada no seu computador. As imagens e as peças 3D se perdem.
        Os roteiros dos alunos não são afetados.
      </p>
      <button
        onClick={handleErase}
        disabled={progress !== null}
        className="flex items-center gap-2 bg-red-600 text-white px-6 py-4 rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-red-700 disabled:opacity-60"
      >
        {progress !== null ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
        {progress ?? 'Apagar de vez'}
      </button>
    </div>
  );
};

export default AdminLabErase;
