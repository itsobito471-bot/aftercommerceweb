"use client";

import React from 'react';
import Link from 'next/link';
import { Course } from '@/types/course';

interface CourseDataTableProps {
  courses: Course[];
  isLoading: boolean;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onToggleFeatured?: (course: Course) => void;
  onPreviewJourney?: (course: Course) => void;
}

export const CourseDataTable: React.FC<CourseDataTableProps> = ({ 
  courses, 
  isLoading, 
  page, 
  totalPages, 
  onPageChange,
  onToggleFeatured,
  onPreviewJourney
}) => {
  if (isLoading) {
    return (
      <div className="w-full h-80 flex items-center justify-center rounded-xl border" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--color-bg-surface)' }}>
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (!courses || courses.length === 0) {
    return (
      <div className="db-empty w-full p-16 flex flex-col items-center justify-center rounded-xl border" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--color-bg-surface)' }}>
        <svg className="w-20 h-20 opacity-20 mb-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
        </svg>
        <h3 className="text-xl font-bold tracking-tight" style={{ color: 'var(--color-text-primary)' }}>No courses found</h3>
        <p className="text-sm opacity-60 mt-2" style={{ color: 'var(--color-text-primary)' }}>Try adjusting your filters or create your first course.</p>
        <Link 
          href="/admin/courses/create"
          className="mt-6 px-6 py-2 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border transition-all font-semibold text-sm"
          style={{ borderColor: 'var(--glass-border)', color: 'var(--color-text-primary)' }}
        >
          Create New Course
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl shadow-sm overflow-hidden flex flex-col border" style={{ backgroundColor: 'var(--color-bg-surface)', borderColor: 'var(--glass-border)' }}>
      {/* Mobile & Tablet Card View (< 768px) */}
      <div className="md:hidden divide-y" style={{ borderColor: 'var(--glass-border)' }}>
        {courses.map((course) => {
          const courseId = course.id || (course as any)._id;
          const categoryDisplay =
            (typeof course.category_id === 'object' && course.category_id !== null ? (course.category_id as any).name : '') ||
            (course.category && !/^[0-9a-fA-F]{24}$/.test(course.category) ? course.category : '') ||
            'Uncategorized';
          const status = course.status || (course.is_published ? 'published' : 'in_progress');
          const hasEnrollments = Boolean(
            course.is_enrolled ||
              (course as any).is_locked ||
              Number((course as any).enrolled_count || 0) > 0
          );
          const regular = Number(course?.pricing?.regular_price ?? course?.price ?? 0);
          const discounted =
            course?.pricing?.discounted_price !== undefined && course?.pricing?.discounted_price !== null
              ? Number(course.pricing.discounted_price)
              : null;
          const isFree = course?.pricing?.is_free || regular === 0;

          return (
            <div key={courseId} className="p-4 sm:p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-bold text-base leading-snug" style={{ color: 'var(--color-text-primary)' }}>
                    {course.title}
                  </h3>
                  <p className="text-xs opacity-70 mt-0.5" style={{ color: 'var(--color-text-primary)' }}>
                    {categoryDisplay} • {course.validity_days || 0} days validity
                  </p>
                </div>
                <div className="text-sm font-mono font-bold shrink-0" style={{ color: 'var(--color-text-primary)' }}>
                  {isFree ? (
                    <span className="text-emerald-600 dark:text-emerald-400">Free</span>
                  ) : discounted !== null && discounted < regular ? (
                    <span>₹{discounted.toLocaleString()}</span>
                  ) : (
                    <span>₹{regular.toLocaleString()}</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {status === 'published' ? (
                  <span className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Published
                  </span>
                ) : status === 'coming_soon' ? (
                  <span className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    Coming Soon
                  </span>
                ) : status === 'paused' ? (
                  <span className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    Paused
                  </span>
                ) : (
                  <span className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    In Progress
                  </span>
                )}

                {hasEnrollments && (
                  <span className="px-2.5 py-1 rounded-md text-[11px] font-mono font-bold bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20 inline-flex items-center gap-1">
                    <span>🔒</span>
                    <span>Enrolled ({course.enrolled_count || 1})</span>
                  </span>
                )}

                {course.is_featured ? (
                  <button
                    type="button"
                    onClick={() => onToggleFeatured && onToggleFeatured(course)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 cursor-pointer"
                  >
                    <span>⭐</span>
                    <span>Spotlight</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleFeatured && onToggleFeatured(course)}
                    disabled={course.status !== 'published' && !course.is_published}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                      course.status === 'published' || course.is_published
                        ? 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer'
                        : 'border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <span>☆</span>
                    <span>Feature</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                {onPreviewJourney && (
                  <button
                    type="button"
                    onClick={() => onPreviewJourney(course)}
                    className="flex-1 py-2 px-3 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-semibold text-xs border border-indigo-500/20 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <span>🗺️</span>
                    <span>Preview Journey</span>
                  </button>
                )}
                <Link
                  href={`/admin/courses/create?id=${courseId}`}
                  className="flex-1 py-2 px-3 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 font-semibold text-xs border transition-colors flex items-center justify-center gap-1.5"
                  style={{ borderColor: 'var(--glass-border)', color: 'var(--color-text-primary)' }}
                >
                  <span>{hasEnrollments ? '🔒' : '✏️'}</span>
                  <span>{hasEnrollments ? 'View Structure' : 'Edit Course'}</span>
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table View (>= 768px) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b bg-black/5 dark:bg-white/5" style={{ borderColor: 'var(--glass-border)' }}>
              <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider opacity-60" style={{ color: 'var(--color-text-primary)' }}>Title</th>
              <th className="px-4 py-4 text-xs font-bold uppercase tracking-wider opacity-60" style={{ color: 'var(--color-text-primary)' }}>Category</th>
              <th className="px-4 py-4 text-xs font-bold uppercase tracking-wider opacity-60" style={{ color: 'var(--color-text-primary)' }}>Price</th>
              <th className="px-4 py-4 text-xs font-bold uppercase tracking-wider opacity-60" style={{ color: 'var(--color-text-primary)' }}>Status</th>
              <th className="px-4 py-4 text-xs font-bold uppercase tracking-wider opacity-60 text-center" style={{ color: 'var(--color-text-primary)' }}>Featured</th>
              <th className="px-4 py-4 text-xs font-bold uppercase tracking-wider opacity-60" style={{ color: 'var(--color-text-primary)' }}>Validity</th>
              <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider opacity-60 text-right" style={{ color: 'var(--color-text-primary)' }}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--glass-border)' }}>
            {courses.map(course => {
              const courseId = course.id || (course as any)._id; // Safe fallback for Mongoose
              const categoryDisplay = (typeof course.category_id === 'object' && course.category_id !== null ? (course.category_id as any).name : '')
                || (course.category && !/^[0-9a-fA-F]{24}$/.test(course.category) ? course.category : '')
                || 'Uncategorized';
              const hasEnrollments = Boolean(
                course.is_enrolled ||
                  (course as any).is_locked ||
                  Number((course as any).enrolled_count || 0) > 0
              );
              return (
                <tr key={courseId} className="transition-colors hover:bg-black/5 dark:hover:bg-white/5 group">
                  <td className="px-5 py-4 font-semibold max-w-[240px]" style={{ color: 'var(--color-text-primary)' }}>
                    <span className="line-clamp-2">{course.title}</span>
                  </td>
                  <td className="px-4 py-4 text-sm opacity-80 whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>{categoryDisplay}</td>
                  <td className="px-4 py-4 text-sm font-mono whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>
                    {(() => {
                      const regular = Number(course?.pricing?.regular_price ?? course?.price ?? 0);
                      const discounted = course?.pricing?.discounted_price !== undefined && course?.pricing?.discounted_price !== null
                        ? Number(course.pricing.discounted_price)
                        : null;
                      const isFree = course?.pricing?.is_free || regular === 0;

                      if (isFree) {
                        return <span className="font-bold text-emerald-600 dark:text-emerald-400">Free</span>;
                      }

                      if (discounted !== null && discounted < regular) {
                        const pct = Math.round(((regular - discounted) / regular) * 100);
                        return (
                          <div className="flex flex-col">
                            <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                              <span>₹{discounted.toLocaleString()}</span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 font-bold border border-emerald-500/20">
                                {pct}% OFF
                              </span>
                            </div>
                            <span className="text-xs line-through opacity-50">₹{regular.toLocaleString()}</span>
                          </div>
                        );
                      }

                      return <span className="font-bold">₹{regular.toLocaleString()}</span>;
                    })()}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {(() => {
                        const status = course.status || (course.is_published ? 'published' : 'in_progress');
                        if (status === 'published') {
                          return (
                            <span className="db-badge-green px-2.5 py-1 text-xs font-bold uppercase tracking-wide rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>Published</span>
                            </span>
                          );
                        }
                        if (status === 'coming_soon') {
                          return (
                            <span className="px-2.5 py-1 text-xs font-bold uppercase tracking-wide rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                              <span>Coming Soon</span>
                            </span>
                          );
                        }
                        if (status === 'paused') {
                          return (
                            <span className="px-2.5 py-1 text-xs font-bold uppercase tracking-wide rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              <span>Paused</span>
                            </span>
                          );
                        }
                        return (
                          <span className="db-badge-amber px-2.5 py-1 text-xs font-bold uppercase tracking-wide rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            <span>In Progress</span>
                          </span>
                        );
                      })()}
                      {hasEnrollments && (
                        <span 
                          className="px-2.5 py-1 rounded-md text-[11px] font-mono font-bold bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20 inline-flex items-center gap-1 shadow-2xs whitespace-nowrap" 
                          title="Active students are enrolled. Course curriculum structure is locked from destructive edits."
                        >
                          <span>🔒</span>
                          <span>Enrolled ({course.enrolled_count || 1})</span>
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-center whitespace-nowrap">
                    {course.is_featured ? (
                      <button
                        type="button"
                        onClick={() => onToggleFeatured && onToggleFeatured(course)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-all shadow-sm cursor-pointer"
                        title="Featured Spotlight Active • Click to Unset"
                      >
                        <span>⭐</span>
                        <span>Spotlight</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleFeatured && onToggleFeatured(course)}
                        disabled={course.status !== 'published' && !course.is_published}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                          course.status === 'published' || course.is_published
                            ? 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-amber-600 hover:border-amber-400 cursor-pointer hover:bg-amber-500/5'
                            : 'border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed'
                        }`}
                        title={course.status === 'published' || course.is_published ? "Set as Featured Spotlight" : "Publish course to enable featured status"}
                      >
                        <span className="opacity-70">☆</span>
                        <span>Feature</span>
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-4 text-sm opacity-80 whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>{course.validity_days || 0} days</td>
                  <td className="px-5 py-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      {onPreviewJourney && (
                        <button
                          type="button"
                          onClick={() => onPreviewJourney(course)}
                          className="inline-flex items-center justify-center p-2 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                          title="Preview Candidate Learning Journey"
                        >
                          <span className="text-base">🗺️</span>
                        </button>
                      )}
                      <Link 
                        href={`/admin/courses/create?id=${courseId}`}
                        className={`inline-flex items-center justify-center p-2 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 transition-colors opacity-80 group-hover:opacity-100 ${
                          hasEnrollments ? 'text-purple-600 dark:text-purple-400 bg-purple-500/10' : 'bg-indigo-500/10'
                        }`}
                        title={hasEnrollments ? "Course has enrolled students (Structure Locked)" : "Edit Course"}
                      >
                        {hasEnrollments ? (
                          <span className="text-base" title="Curriculum Structure Locked">🔒</span>
                        ) : (
                          <svg className="w-4 h-4 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                        )}
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="p-4 flex items-center justify-between border-t bg-black/5 dark:bg-white/5" style={{ borderColor: 'var(--glass-border)' }}>
          <span className="text-sm font-semibold opacity-70" style={{ color: 'var(--color-text-primary)' }}>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button 
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="px-4 py-2 text-sm font-semibold rounded-lg border disabled:opacity-30 disabled:cursor-not-allowed hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
              style={{ borderColor: 'var(--glass-border)', color: 'var(--color-text-primary)' }}
            >
              Previous
            </button>
            <button 
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="px-4 py-2 text-sm font-semibold rounded-lg border disabled:opacity-30 disabled:cursor-not-allowed hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
              style={{ borderColor: 'var(--glass-border)', color: 'var(--color-text-primary)' }}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
