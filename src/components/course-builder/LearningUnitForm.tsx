"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { LearningUnit, LearningUnitType, VideoContentData } from '@/types/course';
import { useCharacterStore } from '@/store/useCharacterStore';
import { createLearningUnit, updateLearningUnit, uploadDocument, getAssessmentTemplates, getAssessmentTemplateById } from '@/services/adminApi';
import { QuillEditor } from '@/components/common/QuillEditor';
import { Modal } from '@/components/common/Modal';
import { Button } from '@/components/common/Button';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:5001';

interface LearningUnitFormProps {
  moduleId: string | null;
  initialData?: Partial<LearningUnit>;
  availableUnits?: { id: string; title: string }[]; // Used for prerequisite dropdown
  onSave?: (data: Partial<LearningUnit>) => void;
}

/**
 * Resolves a stored relative path or full URL to a playable streaming URL
 * by prefixing BACKEND_URL when relative (e.g., /api/admin/documents/:id -> http://localhost:5001/api/admin/documents/:id)
 */
export const getFullVideoUrl = (pathOrUrl?: string): string => {
  if (!pathOrUrl) return '';
  let trimmed = pathOrUrl.trim();
  if (!trimmed) return '';
  // Clean up any accidental 'undefined' prefix
  if (trimmed.startsWith('undefined')) {
    trimmed = trimmed.replace(/^undefined/, '');
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${BACKEND_URL}${cleanPath}`;
};

/**
 * Normalizes any video path / URL to a migration-safe relative path
 * (e.g. extracts document ID and returns /api/admin/documents/:id)
 * Never hardcodes domain/port into MongoDB.
 */
export const toRelativeVideoPath = (urlOrPath?: string): string => {
  if (!urlOrPath) return '';
  let trimmed = urlOrPath.trim();
  if (trimmed.startsWith('undefined')) {
    trimmed = trimmed.replace(/^undefined/, '');
  }
  const match = trimmed.match(/([0-9a-fA-F]{24})/);
  if (match) {
    return `/api/admin/documents/${match[1]}`;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.pathname;
    } catch {
      return trimmed;
    }
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
};

export const SUBMISSION_FILE_PRESETS = [
  { label: 'PDF (.pdf)', key: 'PDF' },
  { label: 'Word (.doc, .docx)', key: 'DOCX' },
  { label: 'ZIP / RAR (.zip, .rar)', key: 'ZIP' },
  { label: 'Images (.png, .jpg)', key: 'IMAGES' },
  { label: 'Spreadsheet (.xlsx, .csv)', key: 'EXCEL' },
  { label: 'Code / Text (.txt, .json)', key: 'CODE' },
  { label: 'Any Format (*)', key: 'ANY' },
];

export const formatFileSize = (bytes?: number): string => {
  if (!bytes || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(1)} ${units[unitIndex]}`;
};

export const LearningUnitForm: React.FC<LearningUnitFormProps> = ({ moduleId, initialData, availableUnits = [], onSave }) => {
  const triggerCharacter = useCharacterStore((state) => state.triggerCharacter);

  const videoFileInputRef = useRef<HTMLInputElement>(null);
  const assignmentFileInputRef = useRef<HTMLInputElement>(null);

  const [unitId, setUnitId] = useState<string>(initialData?.id || '');
  const [activeType, setActiveType] = useState<LearningUnitType>(initialData?.type || LearningUnitType.VIDEO);
  const [title, setTitle] = useState(initialData?.title || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [prerequisiteId, setPrerequisiteId] = useState(initialData?.prerequisite_unit_id || '');
  
  // Video Source configuration: 'vdocipher' (DRM Protected) vs 'direct_upload' (Cloud Storage)
  const initialVData = initialData?.content_data as any;
  const initialSource = initialVData?.video_source_type || (initialVData?.direct_video_url ? 'direct_upload' : 'vdocipher');
  const [videoSourceType, setVideoSourceType] = useState<'vdocipher' | 'direct_upload'>(initialSource);
  const [vdoCipherId, setVdoCipherId] = useState(initialVData?.vdo_cipher_id || '');
  const [directVideoUrl, setDirectVideoUrl] = useState(initialVData?.direct_video_url ? getFullVideoUrl(initialVData.direct_video_url) : '');
  const [videoDocId, setVideoDocId] = useState(initialVData?.document_id || '');
  const [videoFileName, setVideoFileName] = useState(initialVData?.original_file_name || '');
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  // Notes state
  const [notesContent, setNotesContent] = useState((initialData?.content_data as any)?.rich_text_content || '');

  // Assignment state
  const initialAData = (initialData?.content_data as any) || {};
  const [assignmentInstructions, setAssignmentInstructions] = useState(initialAData?.instructions || '');
  const [assignmentFileUrl, setAssignmentFileUrl] = useState(initialAData?.file_attachment_url ? getFullVideoUrl(initialAData.file_attachment_url) : '');
  const [assignmentDocId, setAssignmentDocId] = useState(initialAData?.document_id || '');
  const [assignmentFileName, setAssignmentFileName] = useState(initialAData?.original_file_name || '');
  const [assignmentFileSize, setAssignmentFileSize] = useState<number | undefined>(initialAData?.file_size);
  const [assignmentAllowedTypes, setAssignmentAllowedTypes] = useState<string[]>(
    Array.isArray(initialAData?.allowed_file_types) && initialAData.allowed_file_types.length > 0
      ? initialAData.allowed_file_types
      : ['PDF', 'DOCX', 'ZIP']
  );
  const [assignmentMaxScore, setAssignmentMaxScore] = useState<number>(
    typeof initialAData?.max_score === 'number' ? initialAData.max_score : 100
  );
  const [assignmentPassingScore, setAssignmentPassingScore] = useState<number>(
    typeof initialAData?.passing_score === 'number' ? initialAData.passing_score : 50
  );
  const [isUploadingAssignmentFile, setIsUploadingAssignmentFile] = useState(false);
  const [assignmentUploadProgress, setAssignmentUploadProgress] = useState<string | null>(null);

  // Assessment state & Paginated/Searchable Dropdown
  const initialAssData = (initialData?.content_data as any) || {};
  const [assessmentId, setAssessmentId] = useState<string>(initialAssData?.assessment_id || '');
  const [assessmentPassingScore, setAssessmentPassingScore] = useState<number>(
    typeof initialAssData?.passing_score === 'number' ? initialAssData.passing_score : 70
  );
  const [availableTemplates, setAvailableTemplates] = useState<any[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
  const [selectedTemplateDetails, setSelectedTemplateDetails] = useState<any | null>(null);

  // Paginated Assessment Template Dropdown state
  const [isTemplateDropdownOpen, setIsTemplateDropdownOpen] = useState(false);
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateSectionFilter, setTemplateSectionFilter] = useState<'ALL' | 'QUIZ' | 'SURVEY'>('ALL');
  const [templatePage, setTemplatePage] = useState(1);
  const [templateTotalPages, setTemplateTotalPages] = useState(1);
  const [templateTotalCount, setTemplateTotalCount] = useState(0);

  const templateDropdownRef = useRef<HTMLDivElement>(null);
  const templateSearchInputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (templateDropdownRef.current && !templateDropdownRef.current.contains(event.target as Node)) {
        setIsTemplateDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto focus search input when dropdown opens
  useEffect(() => {
    if (isTemplateDropdownOpen) {
      setTimeout(() => {
        templateSearchInputRef.current?.focus();
      }, 50);
    }
  }, [isTemplateDropdownOpen]);

  // Fetch paginated & filtered assessment templates
  const fetchAssessmentTemplates = useCallback(async (page: number, search: string, type: string) => {
    try {
      setIsLoadingTemplates(true);
      const queryParts: string[] = [`page=${page}`, `limit=6`];
      if (search.trim()) {
        queryParts.push(`search=${encodeURIComponent(search.trim())}`);
      }
      if (type && type !== 'ALL') {
        queryParts.push(`type=${encodeURIComponent(type)}`);
      }
      const res = await getAssessmentTemplates(`?${queryParts.join('&')}`);
      if (res.success && Array.isArray(res.data)) {
        setAvailableTemplates(res.data);
        if (res.meta) {
          setTemplateTotalPages(res.meta.totalPages || 1);
          setTemplateTotalCount(res.meta.total || res.data.length);
        } else {
          setTemplateTotalPages(1);
          setTemplateTotalCount(res.data.length);
        }
      }
    } catch (err) {
      console.error('Failed to load assessment templates', err);
    } finally {
      setIsLoadingTemplates(false);
    }
  }, []);

  // Debounced search and filter effect
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAssessmentTemplates(templatePage, templateSearch, templateSectionFilter);
    }, 200);
    return () => clearTimeout(timer);
  }, [templatePage, templateSearch, templateSectionFilter, fetchAssessmentTemplates]);

  // Update selected template details when template ID or template list changes
  useEffect(() => {
    if (!assessmentId) {
      setSelectedTemplateDetails(null);
      return;
    }
    const found = availableTemplates.find(t => (t._id || t.id) === assessmentId);
    if (found) {
      setSelectedTemplateDetails(found);
    } else {
      getAssessmentTemplateById(assessmentId).then(res => {
        if (res.success && res.data) {
          setSelectedTemplateDetails(res.data);
        }
      }).catch(err => console.error('Error fetching template details:', err));
    }
  }, [assessmentId, availableTemplates]);

  // Synchronize internal state when switching between different units in curriculum tree
  useEffect(() => {
    if (initialData) {
      setUnitId(initialData.id || '');
      setTitle(initialData.title || '');
      setDescription(initialData.description || '');
      setActiveType(initialData.type || LearningUnitType.VIDEO);
      setPrerequisiteId(initialData.prerequisite_unit_id || '');
      
      const vData = initialData.content_data as any;
      const detectedSource = vData?.video_source_type || (vData?.direct_video_url ? 'direct_upload' : 'vdocipher');
      setVideoSourceType(detectedSource);
      setVdoCipherId(vData?.vdo_cipher_id || '');
      setDirectVideoUrl(vData?.direct_video_url ? getFullVideoUrl(vData.direct_video_url) : '');
      setVideoDocId(vData?.document_id || '');
      setVideoFileName(vData?.original_file_name || '');
      setNotesContent(vData?.rich_text_content || '');

      // Assignment synchronization
      setAssignmentInstructions(vData?.instructions || '');
      setAssignmentFileUrl(vData?.file_attachment_url ? getFullVideoUrl(vData.file_attachment_url) : '');
      setAssignmentDocId(vData?.document_id || '');
      setAssignmentFileName(vData?.original_file_name || '');
      setAssignmentFileSize(vData?.file_size);
      setAssignmentAllowedTypes(
        Array.isArray(vData?.allowed_file_types) && vData.allowed_file_types.length > 0
          ? vData.allowed_file_types
          : ['PDF', 'DOCX', 'ZIP']
      );
      setAssignmentMaxScore(typeof vData?.max_score === 'number' ? vData.max_score : 100);
      setAssignmentPassingScore(typeof vData?.passing_score === 'number' ? vData.passing_score : 50);

      // Assessment synchronization
      setAssessmentId(vData?.assessment_id || '');
      if (typeof vData?.passing_score === 'number') {
        setAssessmentPassingScore(vData.passing_score);
      }
    }
  }, [
    initialData?.id, 
    initialData?.title, 
    initialData?.description,
    initialData?.type, 
    initialData?.prerequisite_unit_id, 
    (initialData?.content_data as any)?.vdo_cipher_id,
    (initialData?.content_data as any)?.direct_video_url,
    (initialData?.content_data as any)?.video_source_type,
    (initialData?.content_data as any)?.rich_text_content,
    (initialData?.content_data as any)?.instructions,
    (initialData?.content_data as any)?.file_attachment_url,
    (initialData?.content_data as any)?.original_file_name,
    (initialData?.content_data as any)?.allowed_file_types,
    (initialData?.content_data as any)?.max_score,
    (initialData?.content_data as any)?.passing_score,
    (initialData?.content_data as any)?.assessment_id
  ]);

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit: 500MB
    if (file.size > 500 * 1024 * 1024) {
      setModalState({
        isOpen: true,
        type: 'error',
        title: 'Video Too Large',
        description: 'File size exceeds 500MB. For large multi-hour recordings, please use VdoCipher DRM streaming.'
      });
      return;
    }

    setIsUploadingVideo(true);
    setUploadProgress(`Uploading ${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB)...`);

    try {
      const res = await uploadDocument(file);
      if (res.success && res.data) {
        const doc = res.data;
        const fullStreamUrl = `${BACKEND_URL}/api/admin/documents/${doc._id}`;
        setDirectVideoUrl(fullStreamUrl);
        setVideoDocId(doc._id || '');
        setVideoFileName(doc.original_name || file.name);
        setUploadProgress(null);
        triggerCharacter('celebrating', 'Video successfully uploaded and ready to stream!');
      } else {
        throw new Error('Upload response did not return valid file data.');
      }
    } catch (err: any) {
      console.error('Failed to upload video:', err);
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to upload video file.';
      setModalState({
        isOpen: true,
        type: 'error',
        title: 'Upload Failed',
        description: errMsg
      });
      setUploadProgress(null);
    } finally {
      setIsUploadingVideo(false);
      e.target.value = '';
    }
  };

  const handleAssignmentFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit: 100MB
    if (file.size > 100 * 1024 * 1024) {
      setModalState({
        isOpen: true,
        type: 'error',
        title: 'File Too Large',
        description: 'Assignment resource files must be under 100MB.'
      });
      return;
    }

    setIsUploadingAssignmentFile(true);
    setAssignmentUploadProgress(`Uploading ${file.name} (${formatFileSize(file.size)})...`);

    try {
      const res = await uploadDocument(file);
      if (res.success && res.data) {
        const doc = res.data;
        const fullStreamUrl = `${BACKEND_URL}/api/admin/documents/${doc._id}`;
        setAssignmentFileUrl(fullStreamUrl);
        setAssignmentDocId(doc._id || '');
        setAssignmentFileName(doc.original_name || file.name);
        setAssignmentFileSize(doc.size_bytes || file.size);
        setAssignmentUploadProgress(null);
        triggerCharacter('celebrating', 'Assignment resource file successfully attached!');
      } else {
        throw new Error('Upload response did not return valid file data.');
      }
    } catch (err: any) {
      console.error('Failed to upload assignment file:', err);
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to upload assignment file.';
      setModalState({
        isOpen: true,
        type: 'error',
        title: 'Upload Failed',
        description: errMsg
      });
      setAssignmentUploadProgress(null);
    } finally {
      setIsUploadingAssignmentFile(false);
      e.target.value = '';
    }
  };

  const toggleAllowedType = (key: string) => {
    setAssignmentAllowedTypes(prev => {
      if (key === 'ANY') {
        return prev.includes('ANY') ? ['PDF', 'DOCX'] : ['ANY'];
      }
      const filtered = prev.filter(k => k !== 'ANY');
      if (filtered.includes(key)) {
        const next = filtered.filter(k => k !== key);
        return next.length === 0 ? ['PDF'] : next;
      } else {
        return [...filtered, key];
      }
    });
  };

  const handleTypeChange = (type: LearningUnitType) => {
    setActiveType(type);
    if (type === LearningUnitType.VIDEO) {
      triggerCharacter('thinking', 'Select between VdoCipher DRM protection or direct Cloud Video Upload.');
    } else if (type === LearningUnitType.NOTES) {
      triggerCharacter('helper', 'Use the rich Quill editor to break down complex topics, add headings, lists, and code blocks.');
    } else if (type === LearningUnitType.ASSIGNMENT) {
      triggerCharacter('celebrating', 'Assignments let students submit files and project work for evaluation.');
    } else if (type === LearningUnitType.ASSESSMENT) {
      triggerCharacter('helper', 'Attach a graded Quiz or Survey template from your Assessment bank.');
    } else {
      triggerCharacter('celebrating', 'Interactive elements increase student engagement greatly!');
    }
  };

  const handlePrerequisiteFocus = () => {
    triggerCharacter('helper', 'Combine prerequisite locks with Drip days for total curriculum control.');
  };

  const [isLoading, setIsLoading] = useState(false);

  // Modal notification state for success and errors
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    type: 'success' | 'error' | 'warning';
    title: string;
    description: string;
    details?: string;
  }>({
    isOpen: false,
    type: 'success',
    title: '',
    description: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!moduleId || moduleId.startsWith('mod-')) {
      setModalState({
        isOpen: true,
        type: 'warning',
        title: 'Save Parent Module First',
        description: 'Please save the parent Module to the database before adding and saving Learning Units under it.'
      });
      triggerCharacter('helper', 'Please save the parent Module first before adding Learning Units!');
      return;
    }

    if (!title.trim()) {
      setModalState({
        isOpen: true,
        type: 'error',
        title: 'Unit Title Required',
        description: 'Please provide a title for this learning unit.'
      });
      return;
    }

    if (activeType === LearningUnitType.VIDEO) {
      if (videoSourceType === 'vdocipher' && !vdoCipherId.trim()) {
        setModalState({
          isOpen: true,
          type: 'error',
          title: 'VdoCipher Video ID Required',
          description: 'Please provide a valid 32-character VdoCipher Video ID for DRM video streaming.'
        });
        return;
      }
      if (videoSourceType === 'direct_upload' && !directVideoUrl.trim()) {
        setModalState({
          isOpen: true,
          type: 'error',
          title: 'Direct Video Required',
          description: 'Please upload a video file or provide a direct cloud video URL before saving.'
        });
        return;
      }
    } else if (activeType === LearningUnitType.ASSIGNMENT) {
      const cleanInstructions = assignmentInstructions.replace(/<[^>]*>/g, '').trim();
      if (!cleanInstructions && !assignmentFileUrl.trim()) {
        setModalState({
          isOpen: true,
          type: 'error',
          title: 'Assignment Content Required',
          description: 'Please provide task instructions (Content To Do) or attach a reference/template file for students before saving.'
        });
        return;
      }
    } else if (activeType === LearningUnitType.ASSESSMENT) {
      if (!assessmentId) {
        setModalState({
          isOpen: true,
          type: 'error',
          title: 'Assessment Template Required',
          description: 'Please select an assessment template from the dropdown before saving this learning unit.'
        });
        return;
      }
    }

    setIsLoading(true);

    try {
      let contentPayload: any = {};
      if (activeType === LearningUnitType.VIDEO) {
        if (videoSourceType === 'vdocipher') {
          contentPayload = {
            video_source_type: 'vdocipher',
            vdo_cipher_id: vdoCipherId.trim()
          };
        } else {
          contentPayload = {
            video_source_type: 'direct_upload',
            direct_video_url: toRelativeVideoPath(directVideoUrl),
            document_id: videoDocId || undefined,
            original_file_name: videoFileName || undefined
          };
        }
      } else if (activeType === LearningUnitType.NOTES) {
        contentPayload = { rich_text_content: notesContent };
      } else if (activeType === LearningUnitType.ASSIGNMENT) {
        contentPayload = {
          instructions: assignmentInstructions,
          file_attachment_url: toRelativeVideoPath(assignmentFileUrl),
          document_id: assignmentDocId || undefined,
          original_file_name: assignmentFileName || undefined,
          file_size: assignmentFileSize || undefined,
          allowed_file_types: assignmentAllowedTypes,
          max_score: Number(assignmentMaxScore) || 100,
          passing_score: Number(assignmentPassingScore) || 50
        };
      } else if (activeType === LearningUnitType.ASSESSMENT) {
        contentPayload = {
          assessment_id: assessmentId,
          passing_score: Number(assessmentPassingScore) || 50
        };
      } else {
        contentPayload = initialData?.content_data || {};
      }

      const payload: Partial<LearningUnit> = {
        title: title.trim(),
        description: description || '',
        type: activeType,
        prerequisite_unit_id: prerequisiteId || null,
        module_id: moduleId,
        content_data: contentPayload,
        order_index: initialData?.order_index || 0
      };

      let savedUnit;
      const effectiveId = unitId || initialData?.id;
      if (effectiveId && !effectiveId.startsWith('unit-')) {
        savedUnit = await updateLearningUnit(effectiveId, payload);
      } else {
        savedUnit = await createLearningUnit(payload);
      }

      const returnedUnit = (savedUnit?.data as any) || savedUnit;
      const returnedId = returnedUnit?._id || returnedUnit?.id || effectiveId || '';
      if (returnedId) {
        setUnitId(returnedId);
      }

      setModalState({
        isOpen: true,
        type: 'success',
        title: 'Learning Unit Saved Successfully!',
        description: `Unit "${title.trim()}" has been saved and patched to the module curriculum.`,
        details: activeType === LearningUnitType.VIDEO
          ? (videoSourceType === 'vdocipher'
              ? `VdoCipher DRM Video ID: ${vdoCipherId.trim()}`
              : `Cloud Storage Video: ${videoFileName || 'Direct MP4/WebM URL'}`)
          : activeType === LearningUnitType.NOTES
          ? `Lecture Notes: ${notesContent ? 'Rich HTML Content Stored' : 'Empty Draft'}`
          : activeType === LearningUnitType.ASSIGNMENT
          ? `Assignment Task: ${assignmentFileName ? `Resource File (${assignmentFileName}) attached` : 'Instructions Configured'}`
          : activeType === LearningUnitType.ASSESSMENT
          ? `Assessment: ${selectedTemplateDetails?.title || 'Template Linked'} (${assessmentPassingScore}% Passing Threshold)`
          : `Unit Type: ${activeType}`
      });

      triggerCharacter('celebrating', 'Learning Unit successfully saved!');

      if (onSave) {
        onSave({
          ...payload,
          id: returnedId,
          content_data: returnedUnit?.content_data || contentPayload
        });
      }
    } catch (error: any) {
      console.error('Failed to save learning unit:', error);
      const errorMsg = error?.response?.data?.message || error?.message || 'Failed to save learning unit. Please check your connection and required inputs.';
      setModalState({
        isOpen: true,
        type: 'error',
        title: 'Failed to Save Learning Unit',
        description: errorMsg
      });
      triggerCharacter('helper', 'Failed to save learning unit. Check your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass = "w-full px-4 py-2.5 rounded-lg border focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all";
  const labelClass = "block text-sm font-semibold mb-1.5 opacity-90";

  return (
    <form onSubmit={handleSubmit} className="space-y-8" style={{ color: 'var(--color-text-primary)' }}>
      {/* 4-Tier Type Selector */}
      <div>
        <label className={labelClass}>Unit Type</label>
        <div className="flex flex-wrap gap-2 p-1 rounded-xl border bg-black/5 dark:bg-white/5" style={{ borderColor: 'var(--glass-border)' }}>
          {Object.values(LearningUnitType).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => handleTypeChange(type)}
              className={`flex-1 min-w-[120px] px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                activeType === type 
                  ? 'bg-[var(--color-bg-elevated)] shadow-sm border border-[var(--glass-border)] text-indigo-500' 
                  : 'opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className={labelClass}>Unit Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
            style={{ backgroundColor: 'var(--color-bg-elevated)', borderColor: 'var(--glass-border)' }}
            placeholder="e.g. Setting Up Your Environment"
            required
          />
        </div>

        <div>
          <label className={labelClass}>Progression Lock (Prerequisite)</label>
          <select
            value={prerequisiteId}
            onChange={(e) => setPrerequisiteId(e.target.value)}
            onFocus={handlePrerequisiteFocus}
            className={inputClass}
            style={{ backgroundColor: 'var(--color-bg-elevated)', borderColor: 'var(--glass-border)' }}
          >
            <option value="">-- None (Unlocked) --</option>
            {availableUnits.map(unit => (
              <option key={unit.id} value={unit.id}>{unit.title}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── UNIT DESCRIPTION (QUILL RICH TEXT EDITOR - OPTIONAL) ── */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <label className={labelClass}>Unit Description & Student Instructions</label>
            <span className="text-[10px] font-mono text-slate-400 font-normal">(Optional)</span>
          </div>
          <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-500 font-bold border border-indigo-500/20 whitespace-nowrap shrink-0 self-start sm:self-auto">
            Quill Rich HTML
          </span>
        </div>
        <p className="text-xs opacity-70 mb-2 leading-relaxed">
          Provide contextual overview, lesson guidelines, and helpful tips displayed directly to the student.
        </p>
        <QuillEditor
          value={description}
          onChange={(html) => setDescription(html)}
          placeholder="Write unit objectives, summary, lesson instructions, and recommended reading for the student..."
          minHeight="180px"
        />
      </div>

      {/* Dynamic Content Rendering */}
      <div className="pt-6 border-t" style={{ borderColor: 'var(--glass-border)' }}>
        <h3 className="text-lg font-bold mb-4">Content Configuration</h3>
        
        {activeType === LearningUnitType.VIDEO && (
          <div className="space-y-5 animate-in fade-in duration-300">
            {/* Delivery Mode Selector */}
            <div>
              <label className={labelClass}>Video Delivery Mode</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Mode 1: VdoCipher DRM */}
                <div
                  onClick={() => setVideoSourceType('vdocipher')}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex items-start gap-3.5 ${
                    videoSourceType === 'vdocipher'
                      ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/20 shadow-sm ring-1 ring-indigo-500/20'
                      : 'border-[var(--glass-border)] bg-[var(--color-bg-elevated)] hover:border-slate-300 opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-lg shrink-0 font-bold border border-indigo-500/20">
                    🔒
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-indigo-700 dark:text-indigo-400">VdoCipher (DRM Stream)</span>
                      {videoSourceType === 'vdocipher' && (
                        <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
                      )}
                    </div>
                    <p className="text-xs opacity-75 mt-0.5 leading-relaxed">
                      Forensic dynamic watermarking & screen-record prevention (ideal for core paid lectures).
                    </p>
                  </div>
                </div>

                {/* Mode 2: Direct Cloud Upload */}
                <div
                  onClick={() => setVideoSourceType('direct_upload')}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex items-start gap-3.5 ${
                    videoSourceType === 'direct_upload'
                      ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-sm ring-1 ring-emerald-500/20'
                      : 'border-[var(--glass-border)] bg-[var(--color-bg-elevated)] hover:border-slate-300 opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-lg shrink-0 font-bold border border-emerald-500/20">
                    ☁️
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-emerald-700 dark:text-emerald-400">Direct Cloud Upload</span>
                      {videoSourceType === 'direct_upload' && (
                        <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                      )}
                    </div>
                    <p className="text-xs opacity-75 mt-0.5 leading-relaxed">
                      Upload orientation trailers, syllabus intro, or preview videos directly to Cloudflare R2.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Mode 1 Fields: VdoCipher ID */}
            {videoSourceType === 'vdocipher' && (
              <div className="p-4 rounded-xl border border-indigo-500/20 bg-indigo-500/5 space-y-2 animate-in fade-in duration-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 font-mono">
                    VdoCipher Video ID
                  </label>
                  <span className="text-[10px] font-mono opacity-60">32-character hex string</span>
                </div>
                <input
                  type="text"
                  value={vdoCipherId}
                  onChange={(e) => setVdoCipherId(e.target.value)}
                  className={inputClass}
                  style={{ backgroundColor: 'var(--color-bg-elevated)', borderColor: 'var(--glass-border)' }}
                  placeholder="e.g. 5a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p"
                />
                <p className="text-xs opacity-60">
                  Paste the unique 32-character encrypted video ID from your VdoCipher enterprise dashboard.
                </p>
              </div>
            )}

            {/* Mode 2 Fields: Cloud Video File Upload & URL */}
            {videoSourceType === 'direct_upload' && (
              <div className="p-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 space-y-4 animate-in fade-in duration-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400 font-mono">
                    Cloud Video File (.mp4, .webm, .mov)
                  </label>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-500/20">
                    Max 500 MB
                  </span>
                </div>

                {/* Upload Action Row */}
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={videoFileInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/mkv"
                    onChange={handleVideoFileChange}
                    disabled={isUploadingVideo}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="brand"
                    size="sm"
                    disabled={isUploadingVideo}
                    isLoading={isUploadingVideo}
                    onClick={() => videoFileInputRef.current?.click()}
                    leftIcon={
                      <svg className="w-4 h-4 text-white shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                    }
                  >
                    {directVideoUrl ? 'Replace Video File' : 'Upload Video to Cloud'}
                  </Button>

                  {isUploadingVideo && (
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 shadow-sm">
                      <div className="w-4 h-4 border-2 border-emerald-500/30 border-t-emerald-600 rounded-full animate-spin shrink-0" />
                      <span>{uploadProgress || 'Uploading to Cloudflare R2...'}</span>
                    </div>
                  )}

                  {!isUploadingVideo && videoFileName && (
                    <div className="flex items-center gap-2 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 shadow-sm font-semibold">
                      <span className="text-sm">🎬</span>
                      <span className="truncate max-w-xs">{videoFileName}</span>
                    </div>
                  )}
                </div>

                {/* External Video Stream / CDN URL (Optional) */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Or External Video URL / CDN Stream <span className="font-normal opacity-60">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={directVideoUrl.includes('/api/admin/documents/') ? '' : directVideoUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDirectVideoUrl(val);
                      if (val && !videoFileName) setVideoFileName('External Video Stream');
                    }}
                    className={inputClass}
                    style={{ backgroundColor: 'var(--color-bg-elevated)', borderColor: 'var(--glass-border)' }}
                    placeholder="e.g. https://cdn.example.com/videos/lesson.mp4"
                  />
                </div>

                {/* In-Editor Live Video Player Preview */}
                {directVideoUrl && (
                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <span>▶️</span>
                        <span>Video Player Preview</span>
                      </p>
                      {videoFileName && (
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 truncate max-w-xs">
                          {videoFileName}
                        </span>
                      )}
                    </div>
                    <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-md bg-black max-w-md aspect-video">
                      <video
                        src={getFullVideoUrl(directVideoUrl)}
                        controls
                        className="w-full h-full object-contain"
                        preload="metadata"
                      >
                        Your browser does not support the video tag.
                      </video>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeType === LearningUnitType.NOTES && (
          <div className="animate-in fade-in duration-300">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className={labelClass}>Rich Text Lecture Notes</label>
              <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-500 font-bold border border-indigo-500/20 whitespace-nowrap shrink-0">
                Quill Rich HTML
              </span>
            </div>
            <QuillEditor
              value={notesContent}
              onChange={(html) => setNotesContent(html)}
              placeholder="Draft comprehensive lecture notes, key takeaways, diagrams, references, and formatted content..."
              minHeight="240px"
            />
          </div>
        )}

        {activeType === LearningUnitType.ASSIGNMENT && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Task Instructions & Deliverables (Content To Do) */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <label className={labelClass}>Task Instructions & Deliverables (Content To Do)</label>
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">*Required</span>
                </div>
                <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-500 font-bold border border-indigo-500/20 whitespace-nowrap shrink-0">
                  Quill Rich HTML
                </span>
              </div>
              <p className="text-xs opacity-70 mb-2 leading-relaxed">
                Describe the assignment goals, step-by-step requirements, submission deliverables, and grading rubric.
              </p>
              <QuillEditor
                value={assignmentInstructions}
                onChange={(html) => setAssignmentInstructions(html)}
                placeholder="Write detailed problem statements, step-by-step instructions, submission checklist, and evaluation criteria..."
                minHeight="200px"
              />
            </div>

            {/* Reference / Brief File Attachment */}
            <div className="p-5 rounded-xl border border-amber-500/20 bg-amber-500/5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400 font-mono">
                    Assignment Resource / Brief File Attachment
                  </label>
                  <p className="text-xs opacity-75 mt-0.5">
                    Optional starter project code, dataset, case study, or instructions document for students to download.
                  </p>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold border border-amber-500/20">
                  Max 100 MB
                </span>
              </div>

              {/* Upload Action Button & Attached File Card */}
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={assignmentFileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.zip,.rar,.xlsx,.xls,.csv,.txt,.png,.jpg,.jpeg"
                  onChange={handleAssignmentFileChange}
                  disabled={isUploadingAssignmentFile}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="brand"
                  size="sm"
                  disabled={isUploadingAssignmentFile}
                  isLoading={isUploadingAssignmentFile}
                  onClick={() => assignmentFileInputRef.current?.click()}
                  leftIcon={
                    <svg className="w-4 h-4 text-white shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                  }
                >
                  {assignmentFileUrl ? 'Replace Resource File' : 'Upload Resource File'}
                </Button>

                {isUploadingAssignmentFile && (
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 shadow-sm">
                    <div className="w-4 h-4 border-2 border-amber-500/30 border-t-amber-600 rounded-full animate-spin shrink-0" />
                    <span>{assignmentUploadProgress || 'Uploading file to Cloudflare R2...'}</span>
                  </div>
                )}

                {!isUploadingAssignmentFile && assignmentFileUrl && (
                  <div className="flex items-center gap-3 bg-white dark:bg-slate-800 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 shadow-sm">
                    <span className="text-base">📎</span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate max-w-xs">
                        {assignmentFileName || 'Attached Resource'}
                      </span>
                      {assignmentFileSize ? (
                        <span className="text-[10px] text-slate-500 font-mono">
                          {formatFileSize(assignmentFileSize)}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2 ml-2">
                      <a
                        href={getFullVideoUrl(assignmentFileUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                      >
                        Preview ↗
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setAssignmentFileUrl('');
                          setAssignmentDocId('');
                          setAssignmentFileName('');
                          setAssignmentFileSize(undefined);
                        }}
                        className="px-2 py-1 text-[11px] font-semibold text-rose-500 hover:text-rose-700 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Allowed Submission File Formats */}
            <div className="p-5 rounded-xl border bg-black/5 dark:bg-white/5 space-y-3" style={{ borderColor: 'var(--glass-border)' }}>
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider font-mono">
                  Allowed Student Submission Formats
                </label>
                <span className="text-[11px] opacity-70">
                  Selected: {assignmentAllowedTypes.join(', ')}
                </span>
              </div>
              <p className="text-xs opacity-75 leading-relaxed">
                Choose the permitted file formats students can submit for this assignment:
              </p>
              <div className="flex flex-wrap gap-2">
                {SUBMISSION_FILE_PRESETS.map((preset) => {
                  const isSelected = assignmentAllowedTypes.includes(preset.key);
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => toggleAllowedType(preset.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm scale-105'
                          : 'bg-[var(--color-bg-elevated)] border-[var(--glass-border)] opacity-70 hover:opacity-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Grading & Passing Score */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Maximum Score</label>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  value={assignmentMaxScore}
                  onChange={(e) => setAssignmentMaxScore(Math.max(1, parseInt(e.target.value) || 100))}
                  className={inputClass}
                  style={{ backgroundColor: 'var(--color-bg-elevated)', borderColor: 'var(--glass-border)' }}
                />
                <p className="text-[11px] opacity-60 mt-1">Total points achievable for this assignment.</p>
              </div>
              <div>
                <label className={labelClass}>Passing Score</label>
                <input
                  type="number"
                  min="0"
                  max={assignmentMaxScore}
                  value={assignmentPassingScore}
                  onChange={(e) => setAssignmentPassingScore(Math.max(0, parseInt(e.target.value) || 50))}
                  className={inputClass}
                  style={{ backgroundColor: 'var(--color-bg-elevated)', borderColor: 'var(--glass-border)' }}
                />
                <p className="text-[11px] opacity-60 mt-1">Minimum score required for completion lock progression.</p>
              </div>
            </div>
          </div>
        )}

        {activeType === LearningUnitType.ASSESSMENT && (
          <div className="space-y-5 animate-in fade-in duration-300">
            {/* Header / Selection row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <label className={labelClass}>Select Assessment Template</label>
                <p className="text-xs opacity-70">
                  Connect a quiz or survey from your global template bank to evaluate student comprehension.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                href="/admin/assessment-templates/template-form"
                target="_blank"
                leftIcon={<span className="text-xs">➕</span>}
              >
                Create New Template ↗
              </Button>
            </div>

            {/* Paginated & Searchable Assessment Template Dropdown */}
            <div className="relative" ref={templateDropdownRef}>
              {/* Dropdown Trigger Box */}
              <div
                onClick={() => {
                  if (selectedTemplateDetails?.is_locked && !!assessmentId) return;
                  setIsTemplateDropdownOpen(prev => !prev);
                }}
                className={`${inputClass} flex items-center justify-between cursor-pointer transition-all select-none ${
                  selectedTemplateDetails?.is_locked && !!assessmentId
                    ? 'opacity-80 cursor-not-allowed bg-amber-500/5 border-amber-500/30'
                    : 'hover:border-indigo-500/50'
                }`}
                style={{ backgroundColor: 'var(--color-bg-elevated)', borderColor: 'var(--glass-border)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {selectedTemplateDetails ? (
                    <>
                      <span className="text-base shrink-0">📝</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {selectedTemplateDetails.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase border border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 shrink-0">
                        {selectedTemplateDetails.type || 'QUIZ'}
                      </span>
                      {selectedTemplateDetails.is_locked && (
                        <span className="text-xs shrink-0 text-amber-500" title="Locked: active students enrolled">
                          🔒
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="opacity-50 text-sm">-- Choose an Assessment Template --</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                  {assessmentId && !(selectedTemplateDetails?.is_locked && !!assessmentId) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAssessmentId('');
                        setSelectedTemplateDetails(null);
                      }}
                      className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs transition-colors"
                      title="Clear selection"
                    >
                      ✕
                    </button>
                  )}
                  <svg
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isTemplateDropdownOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>

              {selectedTemplateDetails?.is_locked && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1.5 flex items-center gap-1 font-semibold">
                  <span>🔒</span>
                  <span>This template is linked to an enrolled/active student course. Selection cannot be swapped to preserve evaluation integrity.</span>
                </p>
              )}

              {/* Popover Dropdown with Search, Section Filter Chips, and Pagination */}
              {isTemplateDropdownOpen && (
                <div
                  className="absolute z-50 w-full mt-2 rounded-2xl shadow-2xl border overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
                  style={{
                    backgroundColor: 'var(--color-bg-surface)',
                    borderColor: 'var(--glass-border)'
                  }}
                >
                  {/* Sticky Search & Section Filter Bar */}
                  <div className="p-3 border-b space-y-2.5 bg-black/5 dark:bg-white/5" style={{ borderColor: 'var(--glass-border)' }}>
                    <div className="relative">
                      <svg
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      <input
                        ref={templateSearchInputRef}
                        type="text"
                        value={templateSearch}
                        onChange={(e) => {
                          setTemplateSearch(e.target.value);
                          setTemplatePage(1);
                        }}
                        placeholder="Search assessment templates by name..."
                        className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border focus:ring-2 focus:ring-indigo-500/50 outline-none"
                        style={{ backgroundColor: 'var(--color-bg-elevated)', borderColor: 'var(--glass-border)' }}
                      />
                      {templateSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setTemplateSearch('');
                            setTemplatePage(1);
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs p-1"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {/* Multiple Section / Category Filter Chips */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold mr-1">
                        Section:
                      </span>
                      {[
                        { key: 'ALL', label: 'All Templates' },
                        { key: 'QUIZ', label: 'Quizzes (QUIZ)' },
                        { key: 'SURVEY', label: 'Surveys (SURVEY)' }
                      ].map((sec) => (
                        <button
                          key={sec.key}
                          type="button"
                          onClick={() => {
                            setTemplateSectionFilter(sec.key as any);
                            setTemplatePage(1);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all border cursor-pointer ${
                            templateSectionFilter === sec.key
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                              : 'bg-black/5 dark:bg-white/5 border-transparent text-slate-600 dark:text-slate-300 hover:bg-black/10 dark:hover:bg-white/10'
                          }`}
                        >
                          {sec.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Template Results List */}
                  <div className="max-h-64 overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
                    {/* Clear selection option */}
                    <div
                      onClick={() => {
                        setAssessmentId('');
                        setSelectedTemplateDetails(null);
                        setIsTemplateDropdownOpen(false);
                      }}
                      className="px-4 py-2.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer flex items-center gap-2 transition-colors border-b"
                      style={{ borderColor: 'var(--glass-border)' }}
                    >
                      <span>✕</span>
                      <span>-- None (Unlink Assessment Template) --</span>
                    </div>

                    {isLoadingTemplates ? (
                      <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
                        <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        <span>Searching assessment templates...</span>
                      </div>
                    ) : availableTemplates.length === 0 ? (
                      <div className="py-8 text-center text-xs opacity-60">
                        No assessment templates found matching your search.
                      </div>
                    ) : (
                      availableTemplates.map((tpl: any) => {
                        const tId = tpl._id || tpl.id;
                        const isSelected = assessmentId === tId;
                        const isLocked = !!tpl.is_locked;

                        return (
                          <div
                            key={tId}
                            onClick={() => {
                              setAssessmentId(tId);
                              setSelectedTemplateDetails(tpl);
                              if (typeof tpl.passing_score === 'number') {
                                setAssessmentPassingScore(tpl.passing_score);
                              }
                              setIsTemplateDropdownOpen(false);
                            }}
                            className={`px-4 py-3 cursor-pointer transition-colors flex items-center justify-between gap-3 text-xs ${
                              isSelected
                                ? 'bg-indigo-500/10 dark:bg-indigo-500/20 font-bold'
                                : 'hover:bg-black/5 dark:hover:bg-white/5'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {tpl.title}
                                </span>
                                {isLocked && (
                                  <span className="text-[10px] font-mono text-amber-500 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20">
                                    🔒 Locked
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 text-[11px] opacity-60 font-mono">
                                <span>{tpl.duration_minutes ? `${tpl.duration_minutes}m` : 'Unlimited'}</span>
                                <span>•</span>
                                <span>Passing: {tpl.passing_score ?? 70}%</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase border border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                                {tpl.type || 'QUIZ'}
                              </span>
                              {isSelected && (
                                <span className="text-emerald-500 font-bold text-sm">✓</span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Pagination Footer */}
                  <div
                    className="p-3 border-t flex items-center justify-between text-xs bg-black/5 dark:bg-white/5"
                    style={{ borderColor: 'var(--glass-border)' }}
                  >
                    <span className="text-slate-500 font-medium">
                      Page {templatePage} of {templateTotalPages} ({templateTotalCount} templates)
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={templatePage <= 1 || isLoadingTemplates}
                        onClick={() => setTemplatePage(p => Math.max(1, p - 1))}
                        className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border disabled:opacity-30 disabled:cursor-not-allowed hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        style={{ borderColor: 'var(--glass-border)' }}
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={templatePage >= templateTotalPages || isLoadingTemplates}
                        onClick={() => setTemplatePage(p => Math.min(templateTotalPages, p + 1))}
                        className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border disabled:opacity-30 disabled:cursor-not-allowed hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        style={{ borderColor: 'var(--glass-border)' }}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Selected Template Details Card */}
            {selectedTemplateDetails && (
              <div className="p-4 rounded-xl border space-y-3" style={{ backgroundColor: 'var(--color-bg-surface)', borderColor: 'var(--glass-border)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">📝</span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {selectedTemplateDetails.title}
                      </h4>
                      <p className="text-xs opacity-70 line-clamp-1">
                        {selectedTemplateDetails.description || 'No description provided.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase border border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                      {selectedTemplateDetails.type || 'QUIZ'}
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      href={`/admin/assessment-templates/${assessmentId}/builder`}
                      target="_blank"
                      leftIcon={<span className="text-xs">{selectedTemplateDetails.is_locked ? '👁️' : '✏️'}</span>}
                    >
                      {selectedTemplateDetails.is_locked ? 'View Questions (Locked)' : 'Edit Questions ↗'}
                    </Button>
                  </div>
                </div>

                {/* Lock banner if enrolled students exist */}
                {selectedTemplateDetails.is_locked && (
                  <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                    <span className="text-sm shrink-0">🔒</span>
                    <div className="leading-relaxed">
                      <strong className="font-bold">Evaluation Locked: </strong>
                      Students have already enrolled in or purchased this course. Question definitions, options, and scoring are locked to protect student records and grades.
                    </div>
                  </div>
                )}

                {/* Metadata pills */}
                <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-700 dark:text-slate-300 font-medium">
                  <div>
                    <span className="opacity-60">Duration: </span>
                    <strong className="font-mono">{selectedTemplateDetails.duration_minutes ? `${selectedTemplateDetails.duration_minutes} mins` : 'Unlimited'}</strong>
                  </div>
                  <div>
                    <span className="opacity-60">Passing Threshold: </span>
                    <strong className="font-mono text-emerald-600 dark:text-emerald-400">{selectedTemplateDetails.passing_percentage ?? 70}%</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Passing Score Threshold Setting */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelClass}>Passing Score Threshold (%)</label>
                <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  {assessmentPassingScore}%
                </span>
              </div>
              <input
                type="number"
                min="0"
                max="100"
                value={assessmentPassingScore}
                onChange={(e) => setAssessmentPassingScore(Math.min(100, Math.max(0, parseInt(e.target.value) || 0)))}
                className={inputClass}
                style={{ backgroundColor: 'var(--color-bg-elevated)', borderColor: 'var(--glass-border)' }}
                placeholder="e.g. 70"
              />
              <p className="text-[11px] opacity-60 mt-1">
                Percentage score required for students to pass this assessment and unlock downstream progression.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="pt-6 flex justify-end">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isLoading}
          isLoading={isLoading}
          className="shadow-lg shadow-[#FF6B35]/20"
        >
          Save Learning Unit
        </Button>
      </div>

      {/* ── REUSABLE MODAL FEEDBACK ── */}
      <Modal
        isOpen={modalState.isOpen}
        onClose={() => setModalState(prev => ({ ...prev, isOpen: false }))}
        title={modalState.title}
        type={modalState.type}
        description={modalState.description}
        primaryAction={{
          label: modalState.type === 'error' ? 'Dismiss' : 'Continue Editing ➔',
          onClick: () => setModalState(prev => ({ ...prev, isOpen: false })),
          variant: modalState.type === 'error' ? 'secondary' : 'primary'
        }}
      >
        {modalState.details && (
          <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono text-slate-600 dark:text-slate-300">
            {modalState.details}
          </div>
        )}
      </Modal>
    </form>
  );
};
