"use client";

import React, { useState } from 'react';
import { CourseTreeSidebar } from '@/components/course-builder/CourseTreeSidebar';
import { CourseShellForm } from '@/components/course-builder/CourseShellForm';
import { ModuleForm } from '@/components/course-builder/ModuleForm';
import { LearningUnitForm } from '@/components/course-builder/LearningUnitForm';
import { Course, StructureMode, LearningUnitType, Module, LearningUnit, CourseStatus } from '@/types/course';
import { useSearchParams } from 'next/navigation';
import { getCourseTree } from '@/services/adminApi';
import { Button } from '@/components/common/Button';
import { CandidateJourneyPreview } from '@/components/courses/CandidateJourneyPreview';

export default function CourseBuilderOrchestrator() {
  const searchParams = useSearchParams();
  const courseIdParam = searchParams.get('id');

  // 1. Central Course Data State
  const [courseData, setCourseData] = useState<Course>({
    id: `course-${Date.now()}`,
    title: 'Untitled Course',
    category: '',
    price: 0,
    validity_days: 365,
    structure_mode: StructureMode.LINEAR,
    is_published: false,
    issues_certificate: false,
    is_certificate_enabled: false,
    modules: [],
  });

  const [isLoading, setIsLoading] = useState(!!courseIdParam);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Hydrate from Backend if ?id= exists
  React.useEffect(() => {
    if (!courseIdParam) return;

    const fetchTree = async () => {
      try {
        const response = await getCourseTree(courseIdParam);
        const data = response.data;
        if (data) {
          const isHex = (str?: string) => Boolean(str && /^[0-9a-fA-F]{24}$/.test(str));
          const catId = typeof data.category_id === 'object' && data.category_id !== null 
            ? (data.category_id._id || data.category_id.id || '') 
            : (isHex(data.category_id) ? data.category_id : (isHex(data.category) ? data.category : ''));

          const catName = typeof data.category_id === 'object' && data.category_id !== null 
            ? (data.category_id.name || '') 
            : (!isHex(data.category) && data.category ? data.category : '');

          const certVal = data.issues_certificate !== undefined 
            ? Boolean(data.issues_certificate) 
            : (data.is_certificate_enabled !== undefined ? Boolean(data.is_certificate_enabled) : false);

          const isLocked = Boolean(data.is_locked || data.is_enrolled || (data.enrolled_count && data.enrolled_count > 0));

          // Deep map _id to id for the frontend Course interface
          setCourseData({
            id: data._id,
            title: data.title,
            description: data.description || '',
            status: data.status || (data.is_published ? CourseStatus.PUBLISHED : CourseStatus.IN_PROGRESS),
            category: catName, 
            category_id: catId,
            price: data.pricing?.regular_price || 0,
            discounted_price: data.pricing?.discounted_price,
            price_history: data.price_history || [],
            validity_days: data.validity_days,
            structure_mode: data.structure_mode === 'flexible' ? StructureMode.FREE_FLEXIBLE : StructureMode.LINEAR,
            is_published: data.is_published,
            is_featured: Boolean(data.is_featured),
            issues_certificate: certVal,
            is_certificate_enabled: certVal,
            certificate_template_id: data.certificate_template_id || null,
            is_locked: isLocked,
            is_enrolled: Boolean(data.is_enrolled || isLocked),
            lock_reason: data.lock_reason || (isLocked ? 'Active students are enrolled. Course curriculum structure is locked.' : null),
            enrolled_count: data.enrolled_count || (isLocked ? 1 : 0),
            modules: (data.modules || []).map((m: any) => ({
              id: m._id || m.id,
              course_id: m.course_id,
              title: m.title || 'Untitled Module',
              description: m.description || '',
              order_index: m.order_index || 0,
              unlock_days: m.unlock_days || 0,
              units: (m.units || []).map((u: any) => ({
                id: u._id || u.id,
                module_id: typeof u.module_id === 'object' && u.module_id !== null ? (u.module_id._id || u.module_id.id) : (u.module_id || m._id),
                title: u.title || 'Untitled Unit',
                description: u.description || '',
                type: u.type as LearningUnitType,
                content_data: u.content_data || {},
                order_index: u.order_index || 0,
                prerequisite_unit_id: typeof u.prerequisite_unit_id === 'object' && u.prerequisite_unit_id !== null
                  ? (u.prerequisite_unit_id._id || u.prerequisite_unit_id.id)
                  : (u.prerequisite_unit_id || null)
              }))
            }))
          });
        }
      } catch (err) {
        console.error("Failed to load course tree:", err);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchTree();
  }, [courseIdParam]);

  // 2. Navigation / UI State
  const [activeView, setActiveView] = useState<'shell' | 'module' | 'unit'>('shell');
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [showCandidatePreview, setShowCandidatePreview] = useState(false);

  // 3. Tree Manipulation Handlers
  const handleAddModule = () => {
    if (courseData.is_locked) {
      alert("This course currently has enrolled students. Adding new modules is blocked to protect student learning records.");
      return;
    }
    const newModuleId = `mod-${Date.now()}`;
    const newModule: Module = {
      id: newModuleId,
      course_id: courseData.id,
      title: 'New Module',
      description: '',
      order_index: (courseData.modules?.length || 0) + 1,
      unlock_days: 0,
      units: []
    };
    
    setCourseData(prev => ({
      ...prev,
      modules: [...(prev.modules || []), newModule]
    }));
    
    // Auto-focus the newly created module
    setActiveView('module');
    setSelectedModuleId(newModuleId);
  };

  const handleAddUnit = (moduleId: string) => {
    if (courseData.is_locked) {
      alert("This course currently has enrolled students. Adding new learning units is blocked to protect student learning records.");
      return;
    }
    const newUnitId = `unit-${Date.now()}`;
    const newUnit: LearningUnit = {
      id: newUnitId,
      module_id: moduleId,
      title: 'New Unit',
      description: '',
      type: LearningUnitType.VIDEO,
      content_data: { vdo_cipher_id: '' }, // Polymorphic wrapper defaults to Video
      order_index: 1, 
    };

    setCourseData(prev => ({
      ...prev,
      modules: prev.modules?.map(m => {
        if (m.id === moduleId) {
          // Re-calculate order index dynamically for safety
          newUnit.order_index = (m.units?.length || 0) + 1;
          return {
            ...m,
            units: [...(m.units || []), newUnit]
          };
        }
        return m;
      })
    }));

    // Auto-focus the newly created unit
    setActiveView('unit');
    setSelectedModuleId(moduleId);
    setSelectedUnitId(newUnitId);
  };

  if (isLoading) {
    return (
      <div className="flex w-full h-[calc(100vh-4rem)] items-center justify-center bg-[var(--color-bg-base)]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
          <p className="text-sm font-semibold opacity-60">Loading Course Ecosystem...</p>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="flex w-full h-[calc(100vh-4rem)] overflow-hidden"
      style={{ backgroundColor: 'var(--color-bg-base)' }}
    >
      {/* Split Pane - Left (Curriculum Navigation) */}
      <CourseTreeSidebar 
        courseData={courseData}
        activeView={activeView}
        selectedModuleId={selectedModuleId}
        selectedUnitId={selectedUnitId}
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
        onSelectShell={() => setActiveView('shell')}
        onSelectModule={(id) => {
          setSelectedModuleId(id);
          setActiveView('module');
        }}
        onSelectUnit={(unitId, moduleId) => {
          setSelectedModuleId(moduleId);
          setSelectedUnitId(unitId);
          setActiveView('unit');
        }}
        onAddModule={handleAddModule}
        onAddUnit={handleAddUnit}
      />

      {/* Split Pane - Right (Dynamic Form Workspace) */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8 relative">
        {/* Top Builder Bar with Mobile Drawer Trigger & Candidate Preview CTA */}
        <div className="max-w-4xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all shadow-sm active:scale-95 shrink-0"
              style={{
                backgroundColor: 'var(--color-bg-surface)',
                borderColor: 'var(--glass-border)',
                color: 'var(--color-text-primary)'
              }}
            >
              <span>🧭</span>
              <span>Curriculum ({courseData.modules?.length || 0})</span>
            </button>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 hidden sm:inline">
              Course Builder
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline">•</span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[150px] sm:max-w-xs md:max-w-sm">
              {courseData.title || 'Untitled Course'}
            </span>
          </div>
          <Button
            variant="brand"
            size="sm"
            onClick={() => setShowCandidatePreview(true)}
            leftIcon={<span className="text-base">🗺️</span>}
            className="shrink-0 text-xs sm:text-sm"
          >
            <span className="hidden sm:inline">Preview Candidate Journey</span>
            <span className="sm:hidden">Preview Journey</span>
          </Button>
        </div>

        {courseData.is_locked && (
          <div className="max-w-4xl mx-auto mb-4 p-4 rounded-xl border border-purple-500/30 bg-purple-500/10 text-purple-900 dark:text-purple-200 flex items-start gap-3 shadow-xs">
            <span className="text-xl">🔒</span>
            <div className="text-xs sm:text-sm">
              <p className="font-bold">Curriculum Structure Locked</p>
              <p className="opacity-90 mt-0.5">
                Students are actively enrolled in this course ({courseData.enrolled_count || 1} enrolled). Adding or removing modules and learning units is blocked to preserve enrolled candidate progress telemetry and certificate validity.
              </p>
            </div>
          </div>
        )}

        <div 
          className="max-w-4xl mx-auto rounded-2xl p-4 sm:p-6 lg:p-8 xl:p-10 shadow-sm min-h-[600px] transition-all"
          style={{ 
            backgroundColor: 'var(--color-bg-surface)', 
            borderColor: 'var(--glass-border)', 
            borderWidth: '1px' 
          }}
        >
          {/* View: Course Shell Settings */}
          {activeView === 'shell' && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
              <h1 className="text-3xl font-bold tracking-tight mb-2" style={{ color: 'var(--color-text-primary)' }}>
                Course Settings
              </h1>
              <p className="text-sm opacity-60 mb-8" style={{ color: 'var(--color-text-primary)' }}>
                Configure global settings, pricing, and overarching category metadata here.
              </p>
              
              <CourseShellForm 
                initialData={courseData} 
                onSave={(data) => {
                  setCourseData(prev => ({ ...prev, ...data }));
                  if (data.id && (!courseIdParam || courseIdParam !== data.id)) {
                    const url = new URL(window.location.href);
                    url.searchParams.set('id', data.id);
                    window.history.replaceState({}, '', url.toString());
                  }
                }} 
              />
            </div>
          )}

          {/* View: Module Settings */}
          {activeView === 'module' && selectedModuleId && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
              <h1 className="text-3xl font-bold tracking-tight mb-2" style={{ color: 'var(--color-text-primary)' }}>
                Module Configuration
              </h1>
              <p className="text-sm opacity-60 mb-8" style={{ color: 'var(--color-text-primary)' }}>
                Setup module-level drip delays, structural gating, and general titles.
              </p>
              
              <ModuleForm 
                key={selectedModuleId}
                courseId={courseData.id}
                initialData={courseData.modules?.find(m => m.id === selectedModuleId)}
                onSave={(data) => {
                  setCourseData(prev => ({
                    ...prev,
                    modules: prev.modules?.map(m => m.id === selectedModuleId ? { ...m, ...data } : m)
                  }));
                  if (data.id && data.id !== selectedModuleId) {
                    setSelectedModuleId(data.id);
                  }
                }}
              />
            </div>
          )}

          {/* View: Learning Unit Settings */}
          {activeView === 'unit' && selectedUnitId && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both">
              <h1 className="text-3xl font-bold tracking-tight mb-2" style={{ color: 'var(--color-text-primary)' }}>
                Learning Unit Editor
              </h1>
              <p className="text-sm opacity-60 mb-8" style={{ color: 'var(--color-text-primary)' }}>
                Upload videos, draft rich-text notes, link assessments, and establish prerequisites.
              </p>
              
              <LearningUnitForm 
                key={selectedUnitId}
                moduleId={selectedModuleId}
                initialData={courseData.modules?.find(m => m.id === selectedModuleId)?.units?.find(u => u.id === selectedUnitId)}
                availableUnits={
                  courseData.modules
                    ?.flatMap(m => m.units || [])
                    .filter(u => u.id !== selectedUnitId)
                    .map(u => ({ id: u.id, title: u.title || 'Untitled Unit' })) || []
                }
                onSave={(data) => {
                  setCourseData(prev => ({
                    ...prev,
                    modules: prev.modules?.map(m => {
                      if (m.id === selectedModuleId) {
                        return {
                          ...m,
                          units: m.units?.map(u => u.id === selectedUnitId ? { ...u, ...data } : u)
                        };
                      }
                      return m;
                    })
                  }));
                  if (data.id && data.id !== selectedUnitId) {
                    setSelectedUnitId(data.id);
                  }
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Candidate Journey Preview Modal */}
      {showCandidatePreview && (
        <CandidateJourneyPreview
          course={courseData}
          isOpen={showCandidatePreview}
          onClose={() => setShowCandidatePreview(false)}
        />
      )}
    </div>
  );
}
