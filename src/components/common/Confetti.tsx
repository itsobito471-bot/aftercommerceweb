'use client';

import React, { useEffect, useRef } from 'react';

interface ConfettiProps {
  active?: boolean;
  duration?: number; // ms to keep emitting, default 4000
  onComplete?: () => void;
}

interface Particle {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  angle: number;
  angularVelocity: number;
  color: string;
  shape: 'rect' | 'circle' | 'ribbon';
  alpha: number;
  decay: number;
  wobble: number;
  wobbleSpeed: number;
}

const BRAND_COLORS = [
  '#2563EB', // Royal Blue
  '#10B981', // Emerald
  '#FF6B35', // Orange
  '#F59E0B', // Amber / Gold
  '#8B5CF6', // Purple
  '#06B6D4', // Cyan
  '#EC4899', // Pink
  '#14B8A6'  // Teal
];

export default function Confetti({ active = true, duration = 4500, onComplete }: ConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const particles: Particle[] = [];
    const particleCount = Math.min(180, Math.floor(width / 7));
    const startTime = Date.now();

    // Spawn initial particles from two bottom corners / cannons
    for (let i = 0; i < particleCount; i++) {
      const isLeft = Math.random() < 0.5;
      const originX = isLeft ? width * 0.15 : width * 0.85;
      const originY = height * 0.85;

      const angle = isLeft
        ? -Math.PI / 4 + (Math.random() - 0.5) * 0.55
        : (-3 * Math.PI) / 4 + (Math.random() - 0.5) * 0.55;

      const speed = 14 + Math.random() * 18;

      particles.push({
        x: originX,
        y: originY,
        w: 8 + Math.random() * 8,
        h: 6 + Math.random() * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        angle: Math.random() * 360,
        angularVelocity: (Math.random() - 0.5) * 12,
        color: BRAND_COLORS[Math.floor(Math.random() * BRAND_COLORS.length)],
        shape: Math.random() < 0.6 ? 'rect' : Math.random() < 0.85 ? 'circle' : 'ribbon',
        alpha: 1,
        decay: 0.003 + Math.random() * 0.003,
        wobble: Math.random() * 10,
        wobbleSpeed: 0.1 + Math.random() * 0.1
      });
    }

    let animId: number;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const elapsed = Date.now() - startTime;
      const isEmitting = elapsed < duration;

      // Add gentle secondary drizzle while emitting
      if (isEmitting && particles.length < 240 && Math.random() < 0.4) {
        particles.push({
          x: Math.random() * width,
          y: -10,
          w: 8 + Math.random() * 6,
          h: 6 + Math.random() * 8,
          vx: (Math.random() - 0.5) * 3,
          vy: 2 + Math.random() * 4,
          angle: Math.random() * 360,
          angularVelocity: (Math.random() - 0.5) * 8,
          color: BRAND_COLORS[Math.floor(Math.random() * BRAND_COLORS.length)],
          shape: Math.random() < 0.6 ? 'rect' : 'circle',
          alpha: 1,
          decay: 0.004 + Math.random() * 0.004,
          wobble: Math.random() * 10,
          wobbleSpeed: 0.1 + Math.random() * 0.1
        });
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];

        // Physics update
        p.vy += 0.38; // gravity
        p.vx *= 0.985; // air drag
        p.vy *= 0.985;
        p.wobble += p.wobbleSpeed;
        p.x += p.vx + Math.sin(p.wobble) * 1.2;
        p.y += p.vy;
        p.angle += p.angularVelocity;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > height + 20) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.angle * Math.PI) / 180);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'ribbon') {
          ctx.fillRect(-p.w / 2, -p.h, p.w, p.h * 1.8);
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }

        ctx.restore();
      }

      if (particles.length > 0) {
        animId = requestAnimationFrame(render);
      } else {
        if (onComplete) onComplete();
      }
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, [active, duration, onComplete]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-[100000]"
      style={{ width: '100vw', height: '100vh' }}
    />
  );
}
