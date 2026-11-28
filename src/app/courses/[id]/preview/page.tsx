'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Navbar from '@/components/landing/Navbar';
import { getPublicCoursePreview } from '@/services/userApi';

function renderCleanHtml(rawHtml?: string) {
  if (!rawHtml) return null;
  // If plain text, render as paragraphs
  if (!/<[a-z][\s\S]*>/i.test(rawHtml)) {
    return <p className="text-slate-600 leading-relaxed text-sm sm:text-base">{rawHtml}</p>;
  }
  // Strip Quill UI artifacts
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [selectedUnit, setSelectedUnit] = useState<any | null>(null);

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

          if (res.data.modules && res.data.modules.length > 0) {
            // Expand first module by default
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

  const handleEnrollNow = () => {
    if (courseData?._id) {
      router.push(`/onboarding?courseId=${courseData._id}`);
    }
  };

  const isComingSoon = status === 'coming_soon';
  const regularPrice = courseData?.pricing?.regular_price ?? courseData?.price ?? 0;
  const discountedPrice = courseData?.pricing?.discounted_price ?? null;
  const finalPrice = discountedPrice !== null && discountedPrice > 0 ? discountedPrice : regularPrice;
  const hasDiscount = discountedPrice !== null && regularPrice > discountedPrice;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 font-['Poppins',sans-serif] selection:bg-blue-600 selection:text-white pb-24">
      {/* Dynamic Geometric Background Grid */}
      <div 
        className="fixed inset-0 pointer-events-none opacity-40 z-0"
        style={{
          backgroundImage: 'radial-gradient(#94A3B8 1px, transparent 1px)',
          backgroundSize: '24px 24px'
        }}
      />

      {/* Global Navbar */}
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
        <div className="mb-6">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:text-[#2B4788] hover:border-blue-300 shadow-xs transition-all cursor-pointer"
          >
            <span>←</span>
            <span>Back to Explorer</span>
          </button>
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
          <div className="space-y-8">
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

            {/* Course Hero Card */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm flex flex-col lg:flex-row items-start justify-between gap-8">
              <div className="space-y-4 max-w-3xl">
                {/* Badges & Meta */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-3 py-1 rounded-md bg-blue-50 border border-blue-200 text-[#2B4788] font-mono text-xs font-bold uppercase tracking-wider">
                    {courseData?.category_id?.name || 'COMMERCE CAREER TRACK'}
                  </span>

                  {isComingSoon ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-slate-900 font-mono text-[11px] font-extrabold shadow-xs uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-900 animate-pulse" />
                      <span>COMING SOON</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-[11px] font-bold uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>ENROLLING NOW</span>
                    </span>
                  )}

                  <span className="text-xs font-mono text-slate-400">
                    {courseData?.modules?.length || 0} Modules • {courseData?.unitsCount || 0} Units
                  </span>
                </div>

                {/* Course Title */}
                <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  {courseData?.title}
                </h1>

                {/* Clean Formatted Description (No Raw HTML) */}
                <div className="pt-1">
                  {renderCleanHtml(courseData?.description)}
                </div>

                {/* Meta details */}
                <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-500 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400">⏱ Validity:</span>
                    <span className="font-bold text-slate-700">
                      {courseData?.validity_days ? `${courseData.validity_days} Days Access` : 'Lifetime Access'}
                    </span>
                  </div>
                  <span>•</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400">📜 Certification:</span>
                    <span className="font-bold text-slate-700">Accredited Certificate Included</span>
                  </div>
                </div>
              </div>

              {/* Admission / Investment Card */}
              <div className="w-full lg:w-80 shrink-0 p-6 rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/40 border border-slate-200 flex flex-col justify-between shadow-xs">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold block">
                    ADMISSION INVESTMENT
                  </span>
                  <div className="flex items-baseline gap-2.5 mt-1.5">
                    <span className="text-3xl font-black text-slate-900 font-mono">
                      {finalPrice > 0 ? `₹${finalPrice.toLocaleString()}` : 'Free'}
                    </span>
                    {hasDiscount && (
                      <span className="text-sm text-slate-400 line-through font-mono">
                        ₹{regularPrice.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500 mt-1 block">
                    Complete syllabus access & sandbox environment
                  </span>
                </div>

                <div className="mt-6">
                  {isComingSoon ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3 px-5 rounded-xl bg-slate-200 text-slate-500 font-bold text-xs sm:text-sm tracking-wide cursor-not-allowed text-center"
                    >
                      Launching Soon
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleEnrollNow}
                      className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-[#FF7D47] to-[#FF6B35] hover:from-[#ff8c5a] hover:to-[#ff7642] text-white font-bold text-xs sm:text-sm tracking-wide shadow-md hover:shadow-orange-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                    >
                      <span>Proceed to Enrollment</span>
                      <span>→</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Curriculum Breakdown & Lesson Inspector */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Curriculum Modules (7 cols) */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
                    Curriculum Modules ({courseData?.modules?.length || 0})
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
                      className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm transition-all"
                    >
                      {/* Module Header */}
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
                                className={`p-3 rounded-xl border text-xs sm:text-sm flex items-center justify-between cursor-pointer transition-all ${
                                  isSelected 
                                    ? 'bg-white border-[#2B4788] shadow-sm text-slate-900 font-bold' 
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

              {/* Right Column: Lesson Inspector (5 cols) */}
              <div className="lg:col-span-5 sticky top-24">
                <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                      LESSON INSPECTOR
                    </span>
                    {selectedUnit?.type && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#2B4788] text-[10px] font-mono font-bold uppercase">
                        {selectedUnit.type} LECTURE
                      </span>
                    )}
                  </div>

                  {selectedUnit ? (
                    <>
                      <div>
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                          {selectedUnit.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1.5 leading-relaxed">
                          {stripHtmlToText(selectedUnit.description) || 
                            'Essential conceptual frameworks, industry standards, and hands-on case files.'}
                        </p>
                      </div>

                      {/* Gated Paywall Lock Card */}
                      <div className="p-6 rounded-2xl bg-gradient-to-b from-amber-50/50 to-orange-50/30 border border-amber-200 text-center space-y-3">
                        <div className="w-12 h-12 mx-auto rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-xl shadow-xs">
                          🔒
                        </div>
                        <div>
                          <h4 className="font-extrabold text-sm text-slate-900">
                            Learning Content Gated
                          </h4>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            Full video streaming, interactive case files, and downloadable templates are reserved for enrolled students.
                          </p>
                        </div>

                        {!isComingSoon && (
                          <button
                            type="button"
                            onClick={handleEnrollNow}
                            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs tracking-wide shadow-sm hover:shadow transition-all cursor-pointer"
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
          </div>
        )}
      </main>
    </div>
  );
}
