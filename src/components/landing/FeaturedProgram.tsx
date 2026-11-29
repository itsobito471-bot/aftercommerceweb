'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import leaderImg from '@/assets/images/leader-featured.png';
import { getFeaturedPublicCourse, getStudentProgress } from '@/services/userApi';

export default function FeaturedProgram() {
  const sectionRef = useRef<HTMLElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [featuredCourse, setFeaturedCourse] = useState<any | null>(null);
  const [isEnrolled, setIsEnrolled] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [completedUnitsCount, setCompletedUnitsCount] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;

    async function loadFeatured() {
      try {
        const [res, progressRes] = await Promise.all([
          getFeaturedPublicCourse(),
          getStudentProgress().catch(() => null)
        ]);

        if (isMounted && res.success && res.data) {
          setFeaturedCourse(res.data);
          const fCourseId = String(res.data._id || '');
          let enrolled = Boolean(res.data.is_enrolled);
          let completed = Boolean(res.data.is_completed);
          let progress = res.data.progress || 0;
          let compNodes = res.data.completed_nodes || 0;

          if (progressRes && progressRes.success && Array.isArray(progressRes.enrollments)) {
            const matched = progressRes.enrollments.find((e: any) => {
              const eCourseId = String(e.course?._id || e.course?.id || e.course_id || '');
              return eCourseId === fCourseId && ['ACTIVE', 'COMPLETED'].includes(e.status);
            });

            if (matched) {
              enrolled = true;
              if (matched.status === 'COMPLETED' || matched.progress >= 100 || matched.is_completed) {
                completed = true;
              }
              progress = matched.progress ?? progress;
              compNodes = matched.completedNodes ?? compNodes;
            }
          }

          if (completed || progress >= 100) {
            completed = true;
            progress = 100;
          }

          setIsEnrolled(enrolled);
          setIsCompleted(completed);
          setProgressPercent(progress);
          setCompletedUnitsCount(compNodes);
        }
      } catch (err) {
        console.warn('Failed to load featured course:', err);
      }
    }

    loadFeatured();

    const observer = new IntersectionObserver(
      ([entry]) => {
        // Bi-directional visibility: triggers true when scrolling into view, false when scrolling away
        setIsVisible(entry.isIntersecting);
      },
      { 
        threshold: 0.15,
        rootMargin: '0px 0px -50px 0px'
      }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => {
      isMounted = false;
      observer.disconnect();
    };
  }, []);

  const title = featuredCourse?.title || 'Leadership in Tech 101';
  const description = featuredCourse?.description?.replace(/<[^>]+>/g, '').trim() ||
    'Elevating tech talents into visionary leaders through innovative training and real-world experience.';
  const categoryName = typeof featuredCourse?.category_id === 'object'
    ? (featuredCourse?.category_id?.name || 'COMMERCE CAREER TRACK')
    : 'FEATURED PROGRAM';
  const nodesCount = featuredCourse?.unitsCount || featuredCourse?.modulesCount || 8;
  const duration = featuredCourse?.validity_days ? `${featuredCourse.validity_days} Days Access` : '120 mins';
  const courseId = featuredCourse?._id || null;

  return (
    <>
      <section ref={sectionRef} className="relative w-full py-10 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div 
            className={`relative rounded-3xl overflow-hidden shadow-[0_25px_60px_rgba(24,56,171,0.28)] border border-blue-400/35 p-6 sm:p-10 lg:p-14 flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-12 transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-12 scale-[0.98]'
            }`}
            style={{
              background: 'radial-gradient(circle at 18% 18%, #2b57f0 0%, #1e44cc 35%, #1838ab 70%, #102476 100%)'
            }}
          >
            {/* Subtle Ambient Backing Glow & Precision Grid Flare */}
            <div className="absolute top-0 right-0 w-96 h-96 bg-blue-400/25 rounded-full filter blur-3xl pointer-events-none animate-pulse-slow" />
            <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#FF6B35]/20 rounded-full filter blur-3xl pointer-events-none animate-pulse-glow" />
            
            {/* Subtle Grid Corner Accents */}
            <div className="absolute top-4 left-4 w-3 h-3 border-t border-l border-white/20 pointer-events-none" />
            <div className="absolute top-4 right-4 w-3 h-3 border-t border-r border-white/20 pointer-events-none" />
            <div className="absolute bottom-4 left-4 w-3 h-3 border-b border-l border-white/20 pointer-events-none" />
            <div className="absolute bottom-4 right-4 w-3 h-3 border-b border-r border-white/20 pointer-events-none" />

            {/* Left Column: Information & Actions */}
            <div className="relative z-10 flex-1 max-w-2xl">
              {/* Top Badge with Staggered Entrance */}
              {isCompleted ? (
                <div 
                  className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-emerald-500/25 to-teal-500/25 border border-emerald-400/50 backdrop-blur-md text-emerald-200 font-mono text-[11px] font-bold uppercase tracking-wider mb-4 sm:mb-6 shadow-[0_0_15px_rgba(16,185,129,0.25)] transition-all duration-700 delay-100 ${
                    isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
                  <span>🏆 EXPEDITION MASTERED • 100% COMPLETED</span>
                </div>
              ) : isEnrolled ? (
                <div 
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 backdrop-blur-sm text-emerald-200 font-mono text-[11px] font-bold uppercase tracking-wider mb-4 sm:mb-6 transition-all duration-700 delay-100 ${
                    isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>ACTIVE EXPEDITION • {progressPercent}% MASTERED</span>
                </div>
              ) : (
                <div 
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-sm text-white font-mono text-[11px] font-bold uppercase tracking-wider mb-4 sm:mb-6 transition-all duration-700 delay-100 ${
                    isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#FF6B35] animate-pulse" />
                  <span>{categoryName}</span>
                </div>
              )}

              {/* Title with Staggered Entrance */}
              <h2 
                className={`text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-[1.12] font-['Poppins',sans-serif] transition-all duration-700 delay-200 line-clamp-2 ${
                  isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                }`}
              >
                {title}
              </h2>

              {/* Subtitle with Staggered Entrance */}
              <p 
                className={`mt-4 sm:mt-5 text-sm sm:text-base text-blue-100/90 leading-relaxed max-w-xl font-normal transition-all duration-700 delay-300 line-clamp-3 ${
                  isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                }`}
              >
                {description}
              </p>

              {/* Completion / Progress Visual Box */}
              {isCompleted ? (
                <div 
                  className={`mt-5 p-4 rounded-2xl bg-white/10 border border-emerald-400/40 backdrop-blur-md flex items-center justify-between gap-4 max-w-xl shadow-[0_8px_20px_rgba(16,185,129,0.15)] transition-all duration-700 delay-350 ${
                    isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/25 border border-emerald-400/40 flex items-center justify-center text-emerald-300 text-lg font-bold shrink-0">
                      ✓
                    </div>
                    <div>
                      <div className="text-xs font-mono font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
                        <span>Course Completed & Verified</span>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span className="text-emerald-200">100% Mastered</span>
                      </div>
                      <div className="text-xs text-blue-100/90 font-medium mt-0.5">
                        All {nodesCount} units mastered • Official Certificate of Completion issued
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 hidden sm:block">
                    <span className="px-2.5 py-1 rounded-lg font-mono text-xs font-extrabold bg-emerald-500/20 border border-emerald-400/30 text-emerald-300">
                      {nodesCount}/{nodesCount} Units
                    </span>
                  </div>
                </div>
              ) : isEnrolled ? (
                <div 
                  className={`mt-5 p-3.5 rounded-2xl bg-white/10 border border-blue-300/30 backdrop-blur-md max-w-xl transition-all duration-700 delay-350 ${
                    isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono font-bold text-blue-100 mb-1.5">
                    <span>Active Progression</span>
                    <span className="text-emerald-300 font-extrabold">{progressPercent}% Mastered ({completedUnitsCount}/{nodesCount} Units)</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-700" 
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              ) : null}

              {/* Action Buttons with Staggered Entrance */}
              <div 
                className={`mt-7 sm:mt-8 flex flex-wrap items-center gap-3 sm:gap-4 transition-all duration-700 delay-400 ${
                  isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                }`}
              >
                {isCompleted ? (
                  <>
                    <Link
                      href={`/learn/${courseId}`}
                      className="relative overflow-hidden group inline-flex items-center justify-center gap-2 px-7 sm:px-8 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-bold text-sm shadow-[0_8px_25px_rgba(16,185,129,0.35)] hover:shadow-[0_10px_30px_rgba(16,185,129,0.5)] transition-all transform hover:-translate-y-0.5 hover:scale-105 active:scale-95 cursor-pointer"
                    >
                      <div className="absolute inset-0 bg-white/20 animate-shine-sweep pointer-events-none" />
                      <span>Review Course Curriculum</span>
                      <span className="font-bold transition-transform group-hover:translate-x-1">→</span>
                    </Link>

                    <Link
                      href="/dashboard?tab=profile"
                      className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-semibold text-sm border border-amber-400/40 hover:border-amber-400/60 transition-all backdrop-blur-sm cursor-pointer"
                    >
                      <span>View Certificate 📜</span>
                    </Link>

                    {courseId && (
                      <Link
                        href={`/courses/${courseId}/preview`}
                        className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/25 hover:border-white/40 transition-all backdrop-blur-sm cursor-pointer"
                      >
                        <span>View syllabus</span>
                      </Link>
                    )}
                  </>
                ) : isEnrolled ? (
                  <>
                    <Link
                      href={`/learn/${courseId}`}
                      className="relative overflow-hidden group inline-flex items-center justify-center gap-2 px-7 sm:px-8 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-bold text-sm shadow-[0_8px_25px_rgba(16,185,129,0.35)] hover:shadow-[0_10px_30px_rgba(16,185,129,0.5)] transition-all transform hover:-translate-y-0.5 hover:scale-105 active:scale-95 cursor-pointer"
                    >
                      <div className="absolute inset-0 bg-white/20 animate-shine-sweep pointer-events-none" />
                      <span>Continue Expedition</span>
                      <span className="font-bold transition-transform group-hover:translate-x-1">→</span>
                    </Link>

                    {courseId ? (
                      <Link
                        href={`/courses/${courseId}/preview`}
                        className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/25 hover:border-white/40 transition-all backdrop-blur-sm cursor-pointer"
                      >
                        <span>View syllabus</span>
                      </Link>
                    ) : (
                      <Link
                        href="/courses"
                        className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/25 hover:border-white/40 transition-all backdrop-blur-sm cursor-pointer"
                      >
                        <span>View catalog</span>
                      </Link>
                    )}
                  </>
                ) : (
                  <>
                    <Link
                      href={courseId ? `/onboarding?courseId=${courseId}` : '/onboarding'}
                      className="relative overflow-hidden group inline-flex items-center justify-center gap-2 px-7 sm:px-8 py-3.5 rounded-xl bg-gradient-to-r from-[#FF7D47] to-[#FF6B35] hover:from-[#ff8c5a] hover:to-[#ff7642] text-white font-bold text-sm shadow-[0_8px_25px_rgba(255,107,53,0.35)] hover:shadow-[0_10px_30px_rgba(255,107,53,0.5)] transition-all transform hover:-translate-y-0.5 hover:scale-105 active:scale-95 cursor-pointer"
                    >
                      <div className="absolute inset-0 bg-white/20 animate-shine-sweep pointer-events-none" />
                      <span>Enroll now</span>
                      <span className="font-bold transition-transform group-hover:translate-x-1">→</span>
                    </Link>

                    {courseId ? (
                      <Link
                        href={`/courses/${courseId}/preview`}
                        className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/25 hover:border-white/40 transition-all backdrop-blur-sm cursor-pointer"
                      >
                        <span>View syllabus</span>
                      </Link>
                    ) : (
                      <Link
                        href="/courses"
                        className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/25 hover:border-white/40 transition-all backdrop-blur-sm cursor-pointer"
                      >
                        <span>View catalog</span>
                      </Link>
                    )}
                  </>
                )}
              </div>

              {/* Bottom Meta Badges with Staggered Entrance */}
              <div 
                className={`mt-8 sm:mt-10 pt-6 border-t border-white/15 flex flex-wrap items-center gap-3 sm:gap-4 font-mono text-xs text-blue-100/80 transition-all duration-700 delay-500 ${
                  isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5 text-blue-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M12 3v3m0 12v3m9-9h-3M6 12H3" />
                  </svg>
                  <span>{isCompleted ? `${nodesCount} units mastered` : `${nodesCount} units`}</span>
                </div>

                <span className="text-white/40">·</span>

                <div className="flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5 text-blue-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="9" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  <span>{isCompleted ? 'Full Lifetime Access' : duration}</span>
                </div>

                <span className="text-white/40">·</span>

                <span className={`px-2.5 py-0.5 rounded-md font-bold text-[10px] tracking-wider uppercase ${
                  isCompleted
                    ? 'bg-emerald-400/25 border border-emerald-400/40 text-emerald-200'
                    : 'bg-white/15 border border-white/20 text-white'
                }`}>
                  {isCompleted ? 'COMPLETED ✓' : (featuredCourse?.status === 'coming_soon' ? 'COMING SOON' : 'ACCREDITED')}
                </span>
              </div>
            </div>

            {/* Right Column: Hero Visual with Overlaid Floating Rating Pill */}
            <div 
              className={`relative z-10 w-full max-w-[340px] sm:max-w-[380px] lg:max-w-[420px] flex items-center justify-center transition-all duration-1000 delay-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isVisible ? 'opacity-100 translate-x-0 scale-100' : 'opacity-0 translate-x-10 scale-95'
              }`}
            >
              <div className="relative rounded-2xl overflow-hidden shadow-2xl border-2 border-white/20 bg-slate-900 group animate-float-slow hover:border-blue-300/60 transition-all duration-500">
                <img
                  src={featuredCourse?.featured_image_url || leaderImg.src}
                  alt={title}
                  className="w-full h-auto object-cover select-none transition-transform duration-700 group-hover:scale-105"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
