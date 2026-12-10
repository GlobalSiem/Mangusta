import {useState} from 'react';
import {CaatingaLogoMark} from './CaatingaLogoMark';

interface ResilientImageProps {
  src: string;
  alt: string;
  title: string;
  className?: string;
}

export function ResilientImage({src, alt, title, className = ''}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#FAF4E4] via-[#F2E7CC] to-[#E5D4AF] p-6 text-center text-[#5E4239] ${className}`}
      >
        <CaatingaLogoMark className="h-12 w-12" />
        <span className="font-display text-base font-semibold text-[#2E1612]">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
