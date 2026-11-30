import { useState } from 'react';
import { Package } from 'lucide-react';

interface ProductImageProps {
  src?: string;
  alt: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function ProductImage({ src, alt, className = '', size = 'md' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  const sizeClass =
    size === 'sm'
      ? 'w-10 h-10 rounded-lg'
      : size === 'lg'
        ? 'w-full aspect-[4/3] rounded-xl'
        : 'w-14 h-11 rounded-lg';

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} bg-[#EAEFE8] border border-[#E3E8E2] flex items-center justify-center text-[#32836B] shrink-0 ${className}`}
        aria-label={alt}
      >
        <Package className={size === 'lg' ? 'w-8 h-8 stroke-[1.5]' : 'w-4 h-4 stroke-[1.75]'} />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} overflow-hidden bg-[#EAEFE8] border border-[#E3E8E2] shrink-0 ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
