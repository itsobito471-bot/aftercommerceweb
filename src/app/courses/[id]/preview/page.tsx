'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Navbar from '@/components/landing/Navbar';
import MascotLoader from '@/components/common/MascotLoader';
import { getPublicCoursePreview, getUserToken } from '@/services/userApi';

function renderCleanHtml(rawHtml?: string) {
  if (!rawHtml) return null;
  if (!/<[a-z][\s\S]*>/i.test(rawHtml)) {
    return <p className="text-slate-600 leading-relaxed text-sm sm:text-base">{rawHtml}</p>;
  }
  const cleaned = rawHtml
    .replace(/<span\s+class="ql-ui"[^>]*><\/span>/gi, '')
    .replace(/data-list="bullet"/gi, '');

  return (
    <div
      className="prose prose-sm sm:prose-base max-w-none text-slate-600 leading-relaxed [&>p]:mb-3 [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:mb-3 [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:mb-3 [&>li]:mb-1 [&>strong]:text-slate-900 [&>h1]:text-xl [&>h1]:font-bold [&>h1]:text-slate-900 [&>h2]:text-lg [&>h2]:font-bold [&>h2]:text-slate-900 [&>h3]:text-base [&>h3]:font-bold [&>h3]:text-slate-900"
      dangerouslySetInnerHTML={{ __html: cleaned }}
    />
  );
}

