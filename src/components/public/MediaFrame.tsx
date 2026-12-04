import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface MediaFrameProps {
  src?: string | null;
  alt: string;
  aspectClass?: string;
  caption?: string;
  className?: string;
  priority?: boolean;
}

export function MediaFrame({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  caption,
  className = '',
  priority = false,
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className={`overflow-hidden ${className}`}>
      <div className={`relative w-full ${aspectClass} overflow-hidden bg-[#EFECE3]`}>
        {src && !failed ? (
          <img
            src={src}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover transition-transform duration-500 ease-out"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F4F0E6] to-[#E6E1D3] text-[#172B3A]/65">
            <BookOpen className="w-7 h-7 text-[#06452D]/60 mb-2" />
            <p className="font-serif-editorial text-sm font-medium text-[#172B3A]/80 max-w-xs">
              {alt}
            </p>
            <p className="text-[11px] text-[#172B3A]/55 mt-1">
              Dokumentasi resmi dapat diunggah melalui Media Center
            </p>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="mt-2 text-xs text-[#172B3A]/60 italic leading-relaxed">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
