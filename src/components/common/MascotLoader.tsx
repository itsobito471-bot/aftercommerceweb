'use client';

import React from 'react';
import Image from 'next/image';
import procGif from '@/assets/images/mascot-processing.gif';
import succGif from '@/assets/images/mascot-success.gif';

export type MascotLoaderVariant = 'processing' | 'receiving' | 'loading' | 'success' | 'completed';

interface MascotLoaderProps {
  variant?: MascotLoaderVariant;
  size?: 'sm' | 'md' | 'lg' | number;
  title?: string;
  subtitle?: string;
  className?: string;
  showBadge?: boolean;
}

export default function MascotLoader({
  variant = 'processing',
  size = 'md',
  title,
  subtitle,
  className = '',
  showBadge = true
}: MascotLoaderProps) {
  const isSuccess = variant === 'success' || variant === 'completed';

  const pixelSize = typeof size === 'number' 
    ? size 
    : size === 'sm' 
    ? 120 
    : size === 'lg' 
    ? 220 
    : 160;

  const currentGif = isSuccess ? succGif : procGif;

  return (
    <div className={`flex flex-col items-center justify-center text-center p-4 ${className}`}>
      {/* Animated Avatar GIF Wrapper with Glow */}
      <div 
        className="relative flex items-center justify-center select-none"
        style={{ width: pixelSize, height: pixelSize }}
      >
        {/* Soft Ambient Radial Backing Aura */}
        <div 
          className={`absolute inset-3 rounded-full filter blur-xl opacity-60 pointer-events-none transition-all duration-700 ${
            isSuccess 
              ? 'bg-emerald-400/30 animate-pulse' 
              : 'bg-blue-500/25 animate-pulse-glow'
          }`}
        />

        {/* Master Optimized Mascot GIF */}
        <Image
          src={currentGif}
          alt={isSuccess ? 'Payment Completed Successfully' : 'Receiving Payment and Authorizing Enrollment'}
          width={pixelSize}
          height={pixelSize}
          priority
          unoptimized
          className="relative z-10 w-full h-full object-contain filter drop-shadow-[0_8px_20px_rgba(0,0,0,0.12)] transition-transform duration-300"
        />
      </div>

      {/* Dynamic Status Badges and Contextual Copy */}
      {(title || subtitle || showBadge) && (
        <div className="mt-3.5 space-y-1.5 max-w-md">
          {showBadge && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase mb-1 shadow-2xs">
              {isSuccess ? (
                <span className="bg-emerald-100 text-emerald-800 border border-emerald-300/80 px-3 py-1 rounded-full flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  <span>TRANSACTION VERIFIED & ENROLLED</span>
                </span>
              ) : (
                <span className="bg-blue-100 text-blue-800 border border-blue-300/80 px-3 py-1 rounded-full flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                  <span>RECEIVING & ALLOCATING SEAT</span>
                </span>
              )}
            </div>
          )}

          {title && (
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight leading-snug">
              {title}
            </h3>
          )}

          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
