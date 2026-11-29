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

  if (loading || !activeData || !activeData.course) {
    return null;
  }

  const course = activeData.course;
  const courseId = course._id || course.id;
  const progressPercent = Math.min(100, Math.max(0, activeData.progress || 0));
  const completedNodes = activeData.completedNodes ?? 0;
  const totalNodes = activeData.totalNodes || 7;
  const nodesLeft = activeData.nodesLeft ?? Math.max(0, totalNodes - completedNodes);
  const timeCompleted = activeData.completed_time_str || '00:00';
  const totalTime = activeData.total_time_str || '56:00 min';
  const moduleLabel = activeData.current_module_label || 'Module 2 - Ecommerce Growth & Digital Marketing';
  const upcomingNode = activeData.upcoming_node_title || 'Conversion Rate Optimisation & Customer Experience';
  const categoryName = typeof course.category_id === 'object' && course.category_id?.name 
    ? course.category_id.name 
    : (typeof course.category_id === 'string' ? course.category_id : 'Professional Track');

  const isCourseComplete = progressPercent >= 100;

  // Milestone nodes generator for the interactive road
  const milestones = Array.from({ length: totalNodes }, (_, idx) => {
    const isCompleted = idx < completedNodes;
    const isCurrent = isCourseComplete ? false : (idx === completedNodes);
    const isSummit = idx === totalNodes - 1;
    return {
      index: idx,
      title: isSummit 
        ? 'Summit Milestone' 
        : isCurrent 
        ? upcomingNode 
        : `Unit ${idx + 1}`,
      isCompleted,
      isCurrent,
      isSummit,
      percentage: Math.round(((idx + 1) / totalNodes) * 100)
    };
  });

  return (
    <section className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-6 animate-fade-in-up">
      {/* ── MAIN ELEVATED DASHBOARD RESUME CARD ── */}
      <div className="relative rounded-3xl bg-white dark:bg-[#0E1726] border border-slate-200/90 dark:border-slate-800 shadow-xl overflow-hidden p-6 sm:p-8 lg:p-10 transition-all">
        
        {/* Subtle Signature Dotted Matrix Texture */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-20 dark:opacity-10"
          style={{
            backgroundImage: 'radial-gradient(rgba(30, 41, 59, 0.4) 1.2px, transparent 1.2px)',
            backgroundSize: '24px 24px'
          }}
        />

        {/* Ambient Radial Color Gradients */}
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        {/* ── CARD TOP BAR: COURSE TITLE & CANDIDATE ACTION ── */}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800/80">
          
          {/* Left: Badges, Title & Up Next */}
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">
                {categoryName}
              </span>
              <span className={`px-3 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase flex items-center gap-1.5 ${
                isCourseComplete
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
              }`}>
                <span className={`w-2 h-2 rounded-full ${isCourseComplete ? 'bg-amber-500 shadow-[0_0_6px_#f59e0b]' : 'bg-emerald-500 animate-ping'}`} />
                {isCourseComplete ? '🏆 Course Mastered & Completed' : 'Active Enrollment'}
              </span>
              <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hidden sm:inline">
                {moduleLabel}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-['Poppins',sans-serif] tracking-tight">
              {course.title}
            </h2>

            <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <span>🎯 Current Target:</span>
              <span className="text-slate-800 dark:text-slate-200 font-bold truncate max-w-md">
                {upcomingNode}
              </span>
            </p>
          </div>

          {/* Right: Mascot Profile Snippet & High-Energy CTAs */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 shrink-0">
            {/* Mascot Avatar Widget */}
            <div className="flex items-center gap-3 pr-2 border-r border-slate-200 dark:border-slate-800 hidden md:flex">
              <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-slate-800 dark:to-slate-700 p-0.5 border-2 border-blue-500/30 shadow-sm overflow-hidden">
                <Image
                  src={mascotImg}
                  alt="Candidate Explorer Mascot"
                  width={48}
                  height={48}
                  className="w-full h-full object-cover object-top rounded-xl"
                  priority
                />
                <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900" />
              </div>
              <div className="text-left text-xs font-mono">
                <div className="font-bold text-slate-900 dark:text-white">
                  {isCourseComplete ? '🏆 Summit Champion' : 'Active Scout'}
                </div>
                <div className="text-emerald-600 font-semibold text-[11px]">
                  {isCourseComplete ? '100% Course Mastered' : `${progressPercent}% Mastered`}
                </div>
              </div>
            </div>

            {/* Quick Map Link */}
            <button
              type="button"
              onClick={() => router.push(`/learn/${courseId}?view=map`)}
              className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-all flex items-center gap-2 cursor-pointer"
              title="Open full interactive Road Map"
            >
              <span>🗺️</span>
              <span className="hidden sm:inline">Course Map</span>
            </button>

            {/* Main Resume Journey CTA */}
            <button
              type="button"
              onClick={() => router.push(`/learn/${courseId}`)}
              className="relative overflow-hidden group px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#FF7D47] via-[#FF6B35] to-[#E85D26] hover:opacity-95 text-white font-extrabold text-xs sm:text-sm tracking-wide shadow-[0_8px_25px_rgba(255,107,53,0.35)] hover:shadow-[0_10px_30px_rgba(255,107,53,0.5)] transition-all transform hover:-translate-y-0.5 active:scale-95 flex items-center gap-2 cursor-pointer"
            >
              <div className="absolute inset-0 bg-white/20 -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
              <span>Resume Journey</span>
              <span className="font-bold transition-transform group-hover:translate-x-1">→</span>
            </button>
          </div>
        </div>

        {/* ── METRIC TILES ROW (CLEAN, ELEVATED & BALANCED) ── */}
        <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-4 py-6">
          {/* Tile 1: Time Spent */}
          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-lg font-bold shrink-0">
              ⏱️
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                TIME COMPLETED
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                {timeCompleted} <span className="text-xs text-slate-400 font-normal">/ {totalTime}</span>
              </div>
            </div>
          </div>

          {/* Tile 2: Nodes Mastered */}
          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-lg font-bold shrink-0">
              🎯
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                NODES MASTERED
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                {completedNodes} <span className="text-xs text-slate-400 font-normal">/ {totalNodes} units</span>
              </div>
            </div>
          </div>

          {/* Tile 3: XP Telemetry */}
          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-lg font-bold shrink-0">
              ⚡
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                ACCRUED SCORE
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono text-amber-600 dark:text-amber-400">
                +{activeData.xp || (completedNodes * 120 + 50)} XP
              </div>
            </div>
          </div>

          {/* Tile 4: Overall Progress */}
          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center text-lg font-bold shrink-0">
              🚀
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                OVERALL MASTERY
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                {progressPercent}% <span className="text-xs text-slate-400 font-normal">({nodesLeft} to summit)</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── INTERACTIVE 3D PROGRESS HIGHWAY & CHECKPOINT NODES ── */}
        <div className="relative z-10 pt-4 pb-2">
          
          {/* Header Legend */}
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 mb-6 flex-wrap gap-3">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>Completed ({completedNodes})</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF6B35] animate-pulse" />
                <span>Current Apex ({progressPercent}%)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                <span>Summit Ahead</span>
              </span>
            </div>

            <div className="text-xs font-mono text-slate-400">
              Click any node to preview unit curriculum
            </div>
          </div>

          {/* Horizontal Track Canvas */}
          <div className="relative py-10 px-2 sm:px-6">
            
            {/* Background Track Ribbon */}
            <div className="relative h-4 sm:h-5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden shadow-inner">
              {/* Completed Emerald Glow Line */}
              <div 
                className="h-full bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 rounded-full transition-all duration-700 shadow-[0_0_12px_rgba(16,185,129,0.5)]"
                style={{ width: `${progressPercent}%` }}
              />
              {/* Centerline Highway Dashes */}
              <div 
                className="absolute inset-0 pointer-events-none opacity-40"
                style={{
                  backgroundImage: 'repeating-linear-gradient(90deg, #FFFFFF, #FFFFFF 8px, transparent 8px, transparent 18px)'
                }}
              />
            </div>

            {/* Checkpoint Milestone Nodes along the Track */}
            <div className="absolute top-1/2 -translate-y-1/2 left-2 sm:left-6 right-2 sm:right-6 flex justify-between items-center pointer-events-none">
              {milestones.map((node, i) => {
                return (
                  <div 
                    key={`node-${i}`} 
                    className="relative flex flex-col items-center pointer-events-auto"
                  >
                    {/* Node Visual Button */}
                    <button
                      type="button"
                      onClick={() => router.push(`/learn/${courseId}`)}
                      className={`relative w-9 h-9 sm:w-11 sm:h-11 rounded-2xl border-2 flex items-center justify-center font-bold text-xs transition-all transform hover:scale-115 cursor-pointer shadow-md ${
                        node.isCompleted 
                          ? 'bg-emerald-500 border-emerald-400 text-white shadow-emerald-500/25'
                          : node.isCurrent
                          ? 'bg-gradient-to-br from-[#FF7D47] to-[#FF6B35] border-white text-white shadow-[#FF6B35]/40 ring-4 ring-[#FF6B35]/20 animate-pulse'
                          : node.isSummit
                          ? 'bg-amber-500/10 border-amber-500/40 text-amber-500 hover:bg-amber-500 hover:text-white'
                          : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400'
                      }`}
                      title={node.title}
                    >
                      {node.isCompleted ? (
                        <span className="text-sm font-extrabold">✓</span>
                      ) : node.isCurrent ? (
                        <span className="text-sm">⚡</span>
                      ) : node.isSummit ? (
                        <span className="text-sm">🏆</span>
                      ) : (
                        <span className="text-[10px] font-mono">{i + 1}</span>
                      )}
                    </button>

                    {/* Active Mascot Perched atop Current Node or Summit */}
                    {(node.isCurrent || (isCourseComplete && node.isSummit)) && (
                      <div className="absolute -top-16 flex flex-col items-center animate-bounce select-none pointer-events-none">
                        <div className={`px-2.5 py-0.5 rounded-full font-mono text-[9px] font-extrabold uppercase tracking-wider shadow-md mb-1 whitespace-nowrap border ${
                          isCourseComplete
                            ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-900 border-yellow-200'
                            : 'bg-[#2B4788] text-white border-white/40'
                        }`}>
                          {isCourseComplete ? '🏆 SUMMIT CHAMPION' : 'YOU ARE HERE'}
                        </div>
                        <div className={`w-10 h-10 rounded-full border-2 bg-white shadow-lg overflow-hidden p-0.5 ${
                          isCourseComplete ? 'border-amber-400 ring-4 ring-amber-400/30' : 'border-[#FF6B35]'
                        }`}>
                          <Image
                            src={mascotImg}
                            alt="Student Mascot"
                            width={36}
                            height={36}
                            className="w-full h-full object-cover object-top rounded-full"
                          />
                        </div>
                      </div>
                    )}

                    {/* Node Bottom Label */}
                    <div className="absolute top-12 sm:top-14 text-center select-none pointer-events-none whitespace-nowrap">
                      <span className={`text-[10px] sm:text-[11px] font-mono font-bold block ${
                        node.isCurrent 
                          ? 'text-[#FF6B35]' 
                          : node.isCompleted 
                          ? 'text-emerald-600 dark:text-emerald-400' 
                          : 'text-slate-400'
                      }`}>
                        {node.isSummit ? 'Summit 100%' : `${node.percentage}%`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

          </div>

          {/* Bottom Descriptive Trajectory Footer */}
          <div className="mt-14 sm:mt-16 pt-5 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="text-emerald-500 font-bold">
                {isCourseComplete 
                  ? '🏆 100% Mastered • All Units Completed' 
                  : `✓ ${completedNodes} of ${totalNodes} Units Mastered`}
              </span>
              <span>•</span>
              <span className="text-slate-400">
                {isCourseComplete 
                  ? 'Certificate of Completion issued! Review curriculum anytime.' 
                  : 'Next practical milestone awaits your completion'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href={`/courses/${courseId}/preview`}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
              >
                Review Full Syllabus →
              </Link>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
