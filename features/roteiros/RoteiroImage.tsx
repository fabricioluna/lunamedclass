import React from 'react';
import { ImageOff } from 'lucide-react';
import { useRoteiroImageUrl } from './useRoteiroImageUrl';

const RoteiroImage: React.FC<{ storagePath: string; alt?: string; className?: string }> = ({ storagePath, alt = '', className }) => {
  const { url, failed } = useRoteiroImageUrl(storagePath);
  if (failed) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 text-gray-300 ${className ?? ''}`} title="Não foi possível carregar a foto">
        <ImageOff size={20} />
      </div>
    );
  }
  if (!url) return <div className={`animate-pulse bg-gray-100 ${className ?? ''}`} />;
  return <img src={url} alt={alt} className={className} draggable={false} />;
};

export default RoteiroImage;
