import React, { useState } from 'react';
import { Package } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  fallbackLabel?: string;
  loading?: 'eager' | 'lazy';
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'w-full h-full',
  fallbackLabel,
  loading = 'lazy',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${containerClassName} bg-gradient-to-br from-[#F4F4F2] to-[#E7E5E0] flex flex-col items-center justify-center p-4 text-center`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-7 h-7 text-[#78716C] mb-2 stroke-[1.5]" />
        {fallbackLabel && (
          <span className="text-xs text-[#57534E] max-w-[16ch] truncate">{fallbackLabel}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