function stripHtmlToText(rawHtml?: string): string {
  if (!rawHtml) return '';
  return rawHtml
    .replace(/<span\s+class="ql-ui"[^>]*><\/span>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function CoursePreviewPage() {
  const params = useParams();
  const router = useRouter();
  const courseId = (params?.id as string) || '';

  const [loading, setLoading] = useState(true);
  const [courseData, setCourseData] = useState<any>(null);
  const [status, setStatus] = useState<string>('published');
  const [hasSetup, setHasSetup] = useState<boolean>(true);
  const [isEnrolled, setIsEnrolled] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [selectedUnit, setSelectedUnit] = useState<any | null>(null);

  // Confirmation Modal State: "Are you sure you want to enroll?"
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Scroll Reveal Animations State
  const [visibleSections, setVisibleSections] = useState<Record<string, boolean>>({});
  const [showMobileFloatingBar, setShowMobileFloatingBar] = useState(false);

  // Scroll detection for Mobile Floating Action Bar
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop;
      setShowMobileFloatingBar(scrollY > 380);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // IntersectionObserver for staggered scroll reveals
  useEffect(() => {
    if (loading) return;

    // Trigger hero immediately after loading finishes
    const timer = setTimeout(() => {
      setVisibleSections((prev) => ({ ...prev, hero: true }));
    }, 80);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('data-reveal-id');
            if (id) {
              setVisibleSections((prev) => ({ ...prev, [id]: true }));
            }
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    const elements = document.querySelectorAll('[data-reveal-id]');
    elements.forEach((el) => observer.observe(el));

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [loading]);

  useEffect(() => {
    if (!courseId) return;

    let isMounted = true;
    setLoading(true);
    setErrorMessage(null);
    setSelectedUnit(null);

    async function loadPreview() {
      try {
        const res = await getPublicCoursePreview(courseId);
        if (!isMounted) return;

        if (res.success && res.data) {
          setCourseData(res.data);
          setStatus(res.status || res.data.status || 'published');
          setHasSetup(res.has_setup !== false);
          setIsEnrolled(Boolean(res.is_enrolled));

          if (res.data.modules && res.data.modules.length > 0) {
            setExpandedModules({ [res.data.modules[0].id]: true });
            if (res.data.modules[0].units && res.data.modules[0].units.length > 0) {
              setSelectedUnit(res.data.modules[0].units[0]);
            }
          }
        } else {
          setErrorMessage(res.message || 'Course preview currently unavailable.');
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.response?.data?.message || 'This course is currently private or unavailable.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadPreview();

    return () => {
      isMounted = false;
    };
  }, [courseId]);

  const toggleModule = (modId: string) => {
    setExpandedModules(prev => ({ ...prev, [modId]: !prev[modId] }));
  };

  /**
   * Handle Click on "Proceed to Enrollment"
   */
  const handleEnrollClick = () => {
    if (isEnrolled) {
      router.push(`/learn/${courseId}`);
      return;
    }

    const token = getUserToken();
    if (token) {
      setShowConfirmModal(true);
    } else {
      router.push(`/onboarding?courseId=${courseId}&redirect=payment`);
    }
  };

  const handleConfirmAndProceedToPayment = () => {
    setShowConfirmModal(false);
    router.push(`/courses/${courseId}/payment`);
  };

  const isComingSoon = status === 'coming_soon';
  const regularPrice = courseData?.pricing?.regular_price ?? courseData?.price ?? 0;
  const discountedPrice = courseData?.pricing?.discounted_price ?? null;
  const finalPrice = discountedPrice !== null && discountedPrice > 0 ? discountedPrice : regularPrice;
  const hasDiscount = discountedPrice !== null && regularPrice > discountedPrice;

  // Extract a concise clean summary for hero
  const rawDescriptionText = stripHtmlToText(courseData?.description);
  const heroSummary = rawDescriptionText.length > 200 
    ? rawDescriptionText.slice(0, 200) + '...' 
    : rawDescriptionText;

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-slate-800 font-['Poppins',sans-serif] selection:bg-blue-600 selection:text-white pb-24 relative">
      {/* ── SIGNATURE DOTTED MATRIX BACKGROUND (MATCHING LANDING PAGE) ── */}
      <div 
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(30, 41, 59, 0.22) 1.2px, transparent 1.2px)',
          backgroundSize: '28px 28px',
          backgroundColor: '#F8F9FC'
        }}
      />

      <Navbar />

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 lg:pt-32 pb-16 sm:pb-24">
        
        {/* Navigation Breadcrumb & Back Link */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-500 min-w-0">
            <Link href="/" className="hover:text-[#2B4788] transition-colors shrink-0">
              Home
            </Link>
            <span>/</span>
            <Link href="/courses" className="hover:text-[#2B4788] transition-colors shrink-0">
              Atlas of Commerce
            </Link>
            <span>/</span>
            <span className="text-slate-900 font-semibold truncate max-w-[200px] sm:max-w-md">
              {courseData?.title || 'Preview'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => router.push('/courses')}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:text-[#2B4788] hover:border-blue-300 shadow-xs transition-all cursor-pointer"
          >
            <span>←</span>
            <span>Back to Explorer</span>
          </button>
        </div>

        {/* ════════════════════════════════════════════════════════════════
            ENHANCED SKELETON LOADING STATE WITH ANIMATED SHIMMER & MASCOT
           ════════════════════════════════════════════════════════════════ */}
        {loading && (
          <div className="space-y-8 animate-fade-in-up">
            {/* Mascot Header */}
            <div className="py-6 flex flex-col items-center justify-center">
              <MascotLoader
                variant="loading"
                size="md"
                title="Loading Course Curriculum & Syllabus"
                subtitle="Decrypting syllabus modules, lesson nodes, and verified educator details..."
              />
            </div>

            {/* Skeleton Hero Banner */}
            <div className="rounded-3xl border border-slate-200/80 bg-white/80 backdrop-blur-sm p-6 sm:p-10 shadow-sm space-y-4 relative overflow-hidden">
              <div className="flex gap-2">
                <div className="w-28 h-6 bg-slate-200/90 rounded-md animate-pulse" />
                <div className="w-24 h-6 bg-slate-200/90 rounded-md animate-pulse" />
                <div className="w-20 h-6 bg-slate-200/90 rounded-md animate-pulse" />
              </div>
              <div className="w-3/4 h-10 bg-slate-200/90 rounded-2xl animate-pulse" />
              <div className="space-y-2 max-w-2xl">
                <div className="w-full h-4 bg-slate-200/70 rounded animate-pulse" />
                <div className="w-4/5 h-4 bg-slate-200/70 rounded animate-pulse" />
              </div>
              <div className="pt-4 border-t border-slate-100 flex gap-6">
                <div className="w-36 h-6 bg-slate-200/80 rounded animate-pulse" />
                <div className="w-28 h-6 bg-slate-200/80 rounded animate-pulse" />
                <div className="w-24 h-6 bg-slate-200/80 rounded animate-pulse" />
              </div>
            </div>

            {/* Skeleton 2-Column Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column (8 cols) */}
              <div className="lg:col-span-8 space-y-8">
                {/* Overview Skeleton */}
                <div className="bg-white/80 rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-3">
                  <div className="w-48 h-6 bg-slate-200/90 rounded-md animate-pulse" />
                  <div className="w-full h-4 bg-slate-200/70 rounded animate-pulse" />
                  <div className="w-5/6 h-4 bg-slate-200/70 rounded animate-pulse" />
                  <div className="w-3/4 h-4 bg-slate-200/70 rounded animate-pulse" />
                </div>

                {/* Modules Accordion Skeleton */}
                <div className="bg-white/80 rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-4">
                  <div className="w-56 h-6 bg-slate-200/90 rounded-md animate-pulse" />
                  <div className="space-y-3">
                    <div className="h-16 bg-slate-200/60 rounded-2xl animate-pulse" />
                    <div className="h-16 bg-slate-200/60 rounded-2xl animate-pulse" />
                    <div className="h-16 bg-slate-200/60 rounded-2xl animate-pulse" />
                  </div>
                </div>

                {/* Deliverables Skeleton */}
                <div className="bg-white/80 rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-4">
                  <div className="w-64 h-6 bg-slate-200/90 rounded-md animate-pulse" />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="h-28 bg-slate-200/60 rounded-2xl animate-pulse" />
                    <div className="h-28 bg-slate-200/60 rounded-2xl animate-pulse" />
                    <div className="h-28 bg-slate-200/60 rounded-2xl animate-pulse" />
                  </div>
                </div>
              </div>

              {/* Right Column (4 cols) */}
              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-3xl bg-white/80 border border-slate-200/80 p-6 sm:p-7 space-y-6">
                  <div className="space-y-2">
                    <div className="w-32 h-4 bg-slate-200/80 rounded animate-pulse" />
                    <div className="w-44 h-10 bg-slate-200/90 rounded-xl animate-pulse" />
                  </div>
                  <div className="h-14 bg-gradient-to-r from-orange-200 to-orange-300 rounded-2xl animate-pulse" />
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="w-full h-3.5 bg-slate-200/70 rounded animate-pulse" />
                    <div className="w-5/6 h-3.5 bg-slate-200/70 rounded animate-pulse" />
                    <div className="w-4/5 h-3.5 bg-slate-200/70 rounded animate-pulse" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Error / Private State */}
        {!loading && errorMessage && (
          <div className="py-16 text-center max-w-md mx-auto bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-3xl">
              🔒
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Access Restricted</h3>
            <p className="text-xs sm:text-sm text-slate-600 mb-6 leading-relaxed">
              {errorMessage}
            </p>
            <Link
              href="/courses"
              className="inline-block px-6 py-2.5 rounded-xl bg-[#2B4788] text-white text-xs font-bold hover:bg-[#1E3494] transition-all"
            >
              Explore Active Catalog
            </Link>
          </div>
        )}

        {/* CASE 1: Coming Soon with NO setup */}
        {!loading && !errorMessage && isComingSoon && !hasSetup && (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-14 text-center max-w-2xl mx-auto shadow-sm">
            <div className="w-20 h-20 mx-auto mb-5 rounded-3xl bg-amber-50 border border-amber-200 text-amber-500 flex items-center justify-center text-4xl shadow-sm">
              🚧
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold uppercase tracking-wider mb-3">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span>Curriculum In Preparation</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mb-3 tracking-tight">
              {courseData?.title}
            </h1>
            <div className="text-sm text-slate-600 leading-relaxed mb-6 max-w-lg mx-auto">
              {renderCleanHtml(courseData?.description) || (
                <p>
                  Our faculty and curriculum architects are currently designing the learning units, case studies, and practical sandbox notes for this course. 
                  Full syllabus and candidate enrollment will be launching very soon!
                </p>
              )}
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 font-mono inline-block mb-6">
              Status: IN_PROGRESS_AUTHORING • Launching Soon
            </div>
            <div>
              <Link
                href="/courses"
                className="inline-block px-6 py-2.5 rounded-xl bg-[#2B4788] text-white text-xs font-bold hover:bg-[#1E3494] transition-all"
              >
                Browse Other Available Courses →
              </Link>
            </div>
          </div>
        )}

        {/* CASE 2: Published OR Coming Soon with Setup */}
        {!loading && !errorMessage && (status === 'published' || (isComingSoon && hasSetup)) && (
          <div className="space-y-8 animate-in fade-in duration-300">
            
            {/* Notice Banner for Coming Soon with Setup */}
            {isComingSoon && hasSetup && (
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 text-amber-950 flex items-start gap-3.5 shadow-xs">
                <span className="text-2xl shrink-0">⏳</span>
                <div>
                  <h4 className="font-bold text-sm text-amber-900">Preview Mode: Course Under Active Preparation</h4>
                  <p className="text-xs sm:text-sm text-amber-800/90 mt-0.5 leading-relaxed">
                    This course curriculum has been authored and outlined. You can inspect the complete module structure, unit titles, and durations below. Candidate enrollment and full video streams will open once final checks conclude.
                  </p>
                </div>
              </div>
            )}

            {/* ════════════════════════════════════════════════════════════════
                1. CLEAN BALANCED HERO BANNER
               ════════════════════════════════════════════════════════════════ */}
            <div 
              data-reveal-id="hero"
              className={`rounded-3xl border border-slate-200/90 bg-white/95 backdrop-blur-md p-6 sm:p-8 lg:p-10 shadow-sm relative overflow-hidden transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                visibleSections['hero'] ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-[0.98]'
              }`}
            >
              <div className="max-w-4xl space-y-4">
                
                {/* Badges & Meta Row */}
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                  <span className="px-3 py-1 rounded-md bg-blue-50 border border-blue-200/90 text-[#2B4788] font-mono text-xs font-bold uppercase tracking-wider">
                    {courseData?.category_id?.name || 'COMMERCE DISCIPLINE'}
                  </span>

                  {isComingSoon ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-slate-900 font-mono text-[11px] font-extrabold shadow-xs uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-900 animate-pulse" />
                      <span>COMING SOON</span>
                    </span>
                  ) : isEnrolled ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono text-[11px] font-bold uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                      <span>ENROLLED CANDIDATE</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-[11px] font-bold uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>ENROLLING NOW</span>
                    </span>
                  )}

                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                    ★ 4.9 Rating
                  </span>

                  <span className="text-xs font-mono text-slate-400 hidden sm:inline">
                    {courseData?.modules?.length || 0} Modules • {courseData?.unitsCount || 0} Lessons
                  </span>
                </div>

                {/* Course Title */}
                <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-tight">
                  {courseData?.title}
                </h1>

                {/* Short Excerpt Summary */}
                {heroSummary && (
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl line-clamp-2">
                    {heroSummary}
                  </p>
                )}

                {/* Metadata Strip */}
                <div className="pt-3 flex flex-wrap items-center gap-4 sm:gap-6 border-t border-slate-100 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-[#2B4788] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      AM
                    </div>
                    <div>
                      <span className="font-bold text-slate-800">Lead Faculty Mentor</span>
                      <span className="text-[10px] text-slate-400 block">Industry Practitioner</span>
                    </div>
                  </div>

                  <span className="text-slate-300 hidden sm:inline">•</span>

                  <div className="flex items-center gap-1.5 font-mono text-slate-500">
                    <span>⏱ Validity:</span>
                    <span className="font-bold text-slate-700">
                      {courseData?.validity_days ? `${courseData.validity_days} Days Access` : '365 Days Access'}
                    </span>
                  </div>

                  <span className="text-slate-300 hidden sm:inline">•</span>

                  <div className="flex items-center gap-1.5 font-mono text-slate-500">
                    <span>📜 Certificate:</span>
                    <span className="font-bold text-slate-700">Included</span>
                  </div>
                </div>

              </div>
            </div>

            {/* ════════════════════════════════════════════════════════════════
                2. MAIN RESPONSIVE 2-COLUMN GRID (8 COLS LEFT, 4 COLS RIGHT)
               ════════════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* ── LEFT COLUMN: OVERVIEW, CURRICULUM ACCORDION, FACULTY (8 COLS) ── */}
              <div className="lg:col-span-8 space-y-8">
                
                {/* CARD 1: DETAILED PROGRAM OVERVIEW */}
                <div 
                  data-reveal-id="overview"
                  className={`bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm space-y-4 transition-all duration-700 delay-100 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    visibleSections['overview'] ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
                      <span>📖</span>
                      <span>Program Syllabus & Overview</span>
                    </h2>
                    <span className="text-[11px] font-mono text-slate-400 uppercase">Executive Track</span>
                  </div>

                  <div className="pt-2 text-slate-600 leading-relaxed">
                    {renderCleanHtml(courseData?.description) || (
                      <p className="text-sm text-slate-500 italic">
                        Detailed syllabus notes and learning trajectories are outlined below.
                      </p>
                    )}
                  </div>
                </div>

                {/* CARD 2: COMPLETE CURRICULUM MODULES & UNITS ACCORDION */}
                <div 
                  data-reveal-id="curriculum"
                  className={`bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm space-y-5 transition-all duration-700 delay-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    visibleSections['curriculum'] ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
                        <span>🗺️</span>
                        <span>Curriculum Architecture</span>
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {courseData?.modules?.length || 0} Modules • {courseData?.unitsCount || 0} Learning Units
                      </p>
                    </div>
                    <span className="text-xs font-mono text-slate-400">
                      Sequential Progression
                    </span>
                  </div>

                  {/* Modules Accordion List with staggered delay */}
                  <div className="space-y-3 pt-2">
                    {(courseData?.modules || []).map((mod: any, mIdx: number) => {
                      const isExpanded = Boolean(expandedModules[mod.id]);
                      const unitCount = mod.units?.length || 0;

                      return (
                        <div 
                          key={mod.id || mIdx}
                          className="rounded-2xl border border-slate-200/90 overflow-hidden bg-white shadow-xs transition-all duration-300 hover:border-blue-300 hover:shadow-sm"
                        >
                          {/* Module Header Bar */}
                          <div 
                            onClick={() => toggleModule(mod.id)}
                            className="p-4 sm:p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/80 transition-colors select-none"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <span className="w-8 h-8 rounded-xl bg-blue-50 text-[#2B4788] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 border border-blue-100">
                                {mIdx + 1}
                              </span>
                              <div className="min-w-0">
                                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                                  {mod.title || `Module ${mIdx + 1}`}
                                </h3>
                                {mod.description && (
                                  <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                    {stripHtmlToText(mod.description)}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0 ml-4">
                              <span className="text-xs font-mono font-bold text-slate-400">
                                {unitCount} units
                              </span>
                              <span className={`text-slate-400 text-xs transform transition-transform duration-300 ${isExpanded ? 'rotate-180 text-blue-600' : ''}`}>
                                ▼
                              </span>
                            </div>
                          </div>

                          {/* Units List inside Module */}
                          {isExpanded && (
                            <div className="p-3 sm:p-4 bg-slate-50/70 border-t border-slate-100 space-y-2 animate-in fade-in duration-200">
                              {mod.units?.map((unit: any, uIdx: number) => {
                                const isSelected = selectedUnit?.id === unit.id;

                                return (
                                  <div
                                    key={unit.id || uIdx}
                                    onClick={() => setSelectedUnit(unit)}
                                    className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between cursor-pointer transition-all duration-200 ${
                                      isSelected 
                                        ? 'bg-white border-[#2B4788] shadow-xs text-slate-900 font-bold ring-2 ring-[#2B4788]/10 scale-[1.01]' 
                                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700 hover:translate-x-0.5'
                                    }`}
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <span className="text-base shrink-0">
                                        {unit.type === 'video' ? '🎬' : unit.type === 'quiz' ? '⭐' : unit.type === 'assignment' ? '💼' : '📄'}
                                      </span>
                                      <span className="truncate">
                                        {uIdx + 1}. {unit.title}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2.5 shrink-0 ml-3">
                                      <span className="text-xs font-mono text-slate-400">
                                        {unit.duration_minutes ? `${unit.duration_minutes}m` : '10m'}
                                      </span>
                                      {isEnrolled ? (
                                        <span className="text-xs text-emerald-600 font-semibold">
                                          Unlocked
                                        </span>
                                      ) : (
                                        <span className="text-xs text-amber-500" title="Locked until enrolled">
                                          🔒
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Selected Lesson Objectives Preview Box */}
                  {selectedUnit && (
                    <div className="mt-4 p-5 rounded-2xl bg-gradient-to-r from-slate-50 to-blue-50/30 border border-slate-200/90 space-y-2 animate-in fade-in zoom-in-95 duration-200">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-700">
                          SELECTED LESSON SYNOPSIS
                        </span>
                        <span className="text-xs font-mono text-slate-400">
                          {selectedUnit.duration_minutes || 10} Minutes
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-slate-900">
                        {selectedUnit.title}
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {stripHtmlToText(selectedUnit.description) ||
                          'Comprehensive framework covering practical workflows, enterprise models, and real-world compliance criteria.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* CARD 3: ACCREDITED DELIVERABLES & TOOLSETS */}
                <div 
                  data-reveal-id="deliverables"
                  className={`bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm space-y-5 transition-all duration-700 delay-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    visibleSections['deliverables'] ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                  }`}
                >
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
                    <span>✨</span>
                    <span>What&apos;s Included in This Program</span>
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-blue-200">
                      <span className="text-2xl">🎓</span>
                      <h4 className="font-bold text-sm text-slate-900">Accredited Certificate</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Official sovereign credential recognized across enterprise commerce, finance, and trade platforms.
                      </p>
                    </div>

                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-blue-200">
                      <span className="text-2xl">⚡</span>
                      <h4 className="font-bold text-sm text-slate-900">Interactive Console</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Practice and master real-world reconciliation and models directly in your secure learning console.
                      </p>
                    </div>

                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-blue-200">
                      <span className="text-2xl">🤝</span>
                      <h4 className="font-bold text-sm text-slate-900">Faculty Mentorship</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Curriculum insights curated by industry architects with Ernst & Young and executive enterprise credentials.
                      </p>
                    </div>
                  </div>
                </div>

              </div>

              {/* ── RIGHT COLUMN: STICKY ENROLLMENT & INVESTMENT CARD (4 COLS) ── */}
              <div 
                data-reveal-id="sticky-card"
                className={`lg:col-span-4 lg:sticky lg:top-24 space-y-4 transition-all duration-700 delay-150 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  visibleSections['sticky-card'] ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                }`}
              >
                <div className="rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-md p-6 sm:p-7 space-y-6 hover:shadow-lg transition-shadow">
                  
                  {/* Pricing Header */}
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold block">
                      ADMISSION INVESTMENT
                    </span>
                    <div className="flex items-baseline gap-2.5 mt-2">
                      <span className="text-3xl sm:text-4xl font-black text-slate-900 font-mono">
                        {finalPrice > 0 ? `₹${finalPrice.toLocaleString()}` : 'Free'}
                      </span>
                      {hasDiscount && (
                        <span className="text-sm text-slate-400 line-through font-mono">
                          ₹{regularPrice.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500 mt-1 block">
                      Instant portal clearance & verified credentials
                    </span>
                  </div>

                  {/* Primary Action Button */}
                  <div className="space-y-3">
                    {isEnrolled ? (
                      <button
                        type="button"
                        onClick={() => router.push(`/learn/${courseId}`)}
                        className="w-full py-4 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm tracking-wide shadow-md hover:shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>Resume Curriculum</span>
                        <span>→</span>
                      </button>
                    ) : isComingSoon ? (
                      <button
                        type="button"
                        disabled
                        className="w-full py-4 px-5 rounded-2xl bg-slate-200 text-slate-500 font-bold text-sm tracking-wide cursor-not-allowed text-center"
                      >
                        Launching Soon
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleEnrollClick}
                        className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-[#FF7D47] to-[#FF6B35] hover:from-[#ff8c5a] hover:to-[#ff7642] text-white font-extrabold text-sm sm:text-base tracking-wide shadow-lg hover:shadow-orange-500/25 transition-all transform active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>Proceed to Enrollment</span>
                        <span>→</span>
                      </button>
                    )}
                  </div>

                  {/* Value Checklist */}
                  <div className="text-xs text-slate-600 space-y-2 pt-2 border-t border-slate-100 font-sans">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Full syllabus & lesson inspect access</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Secure DRM protected HD video streaming</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Interactive case study sandbox & files</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Official Accredited Completion Certificate</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Single-system secure verified session</span>
                    </div>
                  </div>

                  {/* Program Specs Summary */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs font-mono">
                    <div className="flex justify-between text-slate-500">
                      <span>ACCESS DURATION:</span>
                      <span className="font-bold text-slate-800">
                        {courseData?.validity_days || 365} Days
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>CURRICULUM:</span>
                      <span className="font-bold text-slate-800">
                        {courseData?.unitsCount || 0} Units
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>LEARNING PACE:</span>
                      <span className="font-bold text-slate-800">100% Self-Paced</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>DEVICE ACCESS:</span>
                      <span className="font-bold text-emerald-600">Desktop & Mobile</span>
                    </div>
                  </div>

                </div>
              </div>

            </div>

            {/* ════════════════════════════════════════════════════════════════
                3. MOBILE FLOATING CHECKOUT ACTION BAR (< 1024px)
               ════════════════════════════════════════════════════════════════ */}
            <div className={`lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3.5 shadow-2xl flex items-center justify-between gap-4 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              showMobileFloatingBar ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'
            }`}>
              <div>
                <span className="text-[10px] font-mono text-slate-400 block uppercase">Admission Fee</span>
                <span className="text-xl font-black text-slate-900 font-mono">
                  {finalPrice > 0 ? `₹${finalPrice.toLocaleString()}` : 'Free'}
                </span>
              </div>

              {isEnrolled ? (
                <button
                  type="button"
                  onClick={() => router.push(`/learn/${courseId}`)}
                  className="px-6 py-3 rounded-xl bg-emerald-600 text-white font-bold text-xs tracking-wide shadow-md"
                >
                  Resume Curriculum →
                </button>
              ) : isComingSoon ? (
                <button
                  type="button"
                  disabled
                  className="px-6 py-3 rounded-xl bg-slate-200 text-slate-400 font-bold text-xs tracking-wide cursor-not-allowed"
                >
                  Launching Soon
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleEnrollClick}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#FF7D47] to-[#FF6B35] text-white font-bold text-xs tracking-wide shadow-md active:scale-95"
                >
                  Proceed to Enroll →
                </button>
              )}
            </div>

          </div>
        )}
      </main>

      {/* ════════════════════════════════════════════════════════════════
          CONFIRMATION MODAL: "ARE YOU SURE YOU WANT TO ENROLL?"
         ════════════════════════════════════════════════════════════════ */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 text-[#2B4788] flex items-center justify-center text-2xl mx-auto shadow-xs">
              🎓
            </div>

            <div className="text-center space-y-1.5">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                ENROLLMENT CONFIRMATION
              </span>
              <h3 className="text-xl font-extrabold text-slate-900 leading-tight">
                Are you sure you want to enroll?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                You are about to secure your admission in <strong className="text-slate-900">{courseData?.title}</strong>.
              </p>
            </div>

            {/* Course Summary Box */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Admission Fee:</span>
                <span className="font-bold text-slate-900 font-mono">
                  {finalPrice > 0 ? `₹${finalPrice.toLocaleString()}` : 'Free Admission'}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Access Duration:</span>
                <span className="font-bold text-slate-800">
                  {courseData?.validity_days ? `${courseData.validity_days} Days Access` : '365 Days Access'}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Certification:</span>
                <span className="font-bold text-emerald-600">Accredited Certificate Included</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-3 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Cancel / Review
              </button>

              <button
                type="button"
                onClick={handleConfirmAndProceedToPayment}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[#FF7D47] to-[#FF6B35] hover:from-[#ff8c5a] hover:to-[#ff7642] text-white font-extrabold text-xs shadow-md hover:shadow-orange-500/25 transition-all cursor-pointer text-center"
              >
                Yes, Proceed to Payment →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
