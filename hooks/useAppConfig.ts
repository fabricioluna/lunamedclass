import { useState, useEffect } from 'react';
import { PERIODS } from '../data/periods.ts';
import { SIMULATIONS } from '../data/disciplines.ts';
import { Period, SimulationInfo, SubareaConhecimento } from '../types.ts';
import { AREAS_CONHECIMENTO, DEFAULT_SUBAREAS } from '../utils/classification.ts';
import { subscribeToPeriods, subscribeToDisciplines, subscribeToSubareasConhecimento } from '../services/configService.ts';

// `uid`: visitante não pode ler config/periods e a escuta dele é negada. Sem refazer a leitura
// quando alguém entra na conta, a lista de reserva do código ficava valendo até recarregar a página.
export const useAppConfig = (uid: string | null) => {
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);

  // ESTADOS GLOBAIS ESTRUTURAIS (Fallback seguro via constants)
  const [periods, setPeriods] = useState<Period[]>(PERIODS);
  const [disciplines, setDisciplines] = useState<SimulationInfo[]>(SIMULATIONS);
  const [subareasConhecimento, setSubareasConhecimento] = useState<SubareaConhecimento[]>([...DEFAULT_SUBAREAS]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    let periodsLoaded = false;
    let disciplinesLoaded = false;

    // isLoading só cai depois que periods e disciplines — os dados estruturais que o resto
    // do app assume disponíveis — entregaram o primeiro snapshot, não num tempo arbitrário.
    const maybeFinishLoading = () => {
      if (periodsLoaded && disciplinesLoaded) {
        setIsLoading(false);
      }
    };

    // As Security Rules exigem auth != null para ler config/*. Para um visitante ainda
    // deslogado (ex: a própria tela de login) a leitura vem negada. O callback de erro marca
    // "carregado" mesmo assim, para não travar o app inteiro esperando um dado que nunca virá;
    // o fallback via constants (linha acima) cobre esse caso. Ver incidente documentado na
    // memória do projeto (isLoading travando o login anônimo, Etapa 2).
    const unsubPeriods = subscribeToPeriods(
      (data) => {
        if (data.length > 0) setPeriods(data);
        periodsLoaded = true;
        maybeFinishLoading();
      },
      () => {
        periodsLoaded = true;
        maybeFinishLoading();
      }
    );

    const unsubDisciplines = subscribeToDisciplines(
      (data) => {
        if (data.length > 0) setDisciplines(data);
        disciplinesLoaded = true;
        maybeFinishLoading();
      },
      () => {
        disciplinesLoaded = true;
        maybeFinishLoading();
      }
    );

    // config/subareasConhecimento tem leitura pública (Etapa 6) — não devia falhar nem pra
    // visitante deslogado, mas mantém o mesmo formato defensivo por consistência.
    const unsubSubareas = subscribeToSubareasConhecimento(setSubareasConhecimento, () => {});

    return () => {
      unsubPeriods();
      unsubDisciplines();
      unsubSubareas();
    };
  }, [uid]);

  return { isLoading, isOnline, periods, disciplines, areasConhecimento: AREAS_CONHECIMENTO, subareasConhecimento };
};
