"use client";

import React, { forwardRef } from 'react';
import Link from 'next/link';

export type ButtonVariant = 
  | 'primary'      // Vibrant Brand CTA (Orange gradient: #FF7D47 -> #FF6B35)
  | 'brand'        // Brand Corporate Blue (#2B4788)
  | 'secondary'    // High contrast surface with solid border & dark-readable text
  | 'outline'      // Bordered brand outline
  | 'dashed'       // Dashed border for additive/builder items ("+ Add Option", "+ Add Question")
  | 'ghost'        // Subtle hover, no border
  | 'danger';      // Destructive / delete actions (Rose)

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  href?: string;
  target?: string;
  rel?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  disabled,
  className = '',
  href,
  target,
  rel,
  type = 'button',
  ...props
}, ref) => {
  // Base classes with brand typography, smooth transitions, and tactile click response
  const baseClasses = "inline-flex items-center justify-center font-semibold transition-all duration-200 select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.98]";

  // Size definitions
  const sizeClasses = {
    sm: "px-3 py-1.5 text-xs rounded-lg gap-1.5",
    md: "px-4 py-2.5 text-sm rounded-lg gap-2",
    lg: "px-6 py-3 text-base rounded-xl gap-2.5",
  }[size];

  // Variant definitions using AfterCommerce Brandbook colors
  const variantClasses = {
    primary: "bg-gradient-to-r from-[#FF7D47] to-[#FF6B35] hover:from-[#FF6B35] hover:to-[#E85520] text-white shadow-md hover:shadow-lg border border-transparent shadow-[#FF6B35]/25 font-bold",
    brand: "bg-[#2B4788] hover:bg-[#1E3494] text-white shadow-md hover:shadow-lg border border-[#2B4788] shadow-[#2B4788]/25 font-bold",
    secondary: "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-950 dark:hover:text-white hover:border-slate-400 dark:hover:border-slate-600 shadow-sm font-semibold",
    outline: "bg-transparent text-[#2B4788] dark:text-indigo-300 border-2 border-[#2B4788] dark:border-indigo-400 hover:bg-[#2B4788]/10 dark:hover:bg-indigo-400/10 font-bold",
    dashed: "bg-indigo-50/90 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 border border-dashed border-indigo-400 dark:border-indigo-500/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 shadow-sm font-bold",
    ghost: "bg-transparent text-slate-800 dark:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 font-semibold",
    danger: "bg-rose-600 hover:bg-rose-700 text-white shadow-md border border-rose-600 shadow-rose-600/25 font-bold",
  }[variant];

  const content = (
    <>
      {isLoading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
      ) : (
        leftIcon && <span className="shrink-0 flex items-center">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && <span className="shrink-0 flex items-center">{rightIcon}</span>}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        target={target}
        rel={rel}
        className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {content}
    </button>
  );
});

Button.displayName = 'Button';
