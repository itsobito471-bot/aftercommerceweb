"use client";

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { Course, Module, LearningUnit, LearningUnitType } from '@/types/course';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { getFullVideoUrl } from '@/components/course-builder/LearningUnitForm';
import mascotImg from '@/assets/images/mascot-atlas.png';

export interface CandidateJourneyPreviewProps {
  course: Course;
  onClose?: () => void;
  isOpen?: boolean;
}

interface JourneyNode {
  id: string;
  unitId?: string;
  moduleId: string;
  moduleTitle: string;
  moduleIndex: number;
  title: string;
  description: string;
  type: LearningUnitType;
  content_data: any;
  nodeNumber: number;
  durationMinutes: number;
  xpReward: number;
  status: 'ready';
  x: number; // percentage across canvas (e.g. 30 to 70)
  y: number; // pixel height along path
}

const getNodeVisualConfig = (type: LearningUnitType) => {
  switch (type) {
    case LearningUnitType.VIDEO:
      return {
        icon: '▶',
        symbol: '🎬',
        bgColor: 'bg-[#2B4788]',
        borderColor: 'border-blue-400',
        shadowColor: 'shadow-[#2B4788]/40',
        textColor: 'text-white',
        badgeClass: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
        label: 'Video Lecture'
      };
    case LearningUnitType.NOTES:
      return {
        icon: '📄',
        symbol: '📑',
        bgColor: 'bg-[#0D7A5F]',
        borderColor: 'border-emerald-400',
        shadowColor: 'shadow-emerald-700/40',
        textColor: 'text-white',
        badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
        label: 'Lecture Notes'
      };
    case LearningUnitType.ASSIGNMENT:
      return {
        icon: '📝',
        symbol: '💼',
        bgColor: 'bg-[#7C3AED]',
        borderColor: 'border-purple-400',
        shadowColor: 'shadow-purple-600/40',
        textColor: 'text-white',
        badgeClass: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20',
        label: 'Practical Assignment'
      };
    case LearningUnitType.ASSESSMENT:
      return {
        icon: '🏆',
        symbol: '⭐',
        bgColor: 'bg-[#D97706]',
        borderColor: 'border-amber-300',
        shadowColor: 'shadow-amber-500/40',
        textColor: 'text-white',
        badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
        label: 'Assessment Quiz'
      };
    default:
      return {
        icon: '📚',
        symbol: '📖',
        bgColor: 'bg-slate-700',
        borderColor: 'border-slate-400',
        shadowColor: 'shadow-slate-700/40',
        textColor: 'text-white',
        badgeClass: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
        label: 'Learning Unit'
      };
  }
};

/**
 * Converts rich HTML strings (such as from Quill Editor) into clean, readable plain text
 * with proper paragraph spacing and bullet points, removing internal Quill artifacts and HTML tags.
 */
