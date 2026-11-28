"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getPublicCoursePreview } from '@/services/userApi';

interface PublicCoursePreviewModalProps {
  courseId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export const PublicCoursePreviewModal: React.FC<PublicCoursePreviewModalProps> = ({
  courseId,
  isOpen,
  onClose,
}) => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [courseData, setCourseData] = useState<any>(null);
  const [status, setStatus] = useState<string>('published');
  const [hasSetup, setHasSetup] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [selectedUnit, setSelectedUnit] = useState<any | null>(null);

  useEffect(() => {
    if (!isOpen || !courseId) return;

    let isMounted = true;
    setLoading(true);
    setErrorMessage(null);
    setSelectedUnit(null);

    async function loadPreview() {
      try {
        const res = await getPublicCoursePreview(courseId!);
        if (isMounted) {
          if (res.success && res.data) {
            setCourseData(res.data);
            setStatus(res.status || res.data.status || 'published');
            setHasSetup(res.has_setup !== false);
            // Default first module to expanded
            if (res.data.modules && res.data.modules.length > 0) {
              setExpandedModules({ [res.data.modules[0].id]: true });
              if (res.data.modules[0].units && res.data.modules[0].units.length > 0) {
                setSelectedUnit(res.data.modules[0].units[0]);
              }
            }
          } else {
            setErrorMessage(res.message || 'Course preview currently unavailable.');
          }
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
  }, [isOpen, courseId]);

  if (!isOpen) return null;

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
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden font-['Poppins',sans-serif] animate-in zoom-in-95 duration-200"
      >
        {/* Modal Top Bar */}
        <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">🧭</span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] sm:text-xs font-mono font-bold uppercase tracking-wider text-slate-500">
                  Course Preview
                </span>
                {isComingSoon && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase tracking-wider border border-amber-300">
                    Coming Soon
                  </span>
                )}
                {!isComingSoon && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase tracking-wider border border-emerald-300">
                    Enrolling Now
                  </span>
                )}
              </div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate max-w-sm sm:max-w-md">
                {courseData?.title || 'Course Syllabus'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/80 hover:bg-slate-300 text-slate-600 flex items-center justify-center transition-colors text-sm font-bold cursor-pointer"
            aria-label="Close Preview"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8">
          {loading && (
            <div className="py-20 flex flex-col items-center justify-center gap-3">
              <div className="w-9 h-9 border-4 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin" />
              <p className="text-xs font-semibold text-slate-500">Loading course syllabus...</p>
            </div>
          )}

          {!loading && errorMessage && (
            <div className="py-16 text-center max-w-md mx-auto">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center text-3xl border border-rose-200">
                🔒
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Notice</h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-6">{errorMessage}</p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-900 transition-colors"
              >
                Close Preview
              </button>
            </div>
          )}

          {/* CASE 1: Coming Soon with NO setup */}
          {!loading && !errorMessage && isComingSoon && !hasSetup && (
            <div className="py-12 sm:py-16 text-center max-w-lg mx-auto">
              <div className="w-20 h-20 mx-auto mb-5 rounded-3xl bg-amber-50 border border-amber-200 text-amber-500 flex items-center justify-center text-4xl shadow-sm">
                🚧
              </div>
              <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold uppercase tracking-wider mb-3">
                Curriculum In Preparation
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 mb-3 tracking-tight">
                {courseData?.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-6">
                Our faculty and curriculum architects are currently designing the learning units, case studies, and practical sandbox notes for this course. 
                Full syllabus and candidate enrollment will be launching very soon!
              </p>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 font-mono inline-block">
                Status: IN_PROGRESS_AUTHORING • Expected Launch Q1
              </div>
            </div>
          )}

          {/* CASE 2: Published OR Coming Soon with Setup */}
          {!loading && !errorMessage && (status === 'published' || (isComingSoon && hasSetup)) && (
            <div className="space-y-6">
              {/* Notice Banner for Coming Soon courses with setup */}
              {isComingSoon && hasSetup && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3 text-xs leading-relaxed">
                  <span className="text-lg shrink-0">⏳</span>
                  <div>
                    <span className="font-bold block">Preview Mode: Course Under Active Preparation</span>
                    <span>
                      This course is currently in progress. You can review the complete outline and module descriptions below. Enrollment will open once all lectures are finalized!
                    </span>
                  </div>
                </div>
              )}

              {/* Course Header Overview */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#2B4788] uppercase tracking-wider">
                      {courseData?.category_id?.name || 'Accredited Track'}
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className="text-xs font-mono text-slate-500">
                      {courseData?.modules?.length || 0} Modules • {courseData?.unitsCount || 0} Lessons
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                    {courseData?.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
                    {courseData?.description || 'Hands-on curriculum engineered for real-world enterprise applications.'}
                  </p>
                </div>

                {/* Admission Investment Pill */}
                <div className="shrink-0 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-right md:min-w-[180px]">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                    Investment
                  </span>
                  <div className="flex items-baseline justify-end gap-2 mt-0.5">
                    <span className="text-xl sm:text-2xl font-black text-slate-900">
                      {finalPrice > 0 ? `₹${finalPrice.toLocaleString()}` : 'Free'}
                    </span>
                    {hasDiscount && (
                      <span className="text-xs text-slate-400 line-through">
                        ₹{regularPrice.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 block mt-1">
                    {courseData?.validity_days ? `${courseData.validity_days} Days Access` : 'Full Access'}
                  </span>
                </div>
              </div>

              {/* Syllabus Layout: Split Modules & Gated Unit Inspector */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Modules Accordion (7 cols) */}
                <div className="lg:col-span-7 space-y-3">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Curriculum Modules ({courseData?.modules?.length || 0})
                  </h3>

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
                          className="p-3.5 sm:p-4 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-colors select-none"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0">
                              {mIdx + 1}
                            </span>
                            <div className="truncate">
                              <h4 className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                                {mod.title || `Module ${mIdx + 1}`}
                              </h4>
                              {mod.description && (
                                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {mod.description}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 ml-3">
                            <span className="text-[10px] font-mono font-bold text-slate-400">
                              {unitCount} units
                            </span>
                            <span className={`text-slate-400 text-xs transform transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>
                              ▼
                            </span>
                          </div>
                        </div>

                        {/* Units Inside Module */}
                        {isExpanded && (
                          <div className="p-3 bg-slate-50/70 border-t border-slate-100 space-y-1.5">
                            {mod.units?.map((unit: any, uIdx: number) => {
                              const isSelected = selectedUnit?.id === unit.id;

                              return (
                                <div
                                  key={unit.id || uIdx}
                                  onClick={() => setSelectedUnit(unit)}
                                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                    isSelected 
                                      ? 'bg-white border-[#2B4788] shadow-sm text-slate-900 font-bold' 
                                      : 'bg-white/80 border-slate-200 hover:border-slate-300 text-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 truncate">
                                    <span className="text-sm">
                                      {unit.type === 'VIDEO' ? '🎬' : unit.type === 'NOTES' ? '📑' : '📝'}
                                    </span>
                                    <span className="truncate">
                                      {uIdx + 1}. {unit.title}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0 ml-2">
                                    <span className="text-[10px] font-mono text-slate-400">
                                      {unit.duration_minutes || 10}m
                                    </span>
                                    <span className="text-xs text-amber-500 font-bold" title="Content Locked - Enroll to Access">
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

                {/* Right: Gated Content Inspector (5 cols) */}
                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sticky top-4">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 mb-3">
                    Lesson Inspector
                  </h3>

                  {selectedUnit ? (
                    <div className="space-y-4">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-mono font-bold uppercase mb-1.5">
                          {selectedUnit.type} LECTURE
                        </span>
                        <h4 className="text-base font-extrabold text-slate-900 leading-snug">
                          {selectedUnit.title}
                        </h4>
                        <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                          {selectedUnit.description || 'Essential theory, regulatory frameworks, and practical operational execution.'}
                        </p>
                      </div>

                      {/* Content Paywall Card */}
                      <div className="p-4 rounded-xl bg-white border border-amber-200 shadow-sm text-center space-y-3">
                        <div className="w-12 h-12 mx-auto rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center text-xl">
                          🔒
                        </div>
                        <div>
                          <h5 className="text-xs font-bold text-slate-900">
                            Learning Content Gated
                          </h5>
                          <p className="text-[11px] text-slate-500 mt-1 leading-normal">
                            Full video streaming, interactive case files, and downloadable templates are reserved for enrolled students.
                          </p>
                        </div>

                        {!isComingSoon && (
                          <button
                            type="button"
                            onClick={handleEnrollNow}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#FF6B35] hover:bg-[#e85a26] text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer"
                          >
                            Enroll to Unlock Access →
                          </button>
                        )}
                        {isComingSoon && (
                          <div className="text-[11px] font-mono text-amber-700 bg-amber-50 py-1.5 px-3 rounded-lg border border-amber-200">
                            Enrollment opens upon launch
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-xs text-slate-400">
                      Select any lesson from the outline to inspect details.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Bottom Bar */}
        <div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-slate-300 hover:border-slate-400 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>

          {!isComingSoon && (
            <button
              type="button"
              onClick={handleEnrollNow}
              className="px-7 py-2.5 rounded-xl bg-gradient-to-r from-[#2B4788] to-[#1E3494] hover:opacity-95 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer"
            >
              Proceed to Enrollment ({finalPrice > 0 ? `₹${finalPrice.toLocaleString()}` : 'Free'}) →
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PublicCoursePreviewModal;
