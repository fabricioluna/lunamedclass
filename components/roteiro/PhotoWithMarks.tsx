import React from 'react';
import MarkLayer from './MarkLayer';
import type { Mark } from '../../utils/roteiro';

// Foto + marcações encaixadas na caixa SEM distorcer (item 6.26): a caixa interna tem a
// proporção exata da foto e o maior tamanho que cabe (unidades de container cqw/cqh). Esticar a
// foto (object-fill numa caixa de outra proporção) tiraria as marcações do lugar.

interface Props {
  url: string;
  width: number;
  height: number;
  marks: Mark[];
  alt?: string;
  className?: string; // tamanho da caixa externa (ex.: "w-full h-72")
  children?: React.ReactNode; // sobreposições extras (alças do editor etc.)
}

const PhotoWithMarks: React.FC<Props> = ({ url, width, height, marks, alt = '', className, children }) => (
  <div className={`flex items-center justify-center ${className ?? ''}`} style={{ containerType: 'size' }}>
    <div
      className="relative"
      style={{ aspectRatio: `${width} / ${height}`, width: `min(100cqw, calc(100cqh * ${width / height}))` }}
    >
      <img src={url} alt={alt} className="absolute inset-0 w-full h-full" draggable={false} />
      <MarkLayer marks={marks} width={width} height={height} />
      {children}
    </div>
  </div>
);

export default PhotoWithMarks;
