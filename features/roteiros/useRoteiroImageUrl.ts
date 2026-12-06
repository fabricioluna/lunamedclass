import { useEffect, useState } from 'react';
import { imageObjectUrl } from '../../services/roteiroImagesService';

// Foto do roteiro baixada pelo SDK (respeita storage.rules) e mostrada a partir da memória.
export const useRoteiroImageUrl = (storagePath: string | null | undefined) => {
  const [state, setState] = useState<{ url: string | null; failed: boolean }>({ url: null, failed: false });
  useEffect(() => {
    if (!storagePath) return;
    let cancelled = false;
    setState({ url: null, failed: false });
    imageObjectUrl(storagePath)
      .then((url) => { if (!cancelled) setState({ url, failed: false }); })
      .catch(() => { if (!cancelled) setState({ url: null, failed: true }); });
    return () => { cancelled = true; };
  }, [storagePath]);
  return state;
};