export const htmlToPlainText = (html: string | undefined | null): string => {
  if (!html) return '';

  let str = html;
  // If the text contains escaped HTML tags like &lt;p&gt;, unescape them first
  if (str.includes('&lt;') && str.includes('&gt;')) {
    str = str
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  return str
    .replace(/<span\s+class="ql-ui"[^>]*>.*?<\/span>/gi, '')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/li>/gi, '')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

export const CandidateJourneyPreview: React.FC<CandidateJourneyPreviewProps> = ({
  course,
  onClose,
  isOpen = true
}) => {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<'map' | 'list'>('map');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeLessonModal, setActiveLessonModal] = useState<JourneyNode | null>(null);
  const [selectedSectionIdx, setSelectedSectionIdx] = useState<number>(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // Compute Journey Nodes from the live course curriculum
  const { nodes, sections, totalXP, totalDuration, totalNodes } = useMemo(() => {
    const rawModules = (course.modules && course.modules.length > 0)
      ? course.modules
      : [
          // Fallback demo modules if course has empty curriculum
          {
            id: 'demo-mod-1',
            course_id: course.id,
            title: 'Foundations of Tax & Levies',
            order_index: 1,
            unlock_days: 0,
            units: [
              { id: 'u1', module_id: 'demo-mod-1', title: 'Principles of Supply & Chargeability', type: LearningUnitType.VIDEO, order_index: 1, content_data: {} },
              { id: 'u2', module_id: 'demo-mod-1', title: 'Procedural Norms & Registration Rules', type: LearningUnitType.NOTES, order_index: 2, content_data: {} },
            ]
          },
          {
            id: 'demo-mod-2',
            course_id: course.id,
            title: 'Corporate GST & Deductions',
            order_index: 2,
            unlock_days: 0,
            units: [
              { id: 'u3', module_id: 'demo-mod-2', title: 'Reverse Charge Flow & ITC Basics', type: LearningUnitType.VIDEO, order_index: 1, content_data: {} },
              { id: 'u4', module_id: 'demo-mod-2', title: 'Valuation of Goods & Taxable Turnover', type: LearningUnitType.ASSIGNMENT, order_index: 2, content_data: {} },
              { id: 'u5', module_id: 'demo-mod-2', title: 'Input Tax Credit (ITC) Mechanics', type: LearningUnitType.VIDEO, order_index: 3, content_data: {} },
              { id: 'u6', module_id: 'demo-mod-2', title: 'E-invoicing & E-Way Bills Execution', type: LearningUnitType.NOTES, order_index: 4, content_data: {} }
            ]
          },
          {
            id: 'demo-mod-3',
            course_id: course.id,
            title: 'International Taxation & Summit',
            order_index: 3,
            unlock_days: 3,
            units: [
              { id: 'u7', module_id: 'demo-mod-3', title: 'Double Tax Relief & Cross-Border Frameworks', type: LearningUnitType.VIDEO, order_index: 1, content_data: {} },
              { id: 'u8', module_id: 'demo-mod-3', title: 'Transfer Pricing Principles & Arm Length Rules', type: LearningUnitType.NOTES, order_index: 2, content_data: {} },
              { id: 'u9', module_id: 'demo-mod-3', title: 'DTAA Treaties Practical Compliance', type: LearningUnitType.ASSIGNMENT, order_index: 3, content_data: {} },
              { id: 'u10', module_id: 'demo-mod-3', title: 'Forensic Audit & Risk Assessment Lab', type: LearningUnitType.VIDEO, order_index: 4, content_data: {} },
              { id: 'u11', module_id: 'demo-mod-3', title: 'Tax Mastery Certification Exam', type: LearningUnitType.ASSESSMENT, order_index: 5, content_data: {} }
            ]
          }
        ];

    let overallNodeIndex = 1;
    const computedNodes: JourneyNode[] = [];
    const computedSections: { id: string; title: string; index: number; nodeCount: number; durationMin: number; bannerY: number }[] = [];

    // Spacing configuration for serpentine path
    const ySpacing = 110;
    let currentY = 70;

    rawModules.forEach((mod, modIdx) => {
      const units = mod.units || [];
      const sectionNodeCount = units.length;
      let sectionDuration = 0;

      // Position for this module's transition banner on the road
      const bannerY = currentY;
      // Space between banner and the first node
      currentY += (units.length > 0 ? 95 : 50);

      units.forEach((u, unitIdx) => {
        const nodeNum = overallNodeIndex;
        const dur = (u.content_data as any)?.duration_seconds 
          ? Math.max(3, Math.round((u.content_data as any).duration_seconds / 60))
          : (u.type === LearningUnitType.VIDEO ? 8 : u.type === LearningUnitType.ASSIGNMENT ? 25 : u.type === LearningUnitType.ASSESSMENT ? 30 : 6);
        sectionDuration += dur;

        // Alternate x position along smooth winding curves (40% -> 62% -> 50% -> 38% -> 60%)
        const curveOffsets = [50, 58, 64, 56, 44, 36, 42, 52];
        const xPos = curveOffsets[(nodeNum - 1) % curveOffsets.length];

        computedNodes.push({
          id: `node-${u.id || nodeNum}`,
          unitId: u.id,
          moduleId: mod.id,
          moduleTitle: mod.title,
          moduleIndex: modIdx,
          title: u.title,
          description: u.description || '',
          type: u.type,
          content_data: u.content_data || {},
          nodeNumber: nodeNum,
          durationMinutes: dur,
          xpReward: dur * 5,
          status: 'ready',
          x: xPos,
          y: currentY
        });

        currentY += ySpacing;
        overallNodeIndex++;
      });

      computedSections.push({
        id: mod.id,
        title: mod.title,
        index: modIdx,
        nodeCount: sectionNodeCount,
        durationMin: sectionDuration,
        bannerY: bannerY
      });

      // Extra spacing before next section boundary
      currentY += 50;
    });

    const xpTotal = computedNodes.reduce((acc, n) => acc + n.xpReward, 0);
    const durTotal = computedNodes.reduce((acc, n) => acc + n.durationMinutes, 0);

    return {
      nodes: computedNodes,
      sections: computedSections,
      totalXP: xpTotal,
      totalDuration: durTotal,
      totalNodes: computedNodes.length
    };
  }, [course]);

  // Default selection to first node
  useEffect(() => {
    if (!selectedNodeId && nodes.length > 0) {
      setSelectedNodeId(nodes[0].id);
    }
  }, [nodes, selectedNodeId]);

  const selectedNode = useMemo(() => {
    return nodes.find(n => n.id === selectedNodeId) || nodes[0] || null;
  }, [nodes, selectedNodeId]);

  // Construct SVG Winding Road Path
  const roadSvgPath = useMemo(() => {
    if (nodes.length === 0) return '';
    let d = `M ${nodes[0].x * 8} ${nodes[0].y}`;
    for (let i = 1; i < nodes.length; i++) {
      const prev = nodes[i - 1];
      const curr = nodes[i];
      const prevX = prev.x * 8;
      const currX = curr.x * 8;
      const midY = (prev.y + curr.y) / 2;
      // Cubic bezier curve between nodes for organic winding road feel
      d += ` C ${prevX} ${midY}, ${currX} ${midY}, ${currX} ${curr.y}`;
    }
    return d;
  }, [nodes]);

  if (!isOpen || !mounted) return null;

  const previewContent = (
    <div className="fixed inset-0 z-[50000] w-screen h-screen bg-[#F5F2EF] dark:bg-[#09090b] flex flex-col overflow-hidden text-slate-800 dark:text-slate-100 font-sans animate-in fade-in duration-200">
      
      {/* ── TOP HEADER / GAMIFIED PROGRESS BAR ── */}
      <header className="shrink-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4 z-30 shadow-xs">
        
        {/* Course Track, Admin Simulation Badge & Title */}
        <div className="flex items-center gap-3 min-w-0">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 transition-all text-slate-700 dark:text-slate-200 font-bold active:scale-95 shrink-0 flex items-center gap-1.5"
              title="Return to Admin Editor"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="text-xs font-semibold hidden sm:inline">Back</span>
            </button>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-0.5">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center gap-1.5 shadow-xs shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                <span>ADMIN PREVIEW • CANDIDATE PERSPECTIVE</span>
              </span>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#2B4788]/10 text-[#2B4788] dark:text-indigo-300 border border-[#2B4788]/20">
                {course.category ? course.category : 'General Track'}
              </span>
              <span className="text-xs font-semibold opacity-60 truncate">
                Curriculum Flow: Section {selectedSectionIdx + 1} of {Math.max(1, sections.length)}
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate text-slate-900 dark:text-white">
              {course.title || 'Course Learning Journey'}
            </h1>
          </div>
        </div>

        {/* Course Content & Structure Metrics Center Pill */}
        <div className="hidden md:flex items-center gap-4 bg-slate-100/90 dark:bg-slate-800/90 px-4 py-2 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
          {/* Total Units */}
          <div className="flex items-center gap-2.5">
            <span className="text-base">📚</span>
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold tracking-wider font-mono opacity-60">Learning Units</span>
              <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">{totalNodes} Total Units</span>
            </div>
          </div>

          <div className="w-px h-6 bg-slate-300 dark:bg-slate-700" />

          {/* Sections */}
          <div className="flex items-center gap-2.5">
            <span className="text-base">📑</span>
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold tracking-wider font-mono opacity-60">Curriculum</span>
              <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">{sections.length} Sections</span>
            </div>
          </div>

          <div className="w-px h-6 bg-slate-300 dark:bg-slate-700" />

          {/* Content Duration */}
          <div className="flex items-center gap-2.5">
            <span className="text-base">⏱️</span>
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold tracking-wider font-mono opacity-60">Duration</span>
              <span className="text-xs font-bold font-mono text-indigo-600 dark:text-indigo-400">{totalDuration} Mins Content</span>
            </div>
          </div>

          <div className="w-px h-6 bg-slate-300 dark:bg-slate-700" />

          {/* Total XP */}
          <div className="flex items-center gap-2.5">
            <span className="text-base">⚡</span>
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold tracking-wider font-mono opacity-60">XP Potential</span>
              <span className="text-xs font-bold font-mono text-amber-600 dark:text-amber-400">{totalXP.toLocaleString()} XP</span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          {/* View Tab Toggle */}
          <div className="hidden sm:flex items-center rounded-xl p-1 bg-slate-200/80 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === 'map'
                  ? 'bg-[#2B4788] text-white font-bold shadow-xs'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              🗺️ Map View
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === 'list'
                  ? 'bg-[#2B4788] text-white font-bold shadow-xs'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              📋 Curriculum List
            </button>
          </div>

          {onClose && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onClose}
              leftIcon={<span>✕</span>}
            >
              Exit Preview
            </Button>
          )}
        </div>
      </header>

      {/* ── 3-COLUMN ADAPTIVE WORKSPACE ── */}
      <div className="flex-1 flex overflow-hidden relative">

        {/* ── LEFT COLUMN: CURRICULUM OUTLINE (SECTIONS) ── */}
        <aside className="w-64 lg:w-72 shrink-0 border-r border-slate-200 dark:border-white/10 bg-white/85 dark:bg-slate-900/80 backdrop-blur-md overflow-y-auto p-3.5 flex flex-col gap-3 z-20">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-bold uppercase tracking-wider font-mono text-slate-800 dark:text-slate-200">
              Curriculum ({sections.length})
            </h3>
            <span className="text-[10px] font-mono text-slate-500">
              {totalNodes} Units
            </span>
          </div>

          <div className="space-y-2">
            {sections.map((sec, sIdx) => {
              const isSelected = selectedSectionIdx === sIdx;
              return (
                <div
                  key={sec.id}
                  onClick={() => {
                    setSelectedSectionIdx(sIdx);
                    const firstNode = nodes.find(n => n.moduleId === sec.id);
                    if (firstNode) {
                      setSelectedNodeId(firstNode.id);
                    }
                    if (scrollContainerRef.current) {
                      scrollContainerRef.current.scrollTo({
                        top: Math.max(0, sec.bannerY - 30),
                        behavior: 'smooth'
                      });
                    }
                  }}
                  className={`p-3 rounded-xl border transition-all cursor-pointer select-none ${
                    isSelected
                      ? 'bg-[#2B4788] text-white border-[#2B4788] shadow-sm'
                      : 'bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1 text-[10px] font-mono">
                    <span className={isSelected ? 'text-indigo-200 font-bold' : 'text-slate-500'}>
                      Section {sIdx + 1}
                    </span>
                    <span className={isSelected ? 'text-white/80' : 'text-slate-400'}>
                      {sec.nodeCount} Units • {sec.durationMin}m
                    </span>
                  </div>

                  <h4 className={`text-xs font-bold leading-snug line-clamp-2 ${isSelected ? 'text-white' : 'text-slate-800 dark:text-slate-100'}`}>
                    {sec.title}
                  </h4>
                </div>
              );
            })}
          </div>
        </aside>

        {/* ── CENTER COLUMN: SERPENTINE WINDING ROAD CANVAS ── */}
        <main 
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto relative p-6 sm:p-10 flex flex-col items-center bg-[#F5F2EF] dark:bg-[#09090b]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(0,0,0,0.06) 1px, transparent 0)',
            backgroundSize: '24px 24px'
          }}
        >
          {activeTab === 'list' ? (
            /* Alternate List View */
            <div className="w-full max-w-2xl mx-auto space-y-4 py-4">
              {sections.map((sec, sIdx) => (
                <div key={sec.id} className="p-4 sm:p-5 rounded-2xl border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold uppercase text-indigo-600 dark:text-indigo-400">
                      Module {sIdx + 1}: {sec.nodeCount} Units
                    </span>
                    <span className="text-xs font-mono opacity-60">{sec.durationMin} mins</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{sec.title}</h3>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/60 pt-1">
                    {nodes.filter(n => n.moduleIndex === sIdx).map((n) => {
                      const visual = getNodeVisualConfig(n.type);
                      const isSelected = selectedNodeId === n.id;
                      return (
                        <div 
                          key={n.id}
                          onClick={() => {
                            setSelectedNodeId(n.id);
                            setSelectedSectionIdx(n.moduleIndex);
                          }}
                          className={`py-2.5 px-3 flex items-center justify-between gap-3 cursor-pointer rounded-xl transition-all ${
                            isSelected
                              ? 'bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center font-bold text-[11px] font-mono shrink-0">
                              {n.nodeNumber}
                            </span>
                            <span className="text-xs font-semibold truncate text-slate-800 dark:text-slate-200">{n.title}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] font-mono opacity-60 hidden sm:inline">{n.durationMinutes}m</span>
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase border ${visual.badgeClass}`}>
                              {visual.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Primary Winding Road Visual Canvas */
            <div className="relative w-full max-w-[800px] min-h-[1400px] flex flex-col items-center">
              
              {/* Serpentine Road SVG Layer */}
              <svg 
                className="absolute top-0 left-0 w-full pointer-events-none z-0" 
                style={{ height: `${nodes[nodes.length - 1]?.y + 160 || 1400}px` }}
                viewBox={`0 0 800 ${nodes[nodes.length - 1]?.y + 160 || 1400}`}
                preserveAspectRatio="none"
              >
                <defs>
                  {/* Road Shadow */}
                  <filter id="road-shadow" x="-10%" y="-10%" width="120%" height="120%">
                    <feDropShadow dx="0" dy="6" stdDeviation="6" floodOpacity="0.25" />
                  </filter>
                  {/* Neon Glow on Road Edges */}
                  <filter id="road-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                  <linearGradient id="roadGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1E293B" />
                    <stop offset="100%" stopColor="#0F172A" />
                  </linearGradient>
                </defs>

                {/* Road Base Ribbon (Thick Slate Track) */}
                <path 
                  d={roadSvgPath} 
                  fill="none" 
                  stroke="#1E293B" 
                  strokeWidth="56" 
                  strokeLinecap="round" 
                  strokeLinejoin="round"
                  filter="url(#road-shadow)"
                />

                {/* Road Rim Accent Border */}
                <path 
                  d={roadSvgPath} 
                  fill="none" 
                  stroke="#3B82F6" 
                  strokeWidth="60" 
                  strokeOpacity="0.3"
                  strokeLinecap="round" 
                  strokeLinejoin="round"
                />

                {/* Road Driving Surface */}
                <path 
                  d={roadSvgPath} 
                  fill="none" 
                  stroke="url(#roadGrad)" 
                  strokeWidth="50" 
                  strokeLinecap="round" 
                  strokeLinejoin="round"
                />

                {/* White Center Dashed Dividing Highway Line */}
                <path 
                  d={roadSvgPath} 
                  fill="none" 
                  stroke="#FFFFFF" 
                  strokeWidth="2.5" 
                  strokeDasharray="14 16" 
                  strokeOpacity="0.85"
                  strokeLinecap="round" 
                />
              </svg>

              {/* Module Transition Banners along the Serpentine Path */}
              {sections.map((sec) => (
                <div
                  key={`sec-banner-${sec.id}`}
                  style={{
                    top: `${sec.bannerY}px`,
                    transform: 'translate(-50%, -50%)'
                  }}
                  className="absolute left-1/2 z-20 flex flex-col items-center text-center w-full max-w-sm sm:max-w-md px-4 cursor-pointer select-none group"
                  onClick={() => setSelectedSectionIdx(sec.index)}
                >
                  <div className={`w-full py-2.5 px-4 rounded-2xl border shadow-lg transition-all ${
                    selectedSectionIdx === sec.index
                      ? 'bg-[#2B4788] text-white border-[#2B4788] shadow-[#2B4788]/25 scale-[1.02]'
                      : 'bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:border-[#2B4788]'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider mb-0.5 opacity-75">
                      <span>Module {sec.index + 1} of {sections.length}</span>
                      <span>{sec.nodeCount} Units • {sec.durationMin} Mins</span>
                    </div>
                    <h3 className="text-xs sm:text-sm font-extrabold tracking-tight truncate">
                      {sec.title}
                    </h3>
                  </div>
                </div>
              ))}

              {/* Interactive Journey Nodes along the Serpentine Path */}
              {nodes.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const visual = getNodeVisualConfig(node.type);

                return (
                  <div
                    key={node.id}
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}px`,
                      transform: 'translate(-50%, -50%)'
                    }}
                    className="absolute z-10 flex flex-col items-center group cursor-pointer"
                    onClick={() => {
                      setSelectedNodeId(node.id);
                      setSelectedSectionIdx(node.moduleIndex);
                    }}
                  >
                    {/* Active Inspecting Indicator for Selected Node */}
                    {isSelected && (
                      <div className="absolute -top-9 px-3 py-1 rounded-full bg-[#2B4788] text-white text-[10px] font-extrabold uppercase tracking-wider shadow-md flex items-center gap-1.5 whitespace-nowrap z-30 border border-white">
                        <span>🔍</span>
                        <span>INSPECTING</span>
                      </div>
                    )}

                    {/* Skateboarder Mascot next to Selected Node */}
                    {isSelected && (
                      <div 
                        className="absolute -right-24 -top-6 w-16 h-16 pointer-events-none select-none z-30 animate-pulse hidden sm:block rounded-2xl overflow-hidden border-2 border-white shadow-lg bg-white"
                        style={{ filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.25))' }}
                      >
                        <Image
                          src={mascotImg}
                          alt="AfterCommerce Mascot"
                          width={64}
                          height={64}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    )}

                    {/* Node Core Orb */}
                    <div className="relative flex items-center justify-center">
                      {/* Highlight Ring on Selected Node */}
                      {isSelected && (
                        <span className="absolute w-16 h-16 rounded-full border-2 border-indigo-500 dark:border-indigo-400 animate-pulse" />
                      )}

                      <div
                        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center text-base font-bold shadow-lg transition-all duration-300 active:scale-95 border-2 ${
                          visual.bgColor
                        } ${visual.textColor} ${
                          isSelected ? 'border-white scale-110 shadow-xl ' + visual.shadowColor : 'border-white/90 ' + visual.shadowColor
                        }`}
                        title={`${node.nodeNumber}. ${node.title} (${visual.label})`}
                      >
                        <span className="text-base">{visual.icon}</span>
                      </div>
                    </div>

                    {/* Node Title Label under Orb */}
                    <div className={`mt-2 px-3 py-1 rounded-xl text-center max-w-[150px] transition-all shadow-xs border ${
                      isSelected
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent font-bold scale-105'
                        : 'bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 font-semibold'
                    }`}>
                      <p className="text-[11px] truncate leading-tight">
                        {node.nodeNumber}. {node.title}
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Final Summit / Certification Goal Trophy at the base */}
              <div 
                style={{ top: `${(nodes[nodes.length - 1]?.y || 1200) + 110}px` }}
                className="absolute z-20 flex flex-col items-center text-center pb-12 cursor-pointer group"
                onClick={() => {
                  const lastNode = nodes[nodes.length - 1];
                  if (lastNode) setSelectedNodeId(lastNode.id);
                }}
              >
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-400 border-4 border-white shadow-xl flex items-center justify-center text-3xl group-hover:scale-110 transition-transform">
                  🏆
                </div>
                <h3 className="text-sm font-extrabold mt-2 text-slate-900 dark:text-white">
                  Industry Certification Exam
                </h3>
                <p className="text-[11px] opacity-70 font-mono">
                  Final Comprehensive Assessment • Official Verified Credential
                </p>
              </div>

            </div>
          )}
        </main>

        {/* ── RIGHT COLUMN: NODE DETAILS INSPECTOR ── */}
        {selectedNode && (() => {
          const visual = getNodeVisualConfig(selectedNode.type);
          return (
            <aside className="w-72 lg:w-80 shrink-0 border-l border-slate-200 dark:border-white/10 bg-white/85 dark:bg-slate-900/80 backdrop-blur-md overflow-y-auto p-4 sm:p-5 flex flex-col gap-4 z-20 shadow-lg">
              
              {/* Header / Type Tag */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Unit {selectedNode.nodeNumber} of {totalNodes}
                  </span>
                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full uppercase border ${visual.badgeClass}`}>
                    {visual.label}
                  </span>
                </div>

                <h2 className="text-base font-bold leading-snug text-slate-900 dark:text-white">
                  {selectedNode.nodeNumber}. {selectedNode.title}
                </h2>

                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                  <span>⏱️ {selectedNode.durationMinutes} Mins</span>
                  <span>•</span>
                  <span className="text-amber-600 dark:text-amber-400 font-bold">⚡ +{selectedNode.xpReward} XP</span>
                </div>
              </div>

              {/* Description / Overview */}
              <div className="space-y-1.5 flex-1 overflow-y-auto">
                <h3 className="text-[11px] font-bold uppercase tracking-wider font-mono opacity-60 text-slate-800 dark:text-slate-200">
                  Overview
                </h3>
                {selectedNode.description ? (
                  <p className="text-xs opacity-85 leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line pr-1">
                    {htmlToPlainText(selectedNode.description)}
                  </p>
                ) : (
                  <p className="text-xs opacity-60 italic text-slate-500">
                    No description provided for this unit.
                  </p>
                )}
              </div>

              {/* Action Button */}
              <div className="mt-auto pt-3 border-t border-slate-200 dark:border-slate-800">
                <Button
                  variant="primary"
                  size="md"
                  className="w-full shadow-md shadow-[#FF6B35]/20 font-bold text-xs"
                  onClick={() => setActiveLessonModal(selectedNode)}
                  leftIcon={<span>▶</span>}
                >
                  Preview Lesson Content ➔
                </Button>
              </div>

            </aside>
          );
        })()}

      </div>

      {/* ── LESSON CONTENT PREVIEW MODAL ── */}
      {activeLessonModal && (
        <Modal
          isOpen={Boolean(activeLessonModal)}
          onClose={() => setActiveLessonModal(null)}
          title={`${activeLessonModal.nodeNumber}. ${activeLessonModal.title}`}
          description={`Interactive Learning Unit Preview • ${activeLessonModal.type} • Module: ${activeLessonModal.moduleTitle}`}
          type="info"
          maxWidth="lg"
          zIndex="z-[100000]"
          primaryAction={{
            label: "Close Preview",
            onClick: () => setActiveLessonModal(null),
            variant: "primary"
          }}
        >
          <div className="space-y-4 py-2">
            {/* If Video Unit */}
            {(activeLessonModal.type === LearningUnitType.VIDEO || String(activeLessonModal.type).toUpperCase() === 'VIDEO') && (
              <div className="space-y-3">
                <div className="aspect-video bg-black rounded-xl overflow-hidden flex items-center justify-center relative shadow-md">
                  {activeLessonModal.content_data?.direct_video_url ? (
                    <video
                      src={getFullVideoUrl(activeLessonModal.content_data.direct_video_url)}
                      controls
                      className="w-full h-full object-contain"
                    />
                  ) : activeLessonModal.content_data?.vdo_cipher_id ? (
                    <div className="flex flex-col items-center gap-2 text-white/90 p-4 text-center">
                      <span className="text-4xl">🎬</span>
                      <span className="text-sm font-bold">VdoCipher DRM Protected Video</span>
                      <span className="text-xs font-mono px-3 py-1 rounded-full bg-white/10 border border-white/20">
                        Cipher Video ID: {activeLessonModal.content_data.vdo_cipher_id}
                      </span>
                      <p className="text-[11px] opacity-70 max-w-sm mt-1">
                        Encrypted DRM video configured for student streaming with dynamic watermark protection.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-white/80 p-4 text-center">
                      <span className="text-3xl">📹</span>
                      <span className="text-xs font-mono">Video Lecture Preview</span>
                      <p className="text-[11px] opacity-60">Ready to play upon live enrollment.</p>
                    </div>
                  )}
                </div>
                {activeLessonModal.description && (
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {htmlToPlainText(activeLessonModal.description)}
                  </p>
                )}
              </div>
            )}

            {/* If Notes Unit */}
            {(activeLessonModal.type === LearningUnitType.NOTES || String(activeLessonModal.type).toUpperCase() === 'NOTES') && (
              <div className="p-4 rounded-xl border bg-slate-50 dark:bg-white/5 space-y-3 max-h-96 overflow-y-auto">
                <span className="text-[10px] font-mono font-bold uppercase text-indigo-500">Curated Lecture Notes</span>
                {activeLessonModal.content_data?.rich_text_content ? (
                  <div 
                    className="prose dark:prose-invert text-xs leading-relaxed max-w-none [&>p]:mb-2"
                    dangerouslySetInnerHTML={{ __html: activeLessonModal.content_data.rich_text_content }}
                  />
                ) : activeLessonModal.description ? (
                  <p className="text-xs opacity-85 leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                    {htmlToPlainText(activeLessonModal.description)}
                  </p>
                ) : (
                  <p className="text-xs opacity-60 italic text-slate-500">
                    No rich text content uploaded for this lecture.
                  </p>
                )}
              </div>
            )}

            {/* If Assignment Unit */}
            {(activeLessonModal.type === LearningUnitType.ASSIGNMENT || String(activeLessonModal.type).toUpperCase() === 'ASSIGNMENT') && (
              <div className="p-4 rounded-xl border bg-amber-500/10 border-amber-500/20 space-y-3">
                <span className="text-[10px] font-mono font-bold uppercase text-amber-700 dark:text-amber-300">Assignment Brief & Starter Pack</span>
                <p className="text-xs leading-relaxed whitespace-pre-line text-slate-800 dark:text-slate-200">
                  {htmlToPlainText(activeLessonModal.content_data?.instructions || activeLessonModal.description || 'Complete the assigned practical task.')}
                </p>
                {activeLessonModal.content_data?.file_attachment_url && (
                  <a
                    href={getFullVideoUrl(activeLessonModal.content_data.file_attachment_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-xs font-bold text-indigo-600 dark:text-indigo-400 border shadow-xs hover:underline"
                  >
                    <span>📎</span>
                    <span>Download Resource: {activeLessonModal.content_data.original_file_name || 'starter_files.zip'}</span>
                  </a>
                )}
              </div>
            )}

            {/* If Assessment Unit */}
            {(activeLessonModal.type === LearningUnitType.ASSESSMENT || String(activeLessonModal.type).toUpperCase() === 'ASSESSMENT') && (
              <div className="p-4 rounded-xl border bg-indigo-500/10 border-indigo-500/20 space-y-3">
                <span className="text-[10px] font-mono font-bold uppercase text-indigo-700 dark:text-indigo-300">Industry Credential Exam Engine</span>
                <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                  Timed comprehensive assessment quiz connected to the examination bank. Passing threshold: <strong className="font-bold text-indigo-600 dark:text-indigo-400">{activeLessonModal.content_data?.passing_score || 70}%</strong>.
                </p>
                {activeLessonModal.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-line">
                    {htmlToPlainText(activeLessonModal.description)}
                  </p>
                )}
              </div>
            )}

            <div className="pt-2 flex items-center justify-between text-xs opacity-60 font-mono border-t border-slate-200 dark:border-slate-800">
              <span>Section: {activeLessonModal.moduleTitle}</span>
              <span>XP Reward: +{activeLessonModal.xpReward} Points</span>
            </div>
          </div>
        </Modal>
      )}

    </div>
  );

  return createPortal(previewContent, document.body);
};
