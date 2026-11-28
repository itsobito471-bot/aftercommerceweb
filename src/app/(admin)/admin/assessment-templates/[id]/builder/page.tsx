'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  getAssessmentTemplateById, 
  getTemplateFields, 
  syncTemplateFields 
} from '@/services/adminApi';
import { useCharacterStore } from '@/store/characterStore';
import { Button } from '@/components/common/Button';

interface OptionItem {
  id: string;
  text: string;
  isCorrect: boolean;
}

interface QuestionItem {
  _id?: string | null;
  input_type: 'MCQ' | 'CHECKBOX' | 'TEXT_SHORT';
  label: string;
  points: number;
  is_required: boolean;
  options_config: OptionItem[];
}

export default function QuestionBuilderPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const templateId = params.id;

  // Component State
  const [templateTitle, setTemplateTitle] = useState('Loading...');
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [lockReason, setLockReason] = useState<string | null>(null);
  
  // UI State
  const [isFetching, setIsFetching] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState('');

  // Mascot Guide
  const { setEmotion, speak } = useCharacterStore();

  // Helper to generate A, B, C based on index
  const generateOptionLetter = (index: number): string => {
    return String.fromCharCode(65 + index);
  };

  // Fetch Template details & questions
  useEffect(() => {
    async function loadTemplateData() {
      try {
        setIsFetching(true);
        
        // 1. Fetch template details (to show the title and check lock status)
        const templateRes = await getAssessmentTemplateById(templateId);
        if (templateRes.success && templateRes.data) {
          setTemplateTitle(templateRes.data.title || 'Assessment');
          if (templateRes.data.is_locked) {
            setIsLocked(true);
            setLockReason(templateRes.data.lock_reason);
          }
        }

        // 2. Fetch existing questions
        const fieldsRes = await getTemplateFields(templateId);
        if ((fieldsRes as any)?.is_locked) {
          setIsLocked(true);
          setLockReason((fieldsRes as any).lock_reason);
        }
        if (fieldsRes.success && fieldsRes.data && fieldsRes.data.length > 0) {
          setQuestions(fieldsRes.data);
        } else {
          // If empty, add a default MCQ question to start
          setQuestions([
            {
              _id: null,
              input_type: 'MCQ',
              label: '',
              points: 1,
              is_required: true,
              options_config: [
                { id: 'A', text: '', isCorrect: false },
                { id: 'B', text: '', isCorrect: false }
              ]
            }
          ]);
        }
      } catch (err) {
        console.error('Failed to load template data', err);
        speak('Error! Failed to retrieve assessment question fields.', 4000);
      } finally {
        setIsFetching(false);
      }
    }

    loadTemplateData();
  }, [templateId]);

  // Question manipulation
  const addQuestion = () => {
    const newQuestion: QuestionItem = {
      _id: null,
      input_type: 'MCQ',
      label: '',
      points: 1,
      is_required: true,
      options_config: [
        { id: 'A', text: '', isCorrect: false },
        { id: 'B', text: '', isCorrect: false }
      ]
    };
    setQuestions([...questions, newQuestion]);
  };

  const removeQuestion = (qIndex: number) => {
    const updated = questions.filter((_, idx) => idx !== qIndex);
    if (updated.length === 0) {
      setQuestions([
        {
          _id: null,
          input_type: 'MCQ',
          label: '',
          points: 1,
          is_required: true,
          options_config: [
            { id: 'A', text: '', isCorrect: false },
            { id: 'B', text: '', isCorrect: false }
          ]
        }
      ]);
    } else {
      setQuestions(updated);
    }
  };

  const updateQuestionField = (qIndex: number, field: keyof QuestionItem, value: any) => {
    const updated = [...questions];
    updated[qIndex] = {
      ...updated[qIndex],
      [field]: value
    };
    setQuestions(updated);
  };

  const handleTypeChange = (qIndex: number, newType: 'MCQ' | 'CHECKBOX' | 'TEXT_SHORT') => {
    const updated = [...questions];
    const currentQ = updated[qIndex];
    
    let options: OptionItem[] = [];
    if (newType === 'MCQ' || newType === 'CHECKBOX') {
      options = currentQ.options_config.length > 0 
        ? currentQ.options_config.map((opt, idx) => ({ ...opt, id: generateOptionLetter(idx) }))
        : [
            { id: 'A', text: '', isCorrect: false },
            { id: 'B', text: '', isCorrect: false }
          ];
    }
    
    updated[qIndex] = {
      ...currentQ,
      input_type: newType,
      options_config: options
    };
    setQuestions(updated);
  };

  // Option manipulation
  const addOption = (qIndex: number) => {
    const updated = [...questions];
    const currentQ = updated[qIndex];
    const optionsArray = [...currentQ.options_config];
    optionsArray.push({
      id: generateOptionLetter(optionsArray.length),
      text: '',
      isCorrect: false
    });
    
    updated[qIndex] = {
      ...currentQ,
      options_config: optionsArray
    };
    setQuestions(updated);
  };

  const removeOption = (qIndex: number, optIndex: number) => {
    const updated = [...questions];
    const currentQ = updated[qIndex];
    
    // Maintain at least two options for MCQ/CHECKBOX questions
    if (currentQ.options_config.length <= 2) return;

    const optionsArray = currentQ.options_config.filter((_, idx) => idx !== optIndex)
      .map((opt, idx) => ({ ...opt, id: generateOptionLetter(idx) }));

    updated[qIndex] = {
      ...currentQ,
      options_config: optionsArray
    };
    setQuestions(updated);
  };

  const updateOptionField = (qIndex: number, optIndex: number, field: keyof OptionItem, value: any) => {
    const updated = [...questions];
    const currentQ = updated[qIndex];
    const optionsArray = [...currentQ.options_config];
    
    if (field === 'isCorrect' && currentQ.input_type === 'MCQ') {
      // Single choice MCQ: uncheck all other options
      optionsArray.forEach((opt, idx) => {
        opt.isCorrect = idx === optIndex ? value : false;
      });
    } else {
      optionsArray[optIndex] = {
        ...optionsArray[optIndex],
        [field]: value
      };
    }

    updated[qIndex] = {
      ...currentQ,
      options_config: optionsArray
    };
    setQuestions(updated);
  };

  // Calculations
  const getTotalScore = () => {
    return questions.reduce((total, q) => total + Number(q.points || 0), 0);
  };

  // Form Validation
  const validateForm = (): boolean => {
    setValidationError('');
    
    for (let qIdx = 0; qIdx < questions.length; qIdx++) {
      const q = questions[qIdx];
      if (!q.label.trim()) {
        setValidationError(`Question ${qIdx + 1}: Question text cannot be empty.`);
        return false;
      }

      if (q.input_type === 'MCQ' || q.input_type === 'CHECKBOX') {
        if (q.options_config.length < 2) {
          setValidationError(`Question ${qIdx + 1}: Multiple choice questions must have at least 2 options.`);
          return false;
        }

        const hasEmptyOption = q.options_config.some(opt => !opt.text.trim());
        if (hasEmptyOption) {
          setValidationError(`Question ${qIdx + 1}: Option texts cannot be empty.`);
          return false;
        }

        const hasCorrectOption = q.options_config.some(opt => opt.isCorrect);
        if (!hasCorrectOption) {
          setValidationError(`Question ${qIdx + 1}: Please select at least one correct answer option.`);
          return false;
        }
      }
    }

    return true;
  };

  // Save all questions
  const saveQuestions = async () => {
    if (isLocked) {
      speak('Notice: Questions are locked because the linked course has active student enrollments.', 4000);
      return;
    }

    if (!validateForm()) {
      speak('Validation Error! Please fill out all required question inputs.', 4000);
      return;
    }

    try {
      setIsLoading(true);
      setEmotion('thinking');

      // Sync and format payload including the dynamic order index
      const payload = {
        fields: questions.map((q, index) => ({
          ...q,
          order_index: index
        }))
      };

      const res = await syncTemplateFields(templateId, payload);
      if (res && res.success) {
        setEmotion('celebrating');
        speak('Success! Assessment questions saved and integrated.', 4000);
        router.push('/admin/assessment-templates');
      }
    } catch (err: any) {
      console.error('Failed to sync questions list', err);
      const msg = err.response?.data?.message || 'Failed to sync questions list with the server.';
      speak(`Error! ${msg}`, 4000);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl">
      
      {/* Page Header */}
      <div className="page-header animate-header select-none">
        <div className="header-content">
          <div className="page-label-wrap">
            <span className="page-label-root">Templates</span>
            <span className="page-label-sep">›</span>
            <span 
              className="page-label-root cursor-pointer hover:underline" 
              onClick={() => router.push('/admin/assessment-templates')}
            >
              Assessment Templates
            </span>
            <span className="page-label-sep">›</span>
            <span className="page-label-current">Builder</span>
          </div>
          <h1 className="page-title">Question Builder</h1>
          <p className="page-subtitle">
            Designing: <strong className="text-indigo-400 font-bold">{templateTitle}</strong>
          </p>
        </div>

        {/* Right Header Panel Actions */}
        <div className="flex gap-4 items-center">
          <div className="glass-badge glass-badge--active text-sm px-4 py-2 select-none">
            Total Score: {getTotalScore()} Pts
          </div>
          <button 
            onClick={() => router.push(`/admin/assessment-templates/template-form/${templateId}`)}
            className="action-btn back-btn"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 008 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
            </svg>
            <span>Back to Settings</span>
          </button>
        </div>
      </div>

      {/* Main Container */}
      <div className="w-full max-w-[900px] mx-auto relative pb-32">
        
        {/* Processing Spinner Overlay */}
        {isFetching && (
          <div className="loading-overlay">
            <div className="spinner"></div>
            <p className="text-sm font-semibold tracking-wide text-indigo-300">Loading questions...</p>
          </div>
        )}

        {/* Validation Errors Header Banner */}
        {validationError && (
          <div className="glass-card border-red-500/30 bg-red-500/10 p-4 mb-6 text-sm text-red-200 rounded-xl flex items-center gap-3">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{validationError}</span>
          </div>
        )}

        {!isFetching && (
          <div className="space-y-6">
            
            {/* Locked Warning Notice */}
            {isLocked && (
              <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 flex items-start gap-3">
                <span className="text-xl shrink-0">🔒</span>
                <div className="flex-1">
                  <p className="font-bold text-xs uppercase tracking-wider font-mono">Questions Locked (Read-Only Evaluation Mode)</p>
                  <p className="text-xs mt-0.5 leading-relaxed">
                    {lockReason || 'This assessment is attached to an enrolled course. Questions and answer keys are locked in read-only mode to maintain evaluation integrity.'}
                  </p>
                </div>
              </div>
            )}

            {/* Questions List */}
            {questions.map((q, qIdx) => (
              <div 
                key={qIdx} 
                className="glass-card p-6 animate-card-enter border border-white/[0.08] bg-slate-900/40 relative hover:border-white/[0.12] transition-colors"
              >
                {/* Header: Title & Remove Button */}
                <div className="flex justify-between items-center border-b border-white/[0.05] pb-4 mb-4 select-none">
                  <h3 className="text-base font-semibold text-slate-200">Question {qIdx + 1}</h3>
                  {!isLocked && (
                    <button 
                      type="button" 
                      onClick={() => removeQuestion(qIdx)}
                      className="action-btn action-delete"
                      title="Remove Question"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        <line x1="10" y1="11" x2="10" y2="17" />
                        <line x1="14" y1="11" x2="14" y2="17" />
                      </svg>
                    </button>
                  )}
                </div>

                {/* Form row: Type & Points */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
                  
                  {/* Type Select */}
                  <div className="glass-form-group md:col-span-2">
                    <label className="glass-label">Question Type</label>
                    <select 
                      value={q.input_type}
                      onChange={(e) => handleTypeChange(qIdx, e.target.value as any)}
                      disabled={isLocked}
                      className="glass-select disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <option value="MCQ">Multiple Choice (MCQ)</option>
                      <option value="CHECKBOX">Multiple Select (Checkbox)</option>
                      <option value="TEXT_SHORT">Short Text / Essay</option>
                    </select>
                  </div>

                  {/* Points Input */}
                  <div className="glass-form-group">
                    <label className="glass-label">Points</label>
                    <input 
                      type="number" 
                      min={0}
                      value={q.points}
                      onChange={(e) => updateQuestionField(qIdx, 'points', Math.max(0, Number(e.target.value)))}
                      disabled={isLocked}
                      className="glass-input disabled:opacity-60 disabled:cursor-not-allowed" 
                    />
                  </div>

                </div>

                {/* Question Label Textarea */}
                <div className="glass-form-group mb-6">
                  <label className="glass-label">Question Text <span className="text-red-500">*</span></label>
                  <textarea 
                    value={q.label}
                    onChange={(e) => updateQuestionField(qIdx, 'label', e.target.value)}
                    rows={2}
                    disabled={isLocked}
                    placeholder="Type your question here..."
                    className="glass-input disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                {/* Answer Options Box (only for MCQ/CHECKBOX) */}
                {(q.input_type === 'MCQ' || q.input_type === 'CHECKBOX') && (
                  <div className="bg-slate-100 dark:bg-slate-900/60 border border-slate-300 dark:border-slate-700 p-5 rounded-xl space-y-4">
                    <label className="block mb-2 select-none text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100 font-mono">Answer Options</label>
                    
                    <div className="space-y-3">
                      {q.options_config.map((opt, optIdx) => (
                        <div key={optIdx} className="flex gap-3 items-center">
                          {/* Option Badge A, B, C */}
                          <div className="w-9 h-9 flex items-center justify-center rounded-lg border border-indigo-500/40 bg-indigo-500/15 text-indigo-900 dark:text-indigo-200 font-bold select-none text-sm shrink-0">
                            {opt.id}
                          </div>

                          {/* Option text input */}
                          <input 
                            type="text" 
                            value={opt.text}
                            onChange={(e) => updateOptionField(qIdx, optIdx, 'text', e.target.value)}
                            disabled={isLocked}
                            placeholder="Option text"
                            className="glass-input flex-1 disabled:opacity-60 disabled:cursor-not-allowed"
                          />

                          {/* Correct option toggle */}
                          <label className={`flex items-center gap-2 select-none px-2.5 py-1.5 rounded-lg border transition-all ${
                            isLocked ? 'cursor-not-allowed opacity-75' : 'cursor-pointer hover:bg-black/5 dark:hover:bg-white/5'
                          } ${opt.isCorrect ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-black/20'}`}>
                            <input 
                              type={q.input_type === 'MCQ' ? 'radio' : 'checkbox'}
                              name={`correct-choice-${qIdx}`}
                              checked={opt.isCorrect}
                              onChange={(e) => updateOptionField(qIdx, optIdx, 'isCorrect', e.target.checked)}
                              disabled={isLocked}
                              className="w-4 h-4 text-emerald-600 border-slate-400 dark:border-slate-600 focus:ring-emerald-500 rounded cursor-pointer disabled:opacity-60"
                            />
                            <span className={`text-xs font-bold tracking-wide ${opt.isCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'}`}>
                              Correct
                            </span>
                          </label>

                          {/* Option Delete Button */}
                          {!isLocked && q.options_config.length > 2 && (
                            <button 
                              type="button" 
                              onClick={() => removeOption(qIdx, optIdx)}
                              className="action-btn action-delete shrink-0"
                              title="Delete option"
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                              </svg>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Add option button using unified Button component */}
                    {!isLocked && (
                      <div className="pt-1">
                        <Button 
                          type="button" 
                          variant="dashed"
                          size="sm"
                          onClick={() => addOption(qIdx)}
                          leftIcon={<span className="text-sm font-bold">+</span>}
                        >
                          Add Option
                        </Button>
                      </div>
                    )}
                  </div>
                )}

              </div>
            ))}

            {/* Add Question Button */}
            {!isLocked && (
              <div className="text-center py-6">
                <Button 
                  type="button" 
                  variant="secondary"
                  size="md"
                  onClick={addQuestion}
                  leftIcon={
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  }
                >
                  Add Another Question
                </Button>
              </div>
            )}

            {/* Sticky Save Footer */}
            <div className="fixed bottom-0 left-0 md:left-[240px] right-0 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800/40 p-5 z-40 flex justify-center transition-all duration-300">
              {isLocked ? (
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 px-6 py-2.5 rounded-xl border border-amber-500/30">
                  <span>🔒 Questions Locked: Linked Course Has Active Student Enrollments</span>
                </div>
              ) : (
                <Button 
                  type="button" 
                  variant="primary"
                  size="lg"
                  disabled={isLoading}
                  isLoading={isLoading}
                  onClick={saveQuestions}
                  className="w-full max-w-[320px] shadow-lg shadow-[#FF6B35]/20"
                  rightIcon={
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                      <polyline points="17 21 17 13 7 13 7 21" />
                      <polyline points="7 3 7 8 15 8" />
                    </svg>
                  }
                >
                  Save All Questions
                </Button>
              )}
            </div>

          </div>
        )}
      </div>

    </div>
  );
}
