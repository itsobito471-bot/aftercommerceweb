'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/landing/Navbar';
import { 
  IsometricCube, 
  IsometricPolyhedron, 
  DimensionalProgressShape 
} from '@/components/common/IsometricGraphics';
import { 
  getCategoriesWithCourses, 
  getPublicCourses, 
  getFeaturedPublicCourse, 
  getStudentProgress 
} from '@/services/userApi';

function stripHtmlToText(rawHtml?: string): string {
  if (!rawHtml) return '';
  return rawHtml
    .replace(/<span\s+class="ql-ui"[^>]*><\/span>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface CategoryItem {
  _id: string;
  name: string;
  slug?: string;
  courseCount?: number;
  is_active?: boolean;
}

interface CourseItem {
  _id: string;
  id?: string;
  title: string;
  slug?: string;
  description?: string;
  category_id?: {
    _id: string;
    name: string;
    slug?: string;
  } | string;
  pricing?: {
    inr?: number;
    usd?: number;
  };
  price?: number;
  validity_days?: number;
  is_featured?: boolean;
  featured_image_url?: string;
  tutor_name?: string;
  tutor_role?: string;
  modulesCount?: number;
  unitsCount?: number;
  rating?: number;
  enrolledCount?: number;
  duration_minutes?: number;
  status?: string;
  has_setup?: boolean;
  is_enrolled?: boolean;
  is_completed?: boolean;
  enrollment_status?: string;
}

interface UserEnrollmentProgress {
  enrollment_id: string;
  course: CourseItem;
  progress: number;
  completedNodes: number;
  totalNodes: number;
  nodesLeft: number;
  xp: number;
  status: string;
  is_completed?: boolean;
  last_accessed_unit_id?: string;
  completed_unit_ids?: string[];
}

export default function CoursesCatalogPage() {
  const router = useRouter();

  // Data states
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [featuredCourse, setFeaturedCourse] = useState<CourseItem | null>(null);
  const [activeProgress, setActiveProgress] = useState<UserEnrollmentProgress | null>(null);
  const [allEnrollments, setAllEnrollments] = useState<UserEnrollmentProgress[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter & Search states
  const [activeTerritoryTab, setActiveTerritoryTab] = useState<'claimed' | 'uncharted'>('uncharted');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'mastery' | 'popular' | 'newest'>('mastery');
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);

  // Fetch initial telemetry and catalog data
  useEffect(() => {
    let isMounted = true;

    async function loadCatalogData() {
      try {
        setIsLoading(true);
        const [categoriesRes, coursesRes, featuredRes, progressRes] = await Promise.all([
          getCategoriesWithCourses(true).catch(() => null),
          getPublicCourses().catch(() => null),
          getFeaturedPublicCourse().catch(() => null),
          getStudentProgress().catch(() => null)
        ]);

        if (!isMounted) return;

        // Categories
        if (categoriesRes && categoriesRes.data && categoriesRes.data.length > 0) {
          setCategories(categoriesRes.data);
        }

        // Courses
        if (coursesRes && coursesRes.data && coursesRes.data.length > 0) {
          setCourses(coursesRes.data);
        }

        // Featured Spotlight Course
        if (featuredRes && featuredRes.success && featuredRes.data) {
          setFeaturedCourse(featuredRes.data);
        }

        // Real Student Enrollments
        let hasActiveOrCompleted = false;
        if (progressRes && progressRes.success) {
          if (progressRes.data) {
            setActiveProgress(progressRes.data);
            hasActiveOrCompleted = true;
          } else {
            setActiveProgress(null);
          }
          if (Array.isArray(progressRes.enrollments) && progressRes.enrollments.length > 0) {
            setAllEnrollments(progressRes.enrollments);
            hasActiveOrCompleted = true;
          } else {
            setAllEnrollments([]);
          }
        } else {
          setActiveProgress(null);
          setAllEnrollments([]);
        }

        if (coursesRes && Array.isArray(coursesRes.data) && coursesRes.data.some((c: any) => c.is_enrolled)) {
          hasActiveOrCompleted = true;
        }

        if (hasActiveOrCompleted) {
          setActiveTerritoryTab('claimed');
        } else {
          setActiveTerritoryTab('uncharted');
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || 'Telemetry connection error.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadCatalogData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Compute stats for Atlas Hero
  const totalCoursesCount = courses.length;
  const claimedCount = useMemo(() => {
    const ids = new Set<string>();
    allEnrollments.forEach(e => {
      if (['ACTIVE', 'COMPLETED', 'active', 'completed'].includes(e.status)) {
        const cid = String((e.course as any)?._id || (e.course as any)?.id || (e as any).course_id || (e as any).course || '');
        if (cid) ids.add(cid);
      }
    });
    courses.forEach(c => {
      if (c.is_enrolled) {
        ids.add(String(c._id));
      }
    });
    return ids.size;
  }, [allEnrollments, courses]);
  const unchartedCount = Math.max(0, totalCoursesCount - claimedCount);

  // Overall platform / user progress calculations
  const totalVerifiedNodes = useMemo(() => {
    return allEnrollments.reduce((acc, curr) => acc + (curr.completedNodes || 0), 0);
  }, [allEnrollments]);

  const totalPossibleNodes = useMemo(() => {
    const sum = allEnrollments.reduce((acc, curr) => acc + (curr.totalNodes || 0), 0);
    return sum > 0 ? sum : courses.reduce((acc, c) => acc + (c.unitsCount || 10), 0);
  }, [allEnrollments, courses]);

  const masteryIndex = useMemo(() => {
    if (allEnrollments.length === 0) return '0.0';
    const totalProgress = allEnrollments.reduce((acc, curr) => acc + (curr.progress || 0), 0);
    return (totalProgress / allEnrollments.length).toFixed(1);
  }, [allEnrollments]);

  // Sector breakdown stats for territory pills
  const sectorBreakdowns = useMemo(() => {
    const dotColors = ['#FF6B35', '#2563EB', '#3B82F6', '#10B981', '#94A3B8'];

    return categories.map((cat, idx) => {
      const catCourses = courses.filter(c => {
        const catId = typeof c.category_id === 'object' ? c.category_id?._id : c.category_id;
        return catId === cat._id;
      });

      const catEnrollments = allEnrollments.filter(enr => {
        const catId = typeof enr.course?.category_id === 'object' ? enr.course.category_id?._id : enr.course?.category_id;
        return catId === cat._id;
      });

      let percent = 0;
      if (catEnrollments.length > 0) {
        const avg = catEnrollments.reduce((acc, curr) => acc + (curr.progress || 0), 0) / catEnrollments.length;
        percent = Math.round(avg);
      }

      return {
        id: cat._id,
        name: cat.name,
        count: catCourses.length,
        percent,
        dotColor: dotColors[idx % dotColors.length]
      };
    });
  }, [categories, courses, allEnrollments]);

  // Filtered courses based on active tab, category, search, and sorting
  const filteredCourses = useMemo(() => {
    let result = [...courses];
    const enrolledIds = new Set<string>();
    allEnrollments.forEach(e => {
      if (['ACTIVE', 'COMPLETED', 'active', 'completed'].includes(e.status)) {
        const cid = String((e.course as any)?._id || (e.course as any)?.id || (e as any).course_id || (e as any).course || '');
        if (cid) enrolledIds.add(cid);
      }
    });
    courses.forEach(c => {
      if (c.is_enrolled) {
        enrolledIds.add(String(c._id));
        if (c.id) enrolledIds.add(String(c.id));
      }
    });

    // Filter by Claimed vs Uncharted
    if (activeTerritoryTab === 'claimed') {
      result = result.filter(c => enrolledIds.has(String(c._id)) || enrolledIds.has(String(c.id || '')) || Boolean(c.is_enrolled));
    } else if (activeTerritoryTab === 'uncharted') {
      result = result.filter(c => !enrolledIds.has(String(c._id)) && !enrolledIds.has(String(c.id || '')) && !c.is_enrolled);
    }

    // Filter by category
    if (selectedCategoryId !== 'all') {
      result = result.filter(c => {
        const catId = typeof c.category_id === 'object' ? c.category_id?._id : c.category_id;
        const catName = typeof c.category_id === 'object' ? c.category_id?.name?.toLowerCase() : '';
        const selectedCat = categories.find(cat => cat._id === selectedCategoryId);
        const selectedName = selectedCat?.name?.toLowerCase();
        return catId === selectedCategoryId || (selectedName && catName.includes(selectedName));
      });
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(c => {
        const titleMatch = c.title?.toLowerCase().includes(q);
        const descMatch = c.description?.toLowerCase().includes(q);
        const catName = typeof c.category_id === 'object' ? c.category_id?.name?.toLowerCase() : '';
        const catMatch = catName?.includes(q);
        const tutorMatch = c.tutor_name?.toLowerCase().includes(q);
        return titleMatch || descMatch || catMatch || tutorMatch;
      });
    }

    // Sorting
    if (sortBy === 'mastery') {
      result.sort((a, b) => {
        const progA = allEnrollments.find(e => (e.course?._id || e.course?.id) === a._id)?.progress || 0;
        const progB = allEnrollments.find(e => (e.course?._id || e.course?.id) === b._id)?.progress || 0;
        return progB - progA;
      });
    } else if (sortBy === 'popular') {
      result.sort((a, b) => (b.enrolledCount || 0) - (a.enrolledCount || 0));
    } else if (sortBy === 'newest') {
      result.sort((a, b) => b._id.localeCompare(a._id));
    }

    return result;
  }, [courses, activeTerritoryTab, selectedCategoryId, searchQuery, sortBy, allEnrollments, categories]);

  // Bookmark toggle
  const toggleBookmark = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setBookmarkedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Navigation handlers
  const handleCourseAction = (courseId: string, isEnrolled: boolean) => {
    if (isEnrolled) {
      router.push(`/learn/${courseId}`);
    } else {
      router.push(`/courses/${courseId}/preview`);
    }
  };

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-slate-800 font-['Poppins',sans-serif] selection:bg-blue-600 selection:text-white relative pb-24">
      {/* ── SIGNATURE DOTTED MATRIX BACKGROUND (MATCHING LANDING PAGE) ── */}
      <div 
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(30, 41, 59, 0.22) 1.2px, transparent 1.2px)',
          backgroundSize: '28px 28px',
          backgroundColor: '#F8F9FC'
        }}
      />

      {/* Floating Global Navbar */}
      <Navbar />

      {/* Main Content Area */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 lg:pt-32 pb-16 sm:pb-24">
        
        {/* Navigation Breadcrumb & Back Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 animate-header">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-500 min-w-0">
            <Link href="/" className="hover:text-[#2B4788] transition-colors shrink-0">
              Home
            </Link>
            <span>/</span>
            <span className="text-slate-900 font-semibold truncate">
              Courses
            </span>
          </div>

          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:text-[#2B4788] hover:border-blue-300 shadow-xs transition-all cursor-pointer hover:shadow-sm active:scale-95"
            title="Go back to previous page"
          >
            <span>←</span>
            <span>Back</span>
          </button>
        </div>
        
        {/* ════════════════════════════════════════════════════════════════
            ATLAS OF COMMERCE HERO BANNER (Matches Image 1)
           ════════════════════════════════════════════════════════════════ */}
        <section className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 lg:p-10 relative overflow-hidden animate-card-enter">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            {/* Left Column: Title, Subtitle, Metric Tiles */}
            <div className="lg:col-span-7 space-y-6">
              {/* Badge Row */}
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#1E3A8A] font-mono text-[11px] font-bold tracking-wider uppercase">
                  <span>TERRITORY EXPEDITION // 2026 EDITION</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 font-mono text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                  <span>GRID LIVE: 18.92N • 72.83E</span>
                </span>
              </div>

              {/* Main Heading */}
              <div>
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-[#111827] tracking-tight leading-tight">
                  The Atlas of <span className="text-[#1E3A8A]">Commerce</span>
                </h1>
                <p className="mt-2 text-xs sm:text-sm text-slate-500 max-w-xl leading-relaxed">
                  Navigate high-impact vocational sectors. Claim uncharted balance sheets, master corporate tax nodes, and mint sovereign industry credentials.
                </p>
              </div>

              {/* 3 Metrics Cards */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-1">
                {/* Active Tracks */}
                <div className="bg-slate-50/90 rounded-2xl p-3.5 sm:p-4 border border-slate-200/70 hover:border-blue-200 transition-colors">
                  <span className="block text-[10px] sm:text-[11px] font-bold font-mono text-slate-500 tracking-wider uppercase">
                    ACTIVE TRACKS
                  </span>
                  <div className="mt-1 flex items-baseline gap-0.5">
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#111827]">
                      {claimedCount.toString().padStart(2, '0')}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-slate-400">
                      /{totalCoursesCount.toString().padStart(2, '0')}
                    </span>
                  </div>
                </div>

                {/* Verified Nodes */}
                <div className="bg-slate-50/90 rounded-2xl p-3.5 sm:p-4 border border-slate-200/70 hover:border-blue-200 transition-colors">
                  <span className="block text-[10px] sm:text-[11px] font-bold font-mono text-slate-500 tracking-wider uppercase">
                    VERIFIED NODES
                  </span>
                  <div className="mt-1 flex items-baseline gap-0.5">
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#111827]">
                      {totalVerifiedNodes}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-slate-400">
                      /{totalPossibleNodes}
                    </span>
                  </div>
                </div>

                {/* Mastery Index */}
                <div className="bg-slate-50/90 rounded-2xl p-3.5 sm:p-4 border border-slate-200/70 hover:border-blue-200 transition-colors">
                  <span className="block text-[10px] sm:text-[11px] font-bold font-mono text-slate-500 tracking-wider uppercase">
                    MASTERY INDEX
                  </span>
                  <div className="mt-1 flex items-baseline gap-0.5">
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#111827]">
                      {masteryIndex}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-slate-400">%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Active Reconnaissance Box (Matches Image 1) */}
            <div className="lg:col-span-5">
              <div 
                className="rounded-3xl p-6 sm:p-7 text-white shadow-xl relative overflow-hidden flex flex-col justify-between"
                style={{
                  background: 'linear-gradient(145deg, #0F1938 0%, #17285C 100%)',
                  border: '1px solid rgba(255, 255, 255, 0.12)'
                }}
              >
                {/* Subtle Grid Backdrop */}
                <div 
                  className="absolute inset-0 pointer-events-none opacity-10"
                  style={{
                    backgroundImage: 'radial-gradient(#FFFFFF 1px, transparent 1px)',
                    backgroundSize: '16px 16px'
                  }}
                />

                {/* Top Bar of Card */}
                <div className="relative z-10 flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-ping" />
                    <span className="text-[11px] font-mono tracking-wider uppercase text-slate-300 font-bold">
                      {activeProgress ? 'ACTIVE RECONNAISSANCE' : 'NEW EXPEDITION PORTAL'}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-white/10 text-white/90 border border-white/10 font-medium">
                    {activeProgress ? 'Sector Active' : 'Admissions Open'}
                  </span>
                </div>

                {/* Card Title & Mentor */}
                <div className="relative z-10 my-2">
                  <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-snug line-clamp-2">
                    {activeProgress 
                      ? activeProgress.course.title 
                      : (featuredCourse ? featuredCourse.title : 'Explore Accredited Career Tracks')}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300 font-medium">
                    {activeProgress 
                      ? (activeProgress.course.tutor_name || 'Senior Executive Mentor')
                      : 'Enroll in any track below to claim your first territory.'}
                  </p>
                </div>

                {/* Status & XP Telemetry */}
                <div className="relative z-10 mt-4 p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-orange-500/20 border border-orange-500/40 flex items-center justify-center">
                      <DimensionalProgressShape 
                        totalUnits={activeProgress?.totalNodes || 10} 
                        completedUnits={activeProgress?.completedNodes || 0}
                        isEnrolled={Boolean(activeProgress)}
                        size={32}
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] font-mono text-slate-400 font-semibold uppercase">
                        SUMMIT STATUS
                      </span>
                      <span className="text-xs font-bold text-white">
                        {activeProgress 
                          ? (activeProgress.is_completed || activeProgress.progress >= 100 || activeProgress.status === 'COMPLETED'
                              ? '🏆 100% Mastered • Expedition Summit Reached'
                              : `${activeProgress.progress}% Claimed • ${activeProgress.nodesLeft} Nodes Left`)
                          : `${courses.length} Accredited Sectors Ready`}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="block text-[10px] font-mono text-slate-400 font-semibold uppercase">
                      EXP TELEMETRY
                    </span>
                    <span className="text-xs font-bold text-orange-400 font-mono">
                      {activeProgress ? `+${activeProgress.xp} XP` : 'EARN XP'}
                    </span>
                  </div>
                </div>

                {/* Action Button */}
                <div className="relative z-10 mt-5">
                  {activeProgress ? (
                    <button
                      type="button"
                      onClick={() => router.push(`/learn/${activeProgress.course._id}`)}
                      className={`w-full py-3 px-5 rounded-xl font-bold text-xs sm:text-sm tracking-wide shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] ${
                        activeProgress.is_completed || activeProgress.progress >= 100 || activeProgress.status === 'COMPLETED'
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-emerald-500/20'
                          : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white hover:shadow-orange-500/20'
                      }`}
                    >
                      <span>
                        {activeProgress.is_completed || activeProgress.progress >= 100 || activeProgress.status === 'COMPLETED'
                          ? 'Review Mastered Expedition'
                          : 'Resume Expedition'}
                      </span>
                      <span>→</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const target = document.getElementById('trajectory-grid');
                        target?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs sm:text-sm tracking-wide shadow-lg hover:shadow-orange-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                    >
                      <span>Explore Sectors Below</span>
                      <span>↓</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════
            TERRITORY SELECTOR & SECTOR SUMMARY BAR (Matches Image 1)
           ════════════════════════════════════════════════════════════════ */}
        <section className="mt-8 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 animate-card-enter" style={{ animationDelay: '0.2s' }}>
          {/* Switcher Pill Button */}
          <div className="inline-flex p-1 rounded-full bg-white border border-slate-200/90 shadow-sm self-start">
            <button
              type="button"
              onClick={() => setActiveTerritoryTab('claimed')}
              className={`px-4 sm:px-5 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTerritoryTab === 'claimed'
                  ? 'bg-[#1E3A8A] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Claimed Territories ({claimedCount} Active)
            </button>
            <button
              type="button"
              onClick={() => setActiveTerritoryTab('uncharted')}
              className={`px-4 sm:px-5 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeTerritoryTab === 'uncharted'
                  ? 'bg-[#1E3A8A] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Uncharted Sectors ({unchartedCount} Explore)
            </button>
          </div>

          {/* Mini Sector Progress Indicator Dots */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-mono text-slate-500 font-semibold self-end md:self-center">
            {sectorBreakdowns.map((sector) => (
              <div key={sector.id} className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sector.dotColor }} />
                <span>{sector.name} {sector.percent}%</span>
              </div>
            ))}
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════
            SEARCH, FILTER & CATEGORY CHIPS
           ════════════════════════════════════════════════════════════════ */}
        <section className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 animate-card-enter" style={{ animationDelay: '0.25s' }}>
          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                selectedCategoryId === 'all'
                  ? 'bg-[#1E3A8A] text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              All Sectors ({courses.length})
            </button>

            {categories.map((cat) => {
              const catCourses = courses.filter(c => {
                const catId = typeof c.category_id === 'object' ? c.category_id?._id : c.category_id;
                return catId === cat._id;
              });

              return (
                <button
                  key={cat._id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat._id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    selectedCategoryId === cat._id
                      ? 'bg-[#1E3A8A] text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {cat.name} ({catCourses.length})
                </button>
              );
            })}
          </div>

          {/* Search & Sort Controls */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search node, mentor..."
                className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
              <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3.5 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
            >
              <option value="mastery">Highest Mastery</option>
              <option value="popular">Most Popular</option>
              <option value="newest">Newest Sector</option>
            </select>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════
            CURRICULUM RADAR TITLE (Matches Image 1)
           ════════════════════════════════════════════════════════════════ */}
        <div id="trajectory-grid" className="text-center my-10 scroll-mt-20 animate-card-enter" style={{ animationDelay: '0.3s' }}>
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-50/90 border border-blue-200/60 text-[#1E3A8A] font-mono text-[10px] sm:text-[11px] font-bold tracking-wider uppercase mb-3 shadow-xs">
            CURRICULUM RADAR • {activeTerritoryTab === 'claimed' ? 'ACTIVE EXPEDITIONS' : 'EXPLORE SECTORS'}
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#111827] tracking-tight">
            Choose your learning trajectory
          </h2>
        </div>

        {/* ════════════════════════════════════════════════════════════════
            BENTO 2X2 DYNAMIC EXPEDITIONS GRID (Matches Image 1, 2 & 3)
           ════════════════════════════════════════════════════════════════ */}
        <section>
          {filteredCourses.length === 0 ? (
            /* Empty State */
            <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center shadow-sm max-w-xl mx-auto">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center text-3xl">
                🧭
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                {activeTerritoryTab === 'claimed' ? 'No Claimed Territories Yet' : 'No active sectors match your telemetry'}
              </h3>
              <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                {activeTerritoryTab === 'claimed'
                  ? "You have not enrolled in any courses yet. Switch to Uncharted Sectors to discover available career tracks and start earning credentials."
                  : "No courses found in this category or search filter. Try resetting your search or choosing another sector."}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (activeTerritoryTab === 'claimed') {
                    setActiveTerritoryTab('uncharted');
                  } else {
                    setSelectedCategoryId('all');
                    setSearchQuery('');
                  }
                }}
                className="mt-5 px-6 py-2.5 bg-[#1E3A8A] text-white rounded-xl text-xs font-bold hover:bg-[#2B4788] transition-colors cursor-pointer"
              >
                {activeTerritoryTab === 'claimed' ? 'Explore Uncharted Sectors →' : 'Reset Filters'}
              </button>
            </div>
          ) : (
            /* 12-Column Asymmetric Bento Grid */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {filteredCourses.map((course, index) => {
                const pattern = index % 4;

                // REAL Enrollment status check
                const userEnrollment = allEnrollments.find(e => {
                  const eId = String((e.course as any)?._id || (e.course as any)?.id || (e as any).course_id || (e as any).course || '');
                  const cId = String(course._id || course.id || '');
                  return (eId === cId || (course.slug && (e.course as any)?.slug === course.slug)) &&
                    ['ACTIVE', 'COMPLETED', 'active', 'completed'].includes(e.status);
                });
                const isEnrolled = Boolean(userEnrollment || course.is_enrolled);
                const totalNodes = Math.max(1, course.unitsCount || course.modulesCount || 1);
                const isCompletedCourse = Boolean(
                  course.is_completed || 
                  userEnrollment?.status === 'COMPLETED' || 
                  userEnrollment?.is_completed || 
                  (userEnrollment && userEnrollment.progress >= 100)
                );
                const rawCompleted = userEnrollment?.completedNodes !== undefined 
                  ? userEnrollment.completedNodes 
                  : (userEnrollment?.completed_unit_ids ? new Set(userEnrollment.completed_unit_ids).size : (isCompletedCourse ? totalNodes : 0));
                const completedNodes = isEnrolled 
                  ? (isCompletedCourse ? totalNodes : Math.min(totalNodes, Math.max(0, rawCompleted))) 
                  : 0;
                const percent = isEnrolled 
                  ? (isCompletedCourse 
                      ? 100 
                      : Math.min(100, Math.max(0, userEnrollment?.progress !== undefined 
                          ? Math.min(100, userEnrollment.progress) 
                          : (totalNodes > 0 ? Math.round((completedNodes / totalNodes) * 100) : 0)))) 
                  : 0;
                const isMastered = isEnrolled && (isCompletedCourse || percent >= 100 || completedNodes >= totalNodes);
                const isBookmarked = bookmarkedIds.includes(course._id);

                const catName = typeof course.category_id === 'object' && course.category_id?.name 
                  ? course.category_id.name.toUpperCase() 
                  : 'COMMERCE TRACK';

                const cleanDescription = stripHtmlToText(course.description) || 
                  'Master corporate GST mechanisms, input tax credit reconciliation, cross-border filing defenses, and TDS claim pipelines.';

                // CARD 1 & CARD 4: HORIZONTAL CARDS (col-span-8)
                const isHorizontal = pattern === 0 || pattern === 3;

                if (isHorizontal) {
                  return (
                    <div 
                      key={course._id || index}
                      style={{ animationDelay: `${Math.min(index * 90, 450)}ms` }}
                      className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 p-5 sm:p-6 flex flex-col md:flex-row gap-6 relative group animate-card-enter"
                    >
                      {/* Left Dark Isometric Box with Dynamic Dimensional Shape */}
                      <div className="md:w-5/12 bg-[#101C3D] rounded-2xl p-5 flex flex-col justify-between items-center relative overflow-hidden min-h-[250px]">
                        {/* Top Info */}
                        <div className="w-full flex items-center justify-between text-slate-300 z-10">
                          <span className="text-[10px] font-mono tracking-wider">
                            COORD: 10°N 72°E • SECTOR {index + 1}
                          </span>
                          <button 
                            type="button" 
                            onClick={(e) => toggleBookmark(course._id, e)}
                            className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill={isBookmarked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                            </svg>
                          </button>
                        </div>

                        {/* Center Graphic: Multi-Dimensional Geometric Shape (Matches Image 3) */}
                        <div className="my-auto z-10 transition-transform duration-300 group-hover:scale-105">
                          <DimensionalProgressShape
                            totalUnits={totalNodes}
                            completedUnits={completedNodes}
                            isEnrolled={isEnrolled}
                            size={115}
                          />
                        </div>

                        {/* Bottom Tags */}
                        <div className="w-full flex items-center justify-between text-[11px] font-mono z-10">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isEnrolled 
                              ? (isMastered ? 'bg-emerald-500/20 text-emerald-300' : 'bg-orange-500/20 text-orange-300')
                              : 'bg-white/10 text-slate-300'
                          }`}>
                            {isEnrolled ? (isMastered ? '✓ MASTERED' : '- SCOUT ACTIVE') : '- UNCHARTED'}
                          </span>
                          <span className="text-slate-300 font-bold font-mono">
                            {isEnrolled ? `${completedNodes}/${totalNodes} NODES` : `${totalNodes} UNITS`}
                          </span>
                        </div>
                      </div>

                      {/* Right Details */}
                      <div className="md:w-7/12 flex flex-col justify-between">
                        <div>
                          {/* Category Badge & Rating */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[10px] sm:text-[11px] font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                              VOCATIONAL LEVEL {index + 1} // {catName}
                            </span>
                            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                              ★ {course.rating || 4.9} ({course.enrolledCount || '1.4k'} Enrolled)
                            </span>
                          </div>

                          {/* Course Title */}
                          <h3 
                            onClick={() => handleCourseAction(course._id, isEnrolled)}
                            className="text-xl font-extrabold text-[#111827] leading-tight tracking-tight mt-1 group-hover:text-blue-700 transition-colors cursor-pointer"
                          >
                            {course.title}
                          </h3>

                          {/* Clean Description (No raw HTML) */}
                          <p className="mt-2 text-xs text-slate-600 leading-relaxed line-clamp-3">
                            {cleanDescription}
                          </p>

                          {/* Tutor Badge */}
                          <div className="mt-3.5 flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#1E3A8A] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                              {course.tutor_name ? course.tutor_name.slice(0, 2).toUpperCase() : 'AM'}
                            </div>
                            <div>
                              <div className="text-xs font-bold text-slate-900 flex items-center gap-1">
                                Tutor: {course.tutor_name || 'Ahmed Muneer, CPA'}
                                <span className="text-blue-600 font-bold">✓</span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {course.tutor_role || 'lead fiscal architect • ernst & young alum'}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Progress Bar & CTA */}
                        <div className="mt-4 pt-3 border-t border-slate-100">
                          {isEnrolled ? (
                            <>
                              <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                                <span className={isMastered ? "text-emerald-700 font-extrabold flex items-center gap-1.5" : "text-slate-700"}>
                                  {isMastered ? '🏆 Course Mastered & Verified' : `Territory Claimed: ${completedNodes}/${totalNodes} Units`}
                                </span>
                                <span className={isMastered ? "text-emerald-600 font-extrabold" : "text-slate-900 font-bold"}>
                                  {percent}% <span className="text-slate-400 font-normal">{isMastered ? 'Mastered' : 'Verified'}</span>
                                </span>
                              </div>

                              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden mb-3.5">
                                <div 
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    isMastered 
                                      ? 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_8px_rgba(16,185,129,0.4)]' 
                                      : 'bg-gradient-to-r from-orange-500 to-amber-500'
                                  }`}
                                  style={{ width: `${percent}%` }}
                                />
                              </div>

                              <div className="flex items-center justify-between gap-3">
                                <span className="text-xs text-slate-500 font-medium">
                                  {isMastered ? '✓ Lifetime Access & Cert' : `⏱ ${course.duration_minutes || 140} Mins`}
                                </span>

                                <div className="flex items-center gap-2">
                                  {isMastered && (
                                    <button
                                      type="button"
                                      onClick={() => router.push('/dashboard?tab=profile')}
                                      className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 font-bold text-xs border border-amber-500/30 transition-all flex items-center gap-1 cursor-pointer"
                                    >
                                      <span>Certificate 📜</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => router.push(`/learn/${course._id}`)}
                                    className={`px-5 py-2.5 rounded-xl text-white text-xs font-bold tracking-wide shadow-sm hover:shadow transition-all flex items-center gap-1.5 cursor-pointer ${
                                      isMastered
                                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-500/20'
                                        : 'bg-[#FF6B35] hover:bg-[#E05A28]'
                                    }`}
                                  >
                                    <span>{isMastered ? 'Review Expedition' : 'Continue Expedition'}</span>
                                    <span>→</span>
                                  </button>
                                </div>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                                <span className="text-slate-500 font-medium">
                                  Syllabus: {totalNodes} Learning Units • Certificate Included
                                </span>
                                <span className="text-slate-900 font-bold font-mono">
                                  {course.status === 'coming_soon' 
                                    ? 'Launching Soon' 
                                    : (course.price ? `₹${course.price.toLocaleString()}` : '₹200')}
                                </span>
                              </div>

                              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden mb-3.5">
                                <div className="h-full bg-slate-200 rounded-full" style={{ width: '0%' }} />
                              </div>

                              <div className="flex items-center justify-between gap-3">
                                <button
                                  type="button"
                                  onClick={() => router.push(`/courses/${course._id}/preview`)}
                                  className="text-xs text-[#2B4788] hover:underline font-semibold"
                                >
                                  View Syllabus Details
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (course.status === 'coming_soon') {
                                      router.push(`/courses/${course._id}/preview`);
                                    } else {
                                      router.push(`/courses/${course._id}/payment`);
                                    }
                                  }}
                                  className="px-5 py-2.5 rounded-xl bg-[#FF6B35] hover:bg-[#E05A28] text-white text-xs font-bold tracking-wide shadow-sm hover:shadow transition-all flex items-center gap-1.5 cursor-pointer"
                                >
                                  <span>{course.status === 'coming_soon' ? 'Preview Syllabus →' : 'Enroll in Course →'}</span>
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                // CARD 2 & CARD 3: VERTICAL CARDS (col-span-4)
                return (
                  <div 
                    key={course._id || index}
                    style={{ animationDelay: `${Math.min(index * 90, 450)}ms` }}
                    className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 p-5 flex flex-col justify-between group animate-card-enter"
                  >
                    {/* Top Visual Box with Dynamic Shape */}
                    <div className="w-full bg-[#101C3D] rounded-2xl p-4 flex flex-col justify-between items-center relative overflow-hidden h-40">
                      <div className="w-full flex items-center justify-between text-[11px] font-mono text-slate-300 z-10">
                        <span>SECTOR 0{index + 1} // {catName.slice(0, 3)}</span>
                        <span className={`font-bold ${isEnrolled ? (isMastered ? 'text-emerald-400 font-extrabold' : 'text-orange-400') : 'text-slate-400'}`}>
                          {isEnrolled ? (isMastered ? '✓ MASTERED' : `${percent}%`) : 'UNCHARTED'}
                        </span>
                      </div>

                      {/* Dynamic Multi-Dimensional Shape */}
                      <div className="my-auto z-10 transition-transform duration-300 group-hover:scale-105">
                        <DimensionalProgressShape
                          totalUnits={totalNodes}
                          completedUnits={completedNodes}
                          isEnrolled={isEnrolled}
                          size={85}
                        />
                      </div>

                      <div className="w-full flex items-center justify-between text-[10px] font-mono text-slate-400 z-10">
                        <span>{isEnrolled ? `${completedNodes} of ${totalNodes} levels` : `${totalNodes} Units Total`}</span>
                        <span>★ {course.rating || 4.8}</span>
                      </div>
                    </div>

                    {/* Content */}
                    <div className="mt-4 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-[10px] font-mono text-slate-400 mb-0.5">
                          {isEnrolled ? `${completedNodes} of ${totalNodes} levels` : 'Open Registration'} • ★ {course.rating || 4.8}
                        </div>
                        <h4 
                          onClick={() => handleCourseAction(course._id, isEnrolled)}
                          className="text-base font-extrabold text-[#111827] leading-snug group-hover:text-blue-700 transition-colors cursor-pointer"
                        >
                          {course.title}
                        </h4>
                        <p className="mt-1 text-xs text-slate-500 font-medium">
                          Tutor: {course.tutor_name || 'Senior Industry Faculty'}
                        </p>
                        <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                          {course.duration_minutes || 120} mins • Accredited Curriculum
                        </p>
                      </div>

                      {/* Progress & Actions */}
                      <div className="mt-4 pt-3 border-t border-slate-100">
                        {isEnrolled ? (
                          <>
                            <div className="flex items-center justify-between text-xs font-bold mb-1">
                              <span className={isMastered ? "text-emerald-700 font-extrabold" : "text-slate-700"}>
                                {isMastered ? '🏆 Mastered' : 'Progress'}
                              </span>
                              <span className={isMastered ? "text-emerald-600 font-extrabold" : "text-slate-900"}>{percent}%</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden mb-3">
                              <div 
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isMastered
                                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_6px_rgba(16,185,129,0.3)]'
                                    : 'bg-[#FF6B35]'
                                }`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>

                            <div className="flex items-center justify-between">
                              <span className="text-xs font-mono text-slate-400">
                                {completedNodes} of {totalNodes} units
                              </span>
                              <button
                                type="button"
                                onClick={() => router.push(`/learn/${course._id}`)}
                                className={`px-4 py-2 rounded-xl text-white text-xs font-bold transition-all cursor-pointer ${
                                  isMastered
                                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-sm'
                                    : 'bg-[#1E3A8A] hover:bg-[#2B4788]'
                                }`}
                              >
                                {isMastered ? 'Review →' : 'Continue →'}
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex items-center justify-between text-xs font-bold mb-2">
                              <span className="text-slate-500">Admission Fee</span>
                              <span className="text-slate-900 font-mono">
                                {course.status === 'coming_soon' 
                                  ? 'Launching Soon' 
                                  : (course.price ? `₹${course.price.toLocaleString()}` : '₹200')}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => router.push(`/courses/${course._id}/preview`)}
                                className="text-xs text-[#2B4788] hover:underline font-semibold"
                              >
                                Syllabus
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (course.status === 'coming_soon') {
                                    router.push(`/courses/${course._id}/preview`);
                                  } else {
                                    router.push(`/courses/${course._id}/payment`);
                                  }
                                }}
                                className="px-4 py-2 rounded-xl bg-[#FF6B35] hover:bg-[#E05A28] text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                              >
                                {course.status === 'coming_soon' ? 'Preview' : 'Enroll →'}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
