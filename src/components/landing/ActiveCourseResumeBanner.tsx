'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { getStudentProgress } from '@/services/userApi';
import mascotImg from '@/assets/images/mascot-atlas.png';

interface ActiveProgressData {
  enrollment_id: string;
  course: {
    _id: string;
    id?: string;
    title: string;
    slug?: string;
    category_id?: { name: string; slug?: string } | string;
    featured_image_url?: string;
  };
  progress: number;
  completedNodes: number;
  totalNodes: number;
  nodesLeft: number;
  xp: number;
  status: string;
  last_accessed_unit_id?: string;
  current_module_label?: string;
  upcoming_node_title?: string;
  completed_time_str?: string;
  total_time_str?: string;
}

export default function ActiveCourseResumeBanner() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [activeData, setActiveData] = useState<ActiveProgressData | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function checkActiveTelemetry() {
      try {
        const res = await getStudentProgress();
        if (isMounted && res.success && res.data && res.data.course) {
          setActiveData(res.data);
        }
      } catch (err) {
        // Not logged in or error: silently hide banner
        console.debug('No active enrolled student progress:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    checkActiveTelemetry();

    return () => {
      isMounted = false;
    };
  }, []);

  // Calculate coordinates along a smooth cubic bezier road
  // P0 = (80, 185), P1 = (280, 185), P2 = (520, 130), P3 = (820, 70)
  const getRoadPoint = (t: number) => {
    const clampedT = Math.max(0, Math.min(1, t));
    // Approximate cubic Bézier sampling
    const p0 = { x: 80, y: 185 };
    const p1 = { x: 300, y: 180 };
    const p2 = { x: 520, y: 125 };
    const p3 = { x: 820, y: 70 };

    const mt = 1 - clampedT;
    const mt2 = mt * mt;
    const mt3 = mt2 * mt;
    const t2 = clampedT * clampedT;
    const t3 = t2 * clampedT;

    const x = mt3 * p0.x + 3 * mt2 * clampedT * p1.x + 3 * mt * t2 * p2.x + t3 * p3.x;
    const y = mt3 * p0.y + 3 * mt2 * clampedT * p1.y + 3 * mt * t2 * p2.y + t3 * p3.y;

    return { x, y };
  };

  if (loading || !activeData || !activeData.course) {
    return null;
  }

  const course = activeData.course;
  const courseId = course._id || course.id;
  const progressPercent = Math.min(100, Math.max(0, activeData.progress || 0));
  const completedNodes = activeData.completedNodes ?? 0;
  const totalNodes = activeData.totalNodes || 10;
  const nodesLeft = activeData.nodesLeft ?? Math.max(0, totalNodes - completedNodes);
  const timeCompleted = activeData.completed_time_str || '00:00';
  const totalTime = activeData.total_time_str || '50:00 min';
  const moduleLabel = activeData.current_module_label || 'Module 1 - Active Focus';
  const upcomingNode = activeData.upcoming_node_title || 'Core Milestone Unit';

  // Calculate mascot apex coordinates along road curve
  const apexT = Math.max(0.12, Math.min(0.92, progressPercent / 100));
  const apexPoint = getRoadPoint(apexT);

  // Milestone points along the curve
  const m25 = getRoadPoint(0.25);
  const m50 = getRoadPoint(0.50);

  return (
    <section className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-6">
      
      {/* ── TOP HEADER ROW ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E3A8A] font-['Poppins',sans-serif] tracking-tight">
            {course.title}
          </h2>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Continue where you left off
          </p>
        </div>

        <div className="self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 font-mono text-xs font-bold shadow-2xs">
            <span>●</span>
            <span>{moduleLabel}</span>
          </span>
        </div>
      </div>

      {/* ── METRIC TILES ROW ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 items-baseline mb-6">
        
        {/* Time Completed */}
        <div>
          <div className="text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
            TIME COMPLETED
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-extrabold font-mono text-[#1A1A2E]">
              {timeCompleted}
            </span>
            <span className="text-xs sm:text-sm font-mono text-slate-400">
              / {totalTime}
            </span>
          </div>
        </div>

        {/* Nodes Mastered */}
        <div>
          <div className="text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
            NODES MASTERED
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-extrabold font-mono text-[#1A1A2E]">
              {completedNodes}
            </span>
            <span className="text-xs sm:text-sm font-mono text-slate-400">
              / {totalNodes} nodes
            </span>
          </div>
        </div>

        {/* Overall Progress */}
        <div>
          <div className="text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 mb-1">
            OVERALL PROGRESS
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-emerald-500">
            {progressPercent}%
          </div>
        </div>

        {/* Dynamic Summary Note */}
        <div className="col-span-2 sm:col-span-1 text-xs sm:text-sm font-medium text-slate-600 sm:text-right">
          You&apos;re <span className="text-emerald-600 font-bold">{progressPercent}%</span> there — <span className="text-blue-700 font-bold">{nodesLeft} nodes to go</span>.
        </div>
      </div>

      {/* ── MAIN JOURNEY CARD (Matches Image) ── */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-7 lg:p-8 relative overflow-hidden">
        
        {/* Subtle Dotted Lattice Texture */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage: 'radial-gradient(#94A3B8 1px, transparent 1px)',
            backgroundSize: '22px 22px'
          }}
        />

        {/* Card Header: Legend on Left, Upcoming Node & Resume CTA on Right */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 mb-4">
          
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span>Completed ({completedNodes} nodes)</span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF6B35]" />
              <span>Current Apex: {progressPercent}%</span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              <span>Summit Ahead</span>
            </span>
          </div>

          {/* Right Action Block */}
          <div className="flex items-center gap-4 sm:gap-6 ml-auto">
            <div className="text-right hidden sm:block">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                UPCOMING NODE
              </div>
              <div className="text-xs font-bold text-slate-800 truncate max-w-[180px] md:max-w-xs">
                Next: {upcomingNode}
              </div>
            </div>

            <button
              onClick={() => router.push(`/learn/${courseId}`)}
              className="inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-2.5 sm:py-3 rounded-full bg-gradient-to-r from-[#FF7D47] to-[#FF6B35] hover:from-[#ff8c5a] hover:to-[#ff7642] text-white font-bold text-xs sm:text-sm shadow-[0_6px_20px_rgba(255,107,53,0.35)] hover:shadow-[0_8px_25px_rgba(255,107,53,0.45)] transition-all transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
            >
              <span>Resume Journey</span>
              <span className="font-bold">→</span>
            </button>
          </div>
        </div>

        {/* ── ASCENDING CURVED ROAD GRAPHIC ── */}
        <div className="relative z-10 w-full overflow-x-auto overflow-y-visible py-4 sm:py-6">
          <div className="min-w-[680px] sm:min-w-0">
            <svg 
              viewBox="0 0 900 230" 
              className="w-full h-auto overflow-visible select-none pointer-events-none"
              fill="none" 
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient id="roadGreenGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#059669" />
                  <stop offset="100%" stopColor="#10B981" />
                </linearGradient>

                <linearGradient id="roadNavyGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#1E3A8A" />
                  <stop offset="100%" stopColor="#0F172A" />
                </linearGradient>

                <filter id="roadShadow" x="-10%" y="-20%" width="120%" height="160%">
                  <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#0F172A" floodOpacity="0.16" />
                </filter>
              </defs>

              {/* 1. Underlying Complete Road Highway Body (Deep Navy for remaining) */}
              <path
                d="M 80,185 C 300,180 520,125 820,70"
                stroke="url(#roadNavyGrad)"
                strokeWidth="34"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#roadShadow)"
              />

              {/* 2. Completed Road Overlay (Vibrant Green based on progress) */}
              <path
                d="M 80,185 C 300,180 520,125 820,70"
                stroke="url(#roadGreenGrad)"
                strokeWidth="34"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="770"
                strokeDashoffset={770 * (1 - Math.max(0.04, progressPercent / 100))}
              />

              {/* 3. Centerline: White Dashed Line */}
              <path
                d="M 80,185 C 300,180 520,125 820,70"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeDasharray="6 9"
                strokeLinecap="round"
                opacity="0.85"
              />

              {/* 4. Milestones Pins along road */}
              {/* 25% Scope Milestone */}
              <g transform={`translate(${m25.x}, ${m25.y})`} className="cursor-pointer">
                <circle 
                  cx="0" 
                  cy="0" 
                  r="12" 
                  fill={progressPercent >= 25 ? '#10B981' : '#1E293B'} 
                  stroke="#FFFFFF" 
                  strokeWidth="2.5" 
                />
                <text 
                  x="0" 
                  y="4" 
                  textAnchor="middle" 
                  fill="#FFFFFF" 
                  fontSize="10" 
                  fontWeight="bold" 
                  fontFamily="sans-serif"
                >
                  ✓
                </text>
                <text 
                  x="0" 
                  y="26" 
                  textAnchor="middle" 
                  fill="#475569" 
                  fontSize="9" 
                  fontWeight="bold" 
                  fontFamily="monospace"
                >
                  25% Scope
                </text>
              </g>

              {/* 50% Midterm Milestone */}
              <g transform={`translate(${m50.x}, ${m50.y})`} className="cursor-pointer">
                <circle 
                  cx="0" 
                  cy="0" 
                  r="12" 
                  fill={progressPercent >= 50 ? '#10B981' : '#1E293B'} 
                  stroke="#FFFFFF" 
                  strokeWidth="2.5" 
                />
                <text 
                  x="0" 
                  y="4" 
                  textAnchor="middle" 
                  fill="#FFFFFF" 
                  fontSize="10" 
                  fontWeight="bold" 
                  fontFamily="sans-serif"
                >
                  {progressPercent >= 50 ? '✓' : '•'}
                </text>
                <text 
                  x="0" 
                  y="26" 
                  textAnchor="middle" 
                  fill="#475569" 
                  fontSize="9" 
                  fontWeight="bold" 
                  fontFamily="monospace"
                >
                  50% Midterm
                </text>
              </g>

              {/* 5. Summit Apex Badge at 100% End of Road */}
              <g transform="translate(820, 70)">
                <circle cx="0" cy="0" r="18" fill="#0B1536" stroke="#FF7D47" strokeWidth="2.5" />
                <text x="0" y="5" textAnchor="middle" fontSize="16">
                  🏆
                </text>
                <text x="0" y="32" textAnchor="middle" fill="#0F172A" fontSize="9" fontWeight="bold" fontFamily="monospace">
                  Summit 100%
                </text>
              </g>

              {/* 6. Current Student Apex Mascot on the road */}
              <g transform={`translate(${apexPoint.x}, ${apexPoint.y})`}>
                
                {/* Speech Bubble / Flag: YOU (73%) */}
                <g transform="translate(0, -38)">
                  <rect 
                    x="-34" 
                    y="-12" 
                    width="68" 
                    height="22" 
                    rx="11" 
                    fill="#FFF7ED" 
                    stroke="#FF7D47" 
                    strokeWidth="1.5" 
                  />
                  <polygon points="-4,10 4,10 0,14" fill="#FF7D47" />
                  <text 
                    x="0" 
                    y="3" 
                    textAnchor="middle" 
                    fill="#EA580C" 
                    fontSize="9" 
                    fontWeight="800" 
                    fontFamily="monospace"
                  >
                    YOU ({progressPercent}%)
                  </text>
                </g>

                {/* Mascot Avatar Circular Badge */}
                <circle cx="0" cy="0" r="17" fill="#FFFFFF" stroke="#FF6B35" strokeWidth="2" filter="url(#roadShadow)" />
                <clipPath id="mascotClip">
                  <circle cx="0" cy="0" r="15" />
                </clipPath>
                
                <foreignObject x="-15" y="-15" width="30" height="30" clipPath="url(#mascotClip)">
                  <div className="w-full h-full flex items-center justify-center bg-blue-50">
                    <img 
                      src={mascotImg.src} 
                      alt="Student Mascot" 
                      className="w-full h-full object-contain" 
                    />
                  </div>
                </foreignObject>

                {/* Label Below Mascot */}
                <text 
                  x="0" 
                  y="28" 
                  textAnchor="middle" 
                  fill="#0F172A" 
                  fontSize="9" 
                  fontWeight="bold" 
                  fontFamily="monospace"
                >
                  {progressPercent}% Audit
                </text>
              </g>

            </svg>
          </div>
        </div>

      </div>

    </section>
  );
}
