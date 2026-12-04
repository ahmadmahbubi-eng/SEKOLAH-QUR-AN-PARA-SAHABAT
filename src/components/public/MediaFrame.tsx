import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface MediaFrameProps {
  src?: string | null;
  alt: string;
  aspectClass?: string;
  caption?: string;
  className?: string;
  priority?: boolean;
  fit?: 'cover' | 'contain';
}

export function MediaFrame({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  caption,
  className = '',
  priority = false,
  fit = 'cover',
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className={`overflow-hidden ${className}`}>
      <div className={`relative w-full ${aspectClass} overflow-hidden bg-[#F5F8F5]`}>
        {src && !failed ? (
          <img
            src={src}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className={`w-full h-full ${fit === 'contain' ? 'object-contain p-2 bg-white' : 'object-cover'} transition-transform duration-300 ease-out`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-br from-[#F5F8F5] to-[#E6EFE8] text-[#17251D]/70">
            <BookOpen className="w-6 h-6 text-[#008D43] mb-2" />
            <p className="font-display text-sm font-semibold text-[#003D25] max-w-xs">{alt}</p>
            <p className="text-[11px] text-[#17251D]/60 mt-1">
              Dokumentasi resmi dapat diunggah melalui Media Center Admin
            </p>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="mt-2 text-xs text-[#17251D]/65 leading-relaxed">{caption}</figcaption>
      )}
    </figure>
  );
}
