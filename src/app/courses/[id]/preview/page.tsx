'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Navbar from '@/components/landing/Navbar';
import { getPublicCoursePreview, getUserToken, isUserLoggedIn } from '@/services/userApi';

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
  const [activeTab, setActiveTab] = useState<'syllabus' | 'highlights' | 'tutor'>('syllabus');

  // Confirmation Modal State: "Are you sure you want to enroll?"
  const [showConfirmModal, setShowConfirmModal] = useState(false);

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
   * Rule:
   * - If logged in: ask "Are you sure?" modal, then move to payment screen
   * - If NOT logged in: show register/login page first, then redirect to payment screen
   */
  const handleEnrollClick = () => {
    if (isEnrolled) {
      router.push(`/onboarding?courseId=${courseId}`);
      return;
    }

    const token = getUserToken();
    if (token) {
      // User is logged in: show confirmation modal
      setShowConfirmModal(true);
    } else {
      // User is NOT logged in: redirect to login/register with redirect=payment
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

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 font-['Poppins',sans-serif] selection:bg-blue-600 selection:text-white pb-24">
      {/* Background Dot Matrix */}
      <div 
        className="fixed inset-0 pointer-events-none opacity-40 z-0"
        style={{
          backgroundImage: 'radial-gradient(#94A3B8 1px, transparent 1px)',
          backgroundSize: '24px 24px'
        }}
      />

      <Navbar />

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 mb-6 text-xs sm:text-sm font-medium text-slate-500">
          <Link href="/" className="hover:text-[#2B4788] transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link href="/courses" className="hover:text-[#2B4788] transition-colors">
            Courses
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-semibold truncate max-w-[200px] sm:max-w-md">
            {courseData?.title || 'Course Preview'}
          </span>
        </div>

        {/* Back Link Button */}
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => router.push('/courses')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:text-[#2B4788] hover:border-blue-300 shadow-xs transition-all cursor-pointer"
          >
            <span>←</span>
            <span>Back to Explorer</span>
          </button>

          {isEnrolled && (
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider border border-emerald-300">
              ✓ You are enrolled in this course
            </span>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <div className="w-10 h-10 border-4 border-indigo-600/30 border-t-[#2B4788] rounded-full animate-spin" />
            <p className="text-sm font-semibold text-slate-500">Loading course syllabus and outline...</p>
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

            {/* Premium Hero Section */}
            <div className="relative rounded-3xl overflow-hidden shadow-xl border border-slate-200 bg-white p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row items-start justify-between gap-8">
              <div className="space-y-4 max-w-3xl">
                {/* Badges & Category Header */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-3.5 py-1 rounded-md bg-blue-50 border border-blue-200/90 text-[#2B4788] font-mono text-xs font-bold uppercase tracking-wider">
                    {courseData?.category_id?.name || 'COMMERCE TRACK'}
                  </span>

                  {isComingSoon ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-slate-900 font-mono text-[11px] font-extrabold shadow-xs uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-900 animate-pulse" />
                      <span>COMING SOON</span>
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

                  <span className="text-xs font-mono text-slate-400">
                    {courseData?.modules?.length || 0} Modules • {courseData?.unitsCount || 0} Lessons
                  </span>
                </div>

                {/* Course Title */}
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  {courseData?.title}
                </h1>

                {/* Clean Formatted Description */}
                <div className="pt-2 text-slate-600 leading-relaxed">
                  {renderCleanHtml(courseData?.description)}
                </div>

                {/* Faculty & Accreditation Meta Chips */}
                <div className="pt-4 flex flex-wrap items-center gap-5 border-t border-slate-100 text-xs text-slate-600">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#2B4788] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      AC
                    </div>
                    <div>
                      <span className="font-bold text-slate-800 block">Senior Faculty Mentor</span>
                      <span className="text-[10px] text-slate-400">Industry Practitioner</span>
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
                    <span className="font-bold text-slate-700">Accredited Certificate Included</span>
                  </div>
                </div>
              </div>

              {/* Admission & Investment Action Card */}
              <div className="w-full lg:w-84 shrink-0 p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-slate-50 to-blue-50/60 border border-slate-200/90 shadow-sm flex flex-col justify-between space-y-6">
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

                <div className="space-y-3">
                  {isEnrolled ? (
                    <button
                      type="button"
                      onClick={() => router.push(`/onboarding?courseId=${courseId}`)}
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

                  <div className="text-[11px] text-slate-500 space-y-1 pt-1 font-mono">
                    <div className="flex items-center gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Full syllabus & lesson inspect access</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>Interactive case study sandbox</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation Tabs (Syllabus, Key Highlights) */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <button
                type="button"
                onClick={() => setActiveTab('syllabus')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeTab === 'syllabus'
                    ? 'bg-[#2B4788] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
                }`}
              >
                Curriculum Syllabus ({courseData?.modules?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('highlights')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeTab === 'highlights'
                    ? 'bg-[#2B4788] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
                }`}
              >
                Course Deliverables & Tools
              </button>
            </div>

            {/* TAB 1: CURRICULUM SYLLABUS & LESSON INSPECTOR */}
            {activeTab === 'syllabus' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-in fade-in duration-200">
                {/* Left Column: Curriculum Modules (7 cols) */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
                      Course Curriculum Outline
                    </h2>
                    <span className="text-xs font-mono text-slate-400">
                      Click any module or lesson to inspect
                    </span>
                  </div>

                  {(courseData?.modules || []).map((mod: any, mIdx: number) => {
                    const isExpanded = Boolean(expandedModules[mod.id]);
                    const unitCount = mod.units?.length || 0;

                    return (
                      <div 
                        key={mod.id || mIdx}
                        className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm transition-all hover:border-slate-300"
                      >
                        {/* Module Header Accordion */}
                        <div 
                          onClick={() => toggleModule(mod.id)}
                          className="p-4 sm:p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-colors select-none"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-lg bg-indigo-50 text-[#2B4788] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                              {mIdx + 1}
                            </span>
                            <div className="min-w-0">
                              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                                {mod.title || `Module ${mIdx + 1}`}
                              </h3>
                              {mod.description && (
                                <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                                  {stripHtmlToText(mod.description)}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 ml-4">
                            <span className="text-xs font-mono font-bold text-slate-400">
                              {unitCount} units
                            </span>
                            <span className={`text-slate-400 text-xs transform transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>
                              ▼
                            </span>
                          </div>
                        </div>

                        {/* Units Inside Module */}
                        {isExpanded && (
                          <div className="p-3 sm:p-4 bg-slate-50/80 border-t border-slate-100 space-y-2">
                            {mod.units?.map((unit: any, uIdx: number) => {
                              const isSelected = selectedUnit?.id === unit.id;

                              return (
                                <div
                                  key={unit.id || uIdx}
                                  onClick={() => setSelectedUnit(unit)}
                                  className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between cursor-pointer transition-all ${
                                    isSelected 
                                      ? 'bg-white border-[#2B4788] shadow-sm text-slate-900 font-bold ring-1 ring-[#2B4788]/20' 
                                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span className="text-base shrink-0">
                                      {unit.type === 'video' ? '🎬' : unit.type === 'quiz' ? '📝' : unit.type === 'assignment' ? '📂' : '📄'}
                                    </span>
                                    <span className="truncate">
                                      {uIdx + 1}. {unit.title}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2.5 shrink-0 ml-3">
                                    <span className="text-xs font-mono text-slate-400">
                                      {unit.duration_minutes ? `${unit.duration_minutes}m` : '10m'}
                                    </span>
                                    <span className="text-xs text-amber-500" title="Locked until enrolled">
                                      🔒
                                    </span>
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

                {/* Right Column: Sticky Lesson Inspector (5 cols) */}
                <div className="lg:col-span-5 sticky top-24">
                  <div className="p-6 sm:p-7 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                        LESSON INSPECTOR
                      </span>
                      {selectedUnit?.type && (
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#2B4788] text-[10px] font-mono font-bold uppercase">
                          {selectedUnit.type} LECTURE
                        </span>
                      )}
                    </div>

                    {selectedUnit ? (
                      <>
                        <div className="space-y-1">
                          <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                            {selectedUnit.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed pt-1">
                            {stripHtmlToText(selectedUnit.description) || 
                              'Essential conceptual frameworks, industry standards, and hands-on case files.'}
                          </p>
                        </div>

                        {/* Gated Paywall Lock Card */}
                        <div className="p-6 rounded-2xl bg-gradient-to-b from-amber-50/70 to-orange-50/40 border border-amber-200 text-center space-y-3.5">
                          <div className="w-12 h-12 mx-auto rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-xl shadow-xs">
                            🔒
                          </div>
                          <div>
                            <h4 className="font-extrabold text-sm text-slate-900">
                              Learning Content Gated
                            </h4>
                            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                              Full video streaming, interactive case files, and downloadable templates are reserved for enrolled students.
                            </p>
                          </div>

                          {!isComingSoon && !isEnrolled && (
                            <button
                              type="button"
                              onClick={handleEnrollClick}
                              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs tracking-wide shadow-sm hover:shadow transition-all cursor-pointer"
                            >
                              Enroll to Unlock Access →
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="py-12 text-center text-xs text-slate-400">
                        Select a lesson from the curriculum outline on the left to inspect details.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: COURSE HIGHLIGHTS & DELIVERABLES */}
            {activeTab === 'highlights' && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-6 animate-in fade-in duration-200">
                <h2 className="text-xl font-bold text-slate-900">
                  What's Included in This Program
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                    <span className="text-2xl">🎓</span>
                    <h3 className="font-bold text-sm text-slate-900">Accredited Certificate</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Shareable credentials recognized across enterprise audit, taxation, and business platforms.
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                    <span className="text-2xl">⚡</span>
                    <h3 className="font-bold text-sm text-slate-900">Interactive Sandbox</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Practice real-world reconciliation, ledger entries, and case studies right in your browser.
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                    <span className="text-2xl">🤝</span>
                    <h3 className="font-bold text-sm text-slate-900">Faculty Office Hours</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Direct Q&A with industry architects to clarify complex scenarios and tax compliance issues.
                    </p>
                  </div>
                </div>
              </div>
            )}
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
                <span className="font-bold text-slate-900">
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
