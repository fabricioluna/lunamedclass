import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { fetchOwnPlantaoUsage, fetchPlantaoLimit } from '../../services/plantaoService';

// Cota do mês: o admin não tem limite (o servidor não conta o admin). Se a leitura falhar, a tela
// segue sem o número: quem barra é o servidor.
export const usePlantaoQuota = () => {
  const { currentUser, isAdmin } = useAuth();
  const [quota, setQuota] = useState<{ used: number; limit: number } | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!currentUser || isAdmin) {
      setLoading(false);
      return;
    }
    let alive = true;
    Promise.all([fetchOwnPlantaoUsage(currentUser.uid), fetchPlantaoLimit()])
      .then(([used, limit]) => alive && setQuota({ used, limit }))
      .catch(() => alive && setQuota(null))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [currentUser, isAdmin]);
  return { quota, loading, isAdmin, setQuota };
};

