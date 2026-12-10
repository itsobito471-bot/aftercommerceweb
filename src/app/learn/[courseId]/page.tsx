"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  getUserProfile,
  getUserToken,
  getPublicCoursePreview,
  completeCourseUnit,
  getStudentKycStatus,
  getStudentKycForm,
  submitStudentKyc,
  uploadStudentDocument,
  updateStudentProfile,
  StudentKycFormData,
  KycField
} from '@/services/userApi';
import { SecureVideoPlayer } from '@/components/player/SecureVideoPlayer';
import { getFullVideoUrl } from '@/components/course-builder/LearningUnitForm';
import { DimensionalProgressShape } from '@/components/common/IsometricGraphics';
import mascotImg from '@/assets/images/mascot-atlas.png';
import MascotLoader from '@/components/common/MascotLoader';
import Confetti from '@/components/common/Confetti';

interface UnitItem {
  id: string;
  _id?: string;
  title: string;
  description?: string;
  type: string;
  order_index: number;
  duration_minutes: number;
  is_locked?: boolean;
  is_completed?: boolean;
  content_data?: any;
  moduleId: string;
  moduleTitle: string;
  moduleIndex: number;
  globalIndex: number;
}

interface ModuleItem {
  id: string;
  _id?: string;
  title: string;
  description?: string;
  order_index: number;
  units: UnitItem[];
}

function renderCleanHtml(rawHtml?: string) {
  if (!rawHtml) return null;
  if (!/<[a-z][\s\S]*>/i.test(rawHtml)) {
    return <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-sm sm:text-base">{rawHtml}</p>;
  }
  const cleaned = rawHtml
    .replace(/<span\s+class="ql-ui"[^>]*><\/span>/gi, '')
    .replace(/data-list="bullet"/gi, '');

  return (
    <div
      className="prose prose-sm sm:prose-base max-w-none text-slate-600 dark:text-slate-300 leading-relaxed [&>p]:mb-3 [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:mb-3 [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:mb-3 [&>li]:mb-1 [&>strong]:text-slate-900 dark:[&>strong]:text-white [&>h1]:text-xl [&>h1]:font-bold [&>h1]:text-slate-900 dark:[&>h1]:text-white [&>h2]:text-lg [&>h2]:font-bold [&>h2]:text-slate-900 dark:[&>h2]:text-white [&>h3]:text-base [&>h3]:font-bold [&>h3]:text-slate-900 dark:[&>h3]:text-white"
      dangerouslySetInnerHTML={{ __html: cleaned }}
    />
  );
}

export default function StudentLearningPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const courseId = (params?.courseId as string) || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [studentUser, setStudentUser] = useState<any>(null);
  const [courseData, setCourseData] = useState<any>(null);
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [completedUnitIds, setCompletedUnitIds] = useState<string[]>([]);
  const [activeUnitId, setActiveUnitId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'classroom' | 'map'>(() => {
    return searchParams?.get('view') === 'classroom' ? 'classroom' : 'map';
  });
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const [showAlreadyEnrolledBanner, setShowAlreadyEnrolledBanner] = useState<boolean>(false);
  const [completingUnitId, setCompletingUnitId] = useState<string | null>(null);

  // Confetti celebration state for course completion
  const [showConfetti, setShowConfetti] = useState<boolean>(false);
  const [hasCelebratedCompletion, setHasCelebratedCompletion] = useState<boolean>(false);

  // Character movement animation state on the Road Map
  const [travelingToNodeId, setTravelingToNodeId] = useState<string | null>(null);
  const [isTraveling, setIsTraveling] = useState<boolean>(false);
  const [characterCoords, setCharacterCoords] = useState<{ x: number; y: number } | null>(null);
  const explorerRef = useRef<HTMLDivElement | null>(null);

  // Sync viewMode if searchParams change
  useEffect(() => {
    const requestedView = searchParams?.get('view');
    if (requestedView === 'map' || requestedView === 'classroom') {
      setViewMode(requestedView);
    }
  }, [searchParams]);

  // Modal state for advancing to next unit (especially for video lessons)
  const [showNextUnitModal, setShowNextUnitModal] = useState<boolean>(false);
  const [completedModalUnit, setCompletedModalUnit] = useState<UnitItem | null>(null);
  const [targetNextUnit, setTargetNextUnit] = useState<UnitItem | null>(null);

  // Mandatory Student KYC Form State
  const [showMandatoryKycModal, setShowMandatoryKycModal] = useState<boolean>(false);
  const [kycFormData, setKycFormData] = useState<StudentKycFormData | null>(null);
  const [kycAnswers, setKycAnswers] = useState<Record<string, any>>({});
  const [kycAvatarFile, setKycAvatarFile] = useState<File | null>(null);
  const [kycAvatarPreview, setKycAvatarPreview] = useState<string | null>(null);
  const [isSubmittingKyc, setIsSubmittingKyc] = useState<boolean>(false);
  const [kycError, setKycError] = useState<string | null>(null);

  // Show transient toast notification
  const showToast = (msg: string) => {
    setToastNotice(msg);
    setTimeout(() => {
      setToastNotice(null);
    }, 4000);
  };

  // Check for alreadyEnrolled toast & alert banner notice from auth redirect
  useEffect(() => {
    if (searchParams?.get('alreadyEnrolled') === 'true') {
      setShowAlreadyEnrolledBanner(true);
      showToast('✨ Welcome back! You are already enrolled in this course — continue learning where you left off.');
    }
  }, [searchParams]);

  // 1. Initial Authentication & Course Curriculum Fetch
  useEffect(() => {
    let isMounted = true;

    async function initializeClassroom() {
      try {
        setLoading(true);
        setErrorMsg('');

        // Verify token
        const token = getUserToken();
        if (!token) {
          router.replace(`/onboarding?courseId=${courseId}`);
          return;
        }

        // Verify Student Profile
        const profileRes = await getUserProfile();
        if (!profileRes?.success || !profileRes.user) {
          router.replace(`/onboarding?courseId=${courseId}`);
          return;
        }
        if (isMounted) {
          setStudentUser(profileRes.user);
        }

        // Check Mandatory KYC Profile status
        try {
          const kycStatusRes = await getStudentKycStatus();
          if (!kycStatusRes?.is_kyc_completed) {
            const formRes = await getStudentKycForm();
            if (formRes?.success && formRes.data && isMounted) {
              setKycFormData(formRes.data);
              setKycAnswers(formRes.data.submitted_answers || {});
              setShowMandatoryKycModal(true);
            }
          }
        } catch (kycErr) {
          console.debug('KYC status verification check:', kycErr);
        }

        // Fetch Course Preview with Enrollment Details
        const previewRes = await getPublicCoursePreview(courseId);
        if (!previewRes?.success || !previewRes.data) {
          setErrorMsg(previewRes?.message || 'Failed to load course materials.');
          setLoading(false);
          return;
        }

        // Strict Check: Candidate must be enrolled
        if (!previewRes.is_enrolled) {
          router.replace(`/courses/${courseId}/preview`);
          return;
        }

        const course = previewRes.data;
        const rawModules: ModuleItem[] = (course.modules || []).map((m: any, mIdx: number) => ({
          id: m.id || m._id || `m-${mIdx}`,
          _id: m._id || m.id,
          title: m.title || `Module ${mIdx + 1}`,
          description: m.description || '',
          order_index: m.order_index ?? mIdx,
          units: (m.units || []).map((u: any, uIdx: number) => ({
            id: u.id || u._id || `u-${mIdx}-${uIdx}`,
            _id: u._id || u.id,
            title: u.title || `Unit ${uIdx + 1}`,
            description: u.description || '',
            type: u.type || 'video',
            order_index: u.order_index ?? uIdx,
            duration_minutes: u.duration_minutes || 10,
            is_locked: u.is_locked,
            is_completed: u.is_completed,
            content_data: u.content_data || {},
            moduleId: m.id || m._id || `m-${mIdx}`,
            moduleTitle: m.title || `Module ${mIdx + 1}`,
            moduleIndex: mIdx,
            globalIndex: 0
          }))
        }));

        const completedIds: string[] = (
          previewRes.completed_unit_ids ||
          previewRes.data.completed_unit_ids ||
          []
        ).map((id: any) => String(id));

        if (isMounted) {
          setCourseData(course);
          setModules(rawModules);
          setCompletedUnitIds(completedIds);

          // Find first unlocked or last accessed unit
          const allFlatUnits: UnitItem[] = [];
          rawModules.forEach((m, mIdx) => {
            m.units.forEach((u, uIdx) => {
              allFlatUnits.push({
                ...u,
                globalIndex: allFlatUnits.length,
                moduleId: m.id,
                moduleTitle: m.title,
                moduleIndex: mIdx
              });
            });
          });

          if (allFlatUnits.length > 0) {
            // Find first incomplete unlocked unit
            let candidateActive = allFlatUnits[0].id;
            for (let i = 0; i < allFlatUnits.length; i++) {
              const uId = String(allFlatUnits[i]._id || allFlatUnits[i].id);
              if (!completedIds.includes(uId)) {
                candidateActive = allFlatUnits[i].id;
                break;
              }
            }
            setActiveUnitId(candidateActive);
          }
        }
      } catch (err: any) {
        console.error('Classroom loading error:', err);
        if (isMounted) {
          setErrorMsg(err.response?.data?.message || 'Unable to open classroom. Please try again.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    if (courseId) {
      initializeClassroom();
    }

    return () => {
      isMounted = false;
    };
  }, [courseId, router]);

  // 2. Flatten all units in strict sequential order
  const flattenedUnits = useMemo(() => {
    const list: UnitItem[] = [];
    modules.forEach((mod, mIdx) => {
      mod.units.forEach((u, uIdx) => {
        list.push({
          ...u,
          moduleId: mod.id,
          moduleTitle: mod.title,
          moduleIndex: mIdx,
          globalIndex: list.length
        });
      });
    });
    return list;
  }, [modules]);

  // Map each unit ID to unlock & completion status ("only one by one" sequential progression)
  const unitStatusMap = useMemo(() => {
    const map = new Map<string, { isCompleted: boolean; isUnlocked: boolean; index: number }>();
    const completedSet = new Set(completedUnitIds.map((id) => String(id)));

    flattenedUnits.forEach((u, idx) => {
      const uId = String(u._id || u.id);
      const isCompleted = completedSet.has(uId);

      // Rule: Unit 0 is always unlocked.
      // Unit N is unlocked if Unit N-1 is completed!
      let isUnlocked = false;
      if (idx === 0) {
        isUnlocked = true;
      } else {
        const prevUnitId = String(flattenedUnits[idx - 1]._id || flattenedUnits[idx - 1].id);
        isUnlocked = completedSet.has(prevUnitId);
      }

      map.set(u.id, { isCompleted, isUnlocked, index: idx });
      if (u._id) {
        map.set(String(u._id), { isCompleted, isUnlocked, index: idx });
      }
    });

    return map;
  }, [flattenedUnits, completedUnitIds]);

  // Currently Active Unit
  const activeUnit = useMemo(() => {
    if (!activeUnitId && flattenedUnits.length > 0) return flattenedUnits[0];
    return (
      flattenedUnits.find(
        (u) =>
          String(u.id) === String(activeUnitId) ||
          String(u._id) === String(activeUnitId)
      ) ||
      flattenedUnits[0] ||
      null
    );
  }, [flattenedUnits, activeUnitId]);

  const activeUnitStatus = useMemo(() => {
    if (!activeUnit) return { isCompleted: false, isUnlocked: true, index: 0 };
    const status =
      unitStatusMap.get(String(activeUnit.id)) ||
      (activeUnit._id ? unitStatusMap.get(String(activeUnit._id)) : null);
    if (status) return status;
    const activeIdx = flattenedUnits.findIndex(
      (u) => String(u._id || u.id) === String(activeUnit._id || activeUnit.id)
    );
    const uId = String(activeUnit._id || activeUnit.id);
    return {
      isCompleted: completedUnitIds.includes(uId),
      isUnlocked: true,
      index: activeIdx >= 0 ? activeIdx : 0
    };
  }, [activeUnit, unitStatusMap, flattenedUnits, completedUnitIds]);

  // Determine if student is on the very last unit of the entire course
  const isFinalUnit = useMemo(() => {
    if (!activeUnit || flattenedUnits.length === 0) return false;
    const activeIdx = flattenedUnits.findIndex(
      (u) => String(u._id || u.id) === String(activeUnit._id || activeUnit.id)
    );
    return activeIdx !== -1 && activeIdx === flattenedUnits.length - 1;
  }, [activeUnit, flattenedUnits]);

  // Overall Course Progress Telemetry
  const totalUnitsCount = flattenedUnits.length;
  const completedCount = useMemo(() => {
    return flattenedUnits.filter((u) => {
      const uId = String(u._id || u.id);
      return completedUnitIds.includes(uId);
    }).length;
  }, [flattenedUnits, completedUnitIds]);

  const progressPercent = totalUnitsCount > 0 ? Math.round((completedCount / totalUnitsCount) * 100) : 0;
  const totalXP = completedCount * 120 + (completedCount > 0 ? 50 : 0);

  // Compute Serpentine Road Map geometry for Map View (matching Admin Candidate Journey Preview)
  const { mapNodes, mapSections, mapCanvasHeight, roadSvgPath, completedRoadSvgPath } = useMemo(() => {
    let overallNodeIndex = 1;
    const computedNodes: Array<{
      unit: UnitItem;
      id: string;
      nodeNumber: number;
      x: number;
      y: number;
      isDone: boolean;
      isCurrent: boolean;
      isLocked: boolean;
      durationMinutes: number;
    }> = [];

    const computedSections: Array<{
      id: string;
      title: string;
      index: number;
      nodeCount: number;
      durationMin: number;
      bannerY: number;
    }> = [];

    const ySpacing = 160;
    let currentY = 100;

    modules.forEach((mod, modIdx) => {
      const units = mod.units || [];
      const bannerY = currentY;
      currentY += (units.length > 0 ? 110 : 60);

      let sectionDuration = 0;

      units.forEach((u) => {
        const nodeNum = overallNodeIndex;
        const dur = u.duration_minutes || 10;
        sectionDuration += dur;

        // Alternating curve positions across center: 34% (left) <-> 66% (right)
        const curveOffsets = [35, 65, 35, 65, 38, 62];
        const xPos = curveOffsets[(nodeNum - 1) % curveOffsets.length];

        const status = unitStatusMap.get(u.id);
        const isCurrent = activeUnit?.id === u.id;
        const isDone = Boolean(status?.isCompleted);
        const isLocked = !status?.isUnlocked;

        computedNodes.push({
          unit: u,
          id: u.id,
          nodeNumber: nodeNum,
          x: xPos,
          y: currentY,
          isDone,
          isCurrent,
          isLocked,
          durationMinutes: dur
        });

        currentY += ySpacing;
        overallNodeIndex++;
      });

      computedSections.push({
        id: mod.id,
        title: mod.title,
        index: modIdx,
        nodeCount: units.length,
        durationMin: sectionDuration,
        bannerY
      });

      currentY += 60;
    });

    const canvasHeight = Math.max(900, currentY + 200);

    let d = '';
    if (computedNodes.length > 0) {
      d = `M ${computedNodes[0].x * 8} ${computedNodes[0].y}`;
      for (let i = 1; i < computedNodes.length; i++) {
        const prev = computedNodes[i - 1];
        const curr = computedNodes[i];
        const prevX = prev.x * 8;
        const currX = curr.x * 8;
        const midY = (prev.y + curr.y) / 2;
        d += ` C ${prevX} ${midY}, ${currX} ${midY}, ${currX} ${curr.y}`;
      }
    }

    // Compute green completed trail along the road
    let completedD = '';
    const lastDoneIdx = computedNodes.reduce((lastIdx, n, idx) => n.isDone ? idx : lastIdx, -1);
    if (lastDoneIdx >= 0 && computedNodes.length > 0) {
      completedD = `M ${computedNodes[0].x * 8} ${computedNodes[0].y}`;
      for (let i = 1; i <= lastDoneIdx; i++) {
        const prev = computedNodes[i - 1];
        const curr = computedNodes[i];
        const prevX = prev.x * 8;
        const currX = curr.x * 8;
        const midY = (prev.y + curr.y) / 2;
        completedD += ` C ${prevX} ${midY}, ${currX} ${midY}, ${currX} ${curr.y}`;
      }
      // If all nodes are completed, extend green road smoothly to the Summit apex
      if (lastDoneIdx === computedNodes.length - 1) {
        const lastNode = computedNodes[lastDoneIdx];
        const summitY = lastNode.y + 140;
        const lastX = lastNode.x * 8;
        const summitX = 50 * 8;
        const midY = (lastNode.y + summitY) / 2;
        completedD += ` C ${lastX} ${midY}, ${summitX} ${midY}, ${summitX} ${summitY}`;
      }
    }

    return {
      mapNodes: computedNodes,
      mapSections: computedSections,
      mapCanvasHeight: canvasHeight,
      roadSvgPath: d,
      completedRoadSvgPath: completedD
    };
  }, [modules, unitStatusMap, activeUnit]);

  // Set initial character position to active node, or Summit if completed
  useEffect(() => {
    if (mapNodes.length > 0 && !characterCoords) {
      if (progressPercent >= 100 && totalUnitsCount > 0) {
        // Place character at Summit apex when course is 100% completed!
        const lastNode = mapNodes[mapNodes.length - 1];
        const summitY = (lastNode?.y || 1200) + 140;
        setCharacterCoords({ x: 50, y: summitY });
      } else {
        const current = mapNodes.find((n) => n.id === activeUnitId) || mapNodes[0];
        setCharacterCoords({ x: current.x, y: current.y });
      }
    }
  }, [mapNodes, activeUnitId, characterCoords, progressPercent, totalUnitsCount]);

  // Auto-scroll Expedition Map smoothly to keep the active/traveling explorer in view
  useEffect(() => {
    if (viewMode === 'map' && explorerRef.current) {
      const timer = setTimeout(() => {
        explorerRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'nearest'
        });
      }, 90);
      return () => clearTimeout(timer);
    }
  }, [viewMode, characterCoords?.x, characterCoords?.y, isTraveling]);

  // Travel to a node with smooth skateboarder movement animation
  const travelToNode = (targetUnit: UnitItem, targetNode: any) => {
    if (targetNode.isLocked) {
      showToast('🔒 Node Locked: Complete previous units to unlock.');
      return;
    }

    if (activeUnit?.id === targetUnit.id && !isTraveling) {
      setViewMode('classroom');
      return;
    }

    setIsTraveling(true);
    setTravelingToNodeId(targetNode.id);
    setCharacterCoords({ x: targetNode.x, y: targetNode.y });

    setTimeout(() => {
      setIsTraveling(false);
      setTravelingToNodeId(null);
      handleSelectUnit(targetUnit);
      showToast(`📍 Reached Node ${targetNode.nodeNumber}: ${targetUnit.title}`);
    }, 850);
  };

  // Auto-celebrate with confetti and position at Summit when course is 100% completed
  useEffect(() => {
    if (progressPercent >= 100 && totalUnitsCount > 0 && !hasCelebratedCompletion) {
      setShowConfetti(true);
      setHasCelebratedCompletion(true);
      if (mapNodes.length > 0) {
        const lastNode = mapNodes[mapNodes.length - 1];
        const summitY = (lastNode?.y || 1200) + 140;
        setCharacterCoords({ x: 50, y: summitY });
      }
    }
  }, [progressPercent, totalUnitsCount, hasCelebratedCompletion, mapNodes]);

  // Trigger confirmation modal to advance to next unit
  const promptNextUnitModal = (currentUnit: UnitItem) => {
    const currIdx = flattenedUnits.findIndex(
      (u) => String(u._id || u.id) === String(currentUnit._id || currentUnit.id)
    );
    if (currIdx !== -1 && currIdx < flattenedUnits.length - 1) {
      const nextUnit = flattenedUnits[currIdx + 1];
      setCompletedModalUnit(currentUnit);
      setTargetNextUnit(nextUnit);
      setShowNextUnitModal(true);
    } else {
      handleGoToSummitOrFinish();
    }
  };

  // Navigate to Course Summit celebration when final unit completed
  const handleGoToSummitOrFinish = () => {
    setShowNextUnitModal(false);
    setViewMode('map');
    setShowConfetti(true);

    if (mapNodes.length > 0) {
      const lastNode = mapNodes[mapNodes.length - 1];
      const summitY = (lastNode?.y || 1200) + 140;
      setCharacterCoords({ x: 50, y: summitY });
      setIsTraveling(true);

      setTimeout(() => {
        setIsTraveling(false);
        showToast('🏆 CONGRATULATIONS! You have mastered all units and reached the Summit!');
      }, 900);
    } else {
      showToast('🏆 CONGRATULATIONS! You have mastered all units in this course!');
    }
  };

  // 3. Mark Unit Complete Handler (auto triggered by video ended or manual button)
  const handleCompleteUnit = async (targetUnit?: UnitItem, isFromVideo = false) => {
    const unitToComplete = targetUnit || activeUnit;
    if (!unitToComplete || !courseData?._id) return;

    const unitMongoId = String(unitToComplete._id || unitToComplete.id);
    const currIdx = flattenedUnits.findIndex(
      (u) => String(u._id || u.id) === String(unitToComplete._id || unitToComplete.id)
    );
    const isThisFinal = currIdx !== -1 && currIdx === flattenedUnits.length - 1;

    if (completedUnitIds.includes(unitMongoId)) {
      // Already completed
      if (isThisFinal) {
        handleGoToSummitOrFinish();
      } else {
        promptNextUnitModal(unitToComplete);
      }
      return;
    }

    try {
      setCompletingUnitId(unitToComplete.id);
      const res = await completeCourseUnit(courseData._id, unitMongoId);

      if (res?.success) {
        const updatedCompleted = (res.data?.completed_unit_ids || []).map((id: any) => String(id));
        setCompletedUnitIds(updatedCompleted);
        showToast(`✓ Mastered: "${unitToComplete.title}". Progress recorded!`);

        // If it's the final unit, go to Summit celebration; otherwise open the next unit modal
        if (isThisFinal) {
          handleGoToSummitOrFinish();
        } else {
          promptNextUnitModal(unitToComplete);
        }
      } else {
        showToast(res?.message || 'Could not save unit completion.');
      }
    } catch (err: any) {
      console.error('Failed to complete unit:', err);
      showToast('Error syncing progress. Please try again.');
    } finally {
      setCompletingUnitId(null);
    }
  };

  // User confirmed proceeding to next unit from modal or Next action:
  // Shows the map with moving skate animation from current node to next node, then opens next unit content in classroom!
  const handleConfirmNextUnit = () => {
    if (!targetNextUnit) {
      setShowNextUnitModal(false);
      return;
    }

    const currentUnit = completedModalUnit || activeUnit;
    const nextUnit = targetNextUnit;
    setShowNextUnitModal(false);

    // 1. Locate current and target node on the map
    const fromNode =
      mapNodes.find(
        (n) => String(n.unit._id || n.id) === String(currentUnit?._id || currentUnit?.id)
      ) || mapNodes[0];
    const toNode = mapNodes.find(
      (n) => String(n.unit._id || n.id) === String(nextUnit._id || nextUnit.id)
    );

    if (!toNode) {
      setActiveUnitId(nextUnit.id);
      return;
    }

    // 2. Set starting position and switch to Map view
    if (fromNode) {
      setCharacterCoords({ x: fromNode.x, y: fromNode.y });
    }
    setViewMode('map');
    showToast(`🛹 Skating to Node ${toNode.nodeNumber}: "${nextUnit.title}"...`);

    // 3. Trigger smooth traveling skate animation across the highway
    setTimeout(() => {
      setIsTraveling(true);
      setTravelingToNodeId(toNode.id);
      setCharacterCoords({ x: toNode.x, y: toNode.y });

      // 4. Once arrived at destination node on the map
      setTimeout(() => {
        setIsTraveling(false);
        setTravelingToNodeId(null);
        setActiveUnitId(nextUnit.id);
        showToast(`🎯 Arrived at Node ${toNode.nodeNumber}! Opening classroom...`);

        // 5. Transition to Classroom view to show content of next node
        setTimeout(() => {
          setViewMode('classroom');
        }, 750);
      }, 1200);
    }, 200);
  };

  // Avatar photo picker for mandatory KYC profile
  const handleKycAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setKycAvatarFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setKycAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Mandatory KYC Profile Submit Handler
  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setKycError(null);

    // Validate all required fields
    const payloadAnswers = { ...kycAnswers };
    if (kycFormData?.fields && kycFormData.fields.length > 0) {
      for (const field of kycFormData.fields) {
        if (field.is_required) {
          const val = payloadAnswers[field.field_name];
          if (val === undefined || val === null || String(val).trim() === '') {
            setKycError(`Please fill in "${field.field_label}" before accessing the course.`);
            return;
          }
        }
      }
    } else {
      payloadAnswers.full_name = (payloadAnswers.full_name ?? studentUser?.name ?? '').trim();
      payloadAnswers.phone = (payloadAnswers.phone ?? studentUser?.phone ?? '').trim();
      payloadAnswers.city = (payloadAnswers.city ?? '').trim();
      if (!payloadAnswers.full_name || !payloadAnswers.phone || !payloadAnswers.city) {
        setKycError('Please fill in your Full Legal Name, Contact Phone, and Current City.');
        return;
      }
    }

    try {
      setIsSubmittingKyc(true);

      let uploadedAvatarUrl = studentUser?.avatar_url || null;
      if (kycAvatarFile) {
        const uploadRes = await uploadStudentDocument(kycAvatarFile);
        if (uploadRes?.success && uploadRes.data?.url) {
          uploadedAvatarUrl = uploadRes.data.url;
          await updateStudentProfile({ avatar_url: uploadedAvatarUrl });
        }
      }

      const submitRes = await submitStudentKyc(payloadAnswers);
      if (submitRes?.success) {
        setShowMandatoryKycModal(false);
        showToast('🎉 Profile verified! Welcome to your cohort classroom.');
        if (studentUser) {
          setStudentUser({
            ...studentUser,
            is_kyc_completed: true,
            avatar_url: uploadedAvatarUrl || studentUser.avatar_url
          });
        }
      } else {
        setKycError(submitRes?.message || 'Failed to submit profile details.');
      }
    } catch (err: any) {
      console.error('KYC submission error:', err);
      setKycError(err.response?.data?.message || err.message || 'Error saving profile details.');
    } finally {
      setIsSubmittingKyc(false);
    }
  };

  // Unit Selector with Sequential Lock Enforcement
  const handleSelectUnit = (unit: UnitItem) => {
    const status = unitStatusMap.get(unit.id);
    if (!status?.isUnlocked) {
      const prevIdx = status?.index ? status.index - 1 : 0;
      const prevUnit = flattenedUnits[prevIdx];
      showToast(`🔒 Unit Locked: Complete "${prevUnit?.title || 'preceding unit'}" to unlock this step.`);
      return;
    }
    setActiveUnitId(unit.id);
    if (viewMode === 'map') {
      setViewMode('classroom');
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  // Helper for Unit Type Display
  const getUnitTypeBadge = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'video':
        return { label: 'Video Lecture', icon: '🎬', color: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20' };
      case 'notes':
        return { label: 'Lecture Notes', icon: '📄', color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20' };
      case 'assignment':
        return { label: 'Practical Lab', icon: '💼', color: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20' };
      case 'assessment':
        return { label: 'Knowledge Quiz', icon: '⭐', color: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20' };
      default:
        return { label: 'Learning Unit', icon: '📚', color: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20' };
    }
  };

  // 4. Loading & Error States
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F17] flex flex-col items-center justify-center p-6 text-slate-800 dark:text-slate-200">
        <MascotLoader
          variant="loading"
          size="lg"
          title="Entering Learning Classroom"
          subtitle="Verifying security clearance, DRM encryption, and loading curriculum nodes..."
          showBadge={true}
        />
      </div>
    );
  }

  if (errorMsg || !courseData) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F17] flex flex-col items-center justify-center p-6 text-slate-800 dark:text-slate-200">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-3xl mb-4 text-rose-500">
          ⚠️
        </div>
        <h2 className="text-xl font-bold mb-2">Course Access Error</h2>
        <p className="text-sm text-slate-500 max-w-md text-center mb-6">{errorMsg || 'Course details could not be found.'}</p>
        <button
          type="button"
          onClick={() => router.push('/courses')}
          className="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 transition-all shadow-md"
        >
          Return to All Courses
        </button>
      </div>
    );
  }

  const categoryName = courseData.category_id?.name || courseData.category || 'Commerce Discipline';
  const instructorName = courseData.instructor_name || 'Senior Executive Mentor';
  const instructorBio = courseData.instructor_bio || 'Industry architect with comprehensive operational track record across enterprise commerce, supply chain, and fiscal systems.';

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-slate-800 dark:text-slate-100 flex flex-col font-sans select-none relative">
      
      {/* ── SIGNATURE DOTTED MATRIX BACKGROUND (MATCHING LANDING PAGE) ── */}
      <div 
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(30, 41, 59, 0.22) 1.2px, transparent 1.2px)',
          backgroundSize: '28px 28px',
          backgroundColor: '#F8F9FC'
        }}
      />

      {/* ── CONFETTI BURST OVERLAY (FOR COURSE COMPLETION CELEBRATION) ── */}
      <Confetti active={showConfetti} onComplete={() => setShowConfetti(false)} />

      {/* ── TOP CONSOLE NAVIGATION HEADER ── */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 shadow-xs">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-4">
          
          {/* Left: Back Link & Course Title */}
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard"
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-all text-slate-700 dark:text-slate-300 font-bold active:scale-95 shrink-0 flex items-center gap-1.5"
              title="Back to Candidate Dashboard"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span className="text-xs font-semibold">Dashboard</span>
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold tracking-wider uppercase bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20">
                  {categoryName}
                </span>
                <span className="text-xs text-slate-500 font-medium hidden md:inline">
                  Unit {activeUnitStatus.index + 1} of {totalUnitsCount}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                {courseData.title}
              </h1>
            </div>
          </div>

          {/* Center / Right: Progress Telemetry, Mode Toggle & User Avatar */}
          <div className="flex items-center gap-3 sm:gap-5">
            
            {/* Telemetry Progress Bar */}
            <div className="hidden lg:flex items-center gap-3 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <div className="w-7 h-7 shrink-0">
                <DimensionalProgressShape
                  totalUnits={totalUnitsCount}
                  completedUnits={completedCount}
                  isEnrolled={true}
                  size={28}
                />
              </div>
              <div className="text-xs font-mono">
                <div className="flex items-center justify-between gap-4 font-semibold text-slate-900 dark:text-white">
                  <span>Progress: {progressPercent}%</span>
                  <span className="text-amber-500">+{totalXP} XP</span>
                </div>
                <div className="w-28 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 rounded-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* View Mode Switcher: Classroom Console vs Interactive Course Road Map */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('classroom')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  viewMode === 'classroom'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>💻</span>
                <span className="hidden sm:inline">Classroom</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  viewMode === 'map'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>🗺️</span>
                <span className="hidden sm:inline">Course Map</span>
              </button>
            </div>

            {/* Mobile Units Drawer Toggle Button (Visible only on < 1024px) */}
            {viewMode === 'classroom' && (
              <button
                type="button"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-slate-800 border border-blue-200/80 dark:border-slate-700 text-blue-700 dark:text-blue-300 text-xs font-bold flex items-center gap-1.5 shadow-xs"
                title="Toggle Curriculum Units"
              >
                <span>📚</span>
                <span>{sidebarOpen ? 'Hide Units' : 'Curriculum'}</span>
              </button>
            )}

            {/* Candidate Identity Chip */}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-xs overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
                {studentUser?.avatar_url ? (
                  <img
                    src={studentUser.avatar_url}
                    alt={studentUser?.name || 'Student'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  studentUser?.name ? studentUser.name.charAt(0).toUpperCase() : 'S'
                )}
              </div>
              <div className="hidden xl:block text-left text-xs font-mono leading-tight">
                <div className="font-bold text-slate-900 dark:text-white truncate max-w-[120px]">
                  {studentUser?.name || 'Student'}
                </div>
                <div className="text-[10px] text-emerald-500 font-semibold">Verified Candidate</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ── ALREADY ENROLLED WELCOME BANNER (IF NAVIGATED VIA ENROLLMENT FLOW) ── */}
      {showAlreadyEnrolledBanner && (
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white px-4 py-3 sm:px-6 shadow-md flex items-center justify-between gap-4 text-xs sm:text-sm animate-in slide-in-from-top duration-300 relative z-30">
          <div className="flex items-center gap-3 font-medium max-w-4xl">
            <span className="text-xl">🎓</span>
            <div>
              <span className="font-extrabold uppercase tracking-wider text-[10px] bg-white/20 px-2 py-0.5 rounded-full mr-2">
                Active Enrollment
              </span>
              <span>
                <strong>You have already enrolled in this course!</strong> Welcome back — please continue learning right where you left off.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAlreadyEnrolledBanner(false)}
            className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors shrink-0"
            aria-label="Dismiss notice"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Toast Notification Alert */}
      {toastNotice && (
        <div className="fixed top-20 right-6 z-50 animate-bounce">
          <div className="px-4 py-2.5 rounded-xl bg-slate-900/95 dark:bg-slate-800/95 text-white font-sans text-xs font-semibold shadow-2xl border border-slate-700/80 backdrop-blur-md flex items-center gap-2">
            <span>✨</span>
            <span>{toastNotice}</span>
          </div>
        </div>
      )}

      {/* ── VIEW MODE 1: CLASSROOM CONSOLE ── */}
      {viewMode === 'classroom' && (
        <div className="flex-1 max-w-[1600px] w-full mx-auto flex flex-col lg:flex-row overflow-hidden relative z-10">
          
          {/* ── LEFT SIDEBAR: CURRICULUM MODULES & UNITS (ONLY ONE BY ONE) ── */}
          <aside
            className={`w-full lg:w-80 xl:w-96 shrink-0 bg-white/95 dark:bg-[#0B111E]/95 backdrop-blur-md border-r border-slate-200 dark:border-slate-800 flex flex-col h-auto lg:h-[calc(100vh-65px)] overflow-y-auto ${
              sidebarOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Sidebar Top Heading */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white/95 dark:bg-[#0B111E]/95 backdrop-blur-sm z-10 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-mono font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  COURSE CURRICULUM
                </h2>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {completedCount} of {totalUnitsCount} Units Mastered
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                {progressPercent}% Done
              </span>
            </div>

            {/* Modules Accordion / List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800/60 p-2">
              {modules.map((mod, mIdx) => {
                const modCompletedCount = mod.units.filter((u) => {
                  const uId = String(u._id || u.id);
                  return completedUnitIds.includes(uId);
                }).length;

                return (
                  <div key={mod.id} className="py-2.5">
                    {/* Module Header */}
                    <div className="px-3 py-1.5 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <span className="font-mono uppercase text-[11px] tracking-wide truncate">
                        Section {mIdx + 1}: {mod.title}
                      </span>
                      <span className="font-mono text-[10px] shrink-0 ml-2">
                        {modCompletedCount}/{mod.units.length}
                      </span>
                    </div>

                    {/* Module Units */}
                    <div className="space-y-1 mt-1">
                      {mod.units.map((unit) => {
                        const status = unitStatusMap.get(unit.id);
                        const isCurrent = activeUnit?.id === unit.id;
                        const isDone = status?.isCompleted;
                        const isLocked = !status?.isUnlocked;
                        const badgeInfo = getUnitTypeBadge(unit.type);

                        return (
                          <button
                            key={unit.id}
                            type="button"
                            onClick={() => handleSelectUnit(unit)}
                            className={`w-full text-left p-3 rounded-xl transition-all flex items-start gap-3 text-xs ${
                              isCurrent
                                ? 'bg-blue-50 dark:bg-blue-950/40 border border-blue-500/30 text-blue-900 dark:text-blue-100 shadow-xs'
                                : isLocked
                                ? 'opacity-50 hover:opacity-75 cursor-not-allowed bg-slate-50/50 dark:bg-slate-900/30 text-slate-500'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {/* Status Icon */}
                            <div className="mt-0.5 shrink-0">
                              {isDone ? (
                                <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-[10px] shadow-xs">
                                  ✓
                                </div>
                              ) : isLocked ? (
                                <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-400 flex items-center justify-center text-[10px]">
                                  🔒
                                </div>
                              ) : isCurrent ? (
                                <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] animate-pulse">
                                  ▶
                                </div>
                              ) : (
                                <div className="w-5 h-5 rounded-full border-2 border-slate-300 dark:border-slate-700 flex items-center justify-center text-[10px]" />
                              )}
                            </div>

                            {/* Unit Details */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="text-xs">{badgeInfo.icon}</span>
                                <span className="font-semibold truncate">{unit.title}</span>
                              </div>
                              <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                                <span>{unit.duration_minutes}m</span>
                                <span>•</span>
                                <span>{badgeInfo.label}</span>
                                {isDone && <span className="text-emerald-500 font-bold ml-auto">Mastered</span>}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* ── RIGHT MAIN AREA: VIDEO ON TOP + CONTENT IN BOTTOM + DETAILS BELOW ── */}
          <main className="flex-1 flex flex-col h-auto lg:h-[calc(100vh-65px)] overflow-y-auto bg-transparent relative z-10">
            <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-6">
              
              {/* TOP: VIDEO PLAYER OR INTERACTIVE LECTURE HERO */}
              {activeUnit && (
                <div className="bg-white dark:bg-[#0D1424] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-sm">
                  {activeUnit.type?.toLowerCase() === 'video' ? (
                    <div>
                      {/* Video Player */}
                      {activeUnit.content_data?.direct_video_url ? (
                        <div className="mb-4">
                          <SecureVideoPlayer
                            src={activeUnit.content_data.direct_video_url}
                            title={activeUnit.title}
                            candidateName={studentUser?.name || 'Enrolled Candidate'}
                            candidateEmail={studentUser?.email || 'student@aftercommerce.com'}
                            onVideoComplete={() => handleCompleteUnit(activeUnit, true)}
                            isAlreadyCompleted={activeUnitStatus.isCompleted}
                          />
                        </div>
                      ) : (
                        <div className="w-full aspect-video rounded-2xl bg-slate-900 border border-slate-800 flex flex-col items-center justify-center text-center p-6 mb-4">
                          <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-2xl mb-3 text-blue-400">
                            🎬
                          </div>
                          <h4 className="text-base font-bold text-white mb-1">Video Stream Initializing</h4>
                          <p className="text-xs text-slate-400 max-w-sm">
                            The media node is synced with DRM protection. If video does not start immediately, please reload.
                          </p>
                        </div>
                      )}

                      {/* Video Unit Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                            🎬 Video Lecture ({activeUnit.duration_minutes}m)
                          </span>
                          {activeUnitStatus.isCompleted && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                              <span>✓</span> Completed
                            </span>
                          )}
                        </div>

                        {/* Completion / Next Action Button */}
                        <div className="flex items-center gap-2">
                          {!activeUnitStatus.isCompleted ? (
                            <button
                              type="button"
                              onClick={() => handleCompleteUnit(activeUnit)}
                              disabled={completingUnitId === activeUnit.id}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-all shadow-md active:scale-95 flex items-center gap-1.5 cursor-pointer"
                            >
                              {completingUnitId === activeUnit.id ? (
                                <span>Recording...</span>
                              ) : isFinalUnit ? (
                                <>
                                  <span>Complete Final Unit & Reach Summit</span>
                                  <span>🏆</span>
                                </>
                              ) : (
                                <>
                                  <span>Mark as Completed</span>
                                  <span>✓</span>
                                </>
                              )}
                            </button>
                          ) : isFinalUnit ? (
                            <button
                              type="button"
                              onClick={handleGoToSummitOrFinish}
                              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:opacity-90 text-slate-900 font-extrabold text-xs transition-all shadow-md active:scale-95 flex items-center gap-1.5 cursor-pointer"
                            >
                              <span>Course Completed • Summit</span>
                              <span>🏆</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => promptNextUnitModal(activeUnit)}
                              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-all shadow-md active:scale-95 flex items-center gap-1.5 cursor-pointer"
                            >
                              <span>Next Unit</span>
                              <span>→</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Non-Video Unit Header (Notes, Practical Assignment, Assessment Quiz) */
                    <div className="p-4 sm:p-6 rounded-2xl bg-gradient-to-r from-slate-900 to-[#1E293B] text-white border border-slate-700/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            {getUnitTypeBadge(activeUnit.type).label}
                          </span>
                          <span className="text-xs text-slate-400 font-mono">
                            Estimated: {activeUnit.duration_minutes} Minutes
                          </span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                          {activeUnit.title}
                        </h2>
                      </div>

                      {/* Complete & Next Button */}
                      <button
                        type="button"
                        onClick={() => {
                          if (isFinalUnit && activeUnitStatus.isCompleted) {
                            handleGoToSummitOrFinish();
                          } else {
                            handleCompleteUnit(activeUnit);
                          }
                        }}
                        disabled={completingUnitId === activeUnit.id}
                        className={`px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-lg active:scale-95 shrink-0 flex items-center gap-2 cursor-pointer ${
                          isFinalUnit && activeUnitStatus.isCompleted
                            ? 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:opacity-95 text-slate-900 shadow-amber-500/20'
                            : activeUnitStatus.isCompleted
                            ? 'bg-blue-600 hover:bg-blue-700 text-white'
                            : 'bg-emerald-500 hover:bg-emerald-600 text-white'
                        }`}
                      >
                        {completingUnitId === activeUnit.id ? (
                          <span>Recording Node...</span>
                        ) : isFinalUnit && activeUnitStatus.isCompleted ? (
                          <>
                            <span>Course Summit Reached</span>
                            <span>🏆</span>
                          </>
                        ) : isFinalUnit ? (
                          <>
                            <span>Complete Course & Summit</span>
                            <span>🏆</span>
                          </>
                        ) : activeUnitStatus.isCompleted ? (
                          <>
                            <span>Proceed to Next Unit</span>
                            <span>➔</span>
                          </>
                        ) : (
                          <>
                            <span>Mark as Complete & Unlock Next</span>
                            <span>✓</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* BOTTOM: UNIT CONTENT, NOTES & INSTRUCTIONS */}
              {activeUnit && (
                <div className="bg-white dark:bg-[#0D1424] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
                  <div>
                    <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                      {activeUnit.title}
                    </h3>
                    <p className="text-xs font-mono text-slate-400 mt-1 uppercase tracking-wider">
                      Curriculum Section: {activeUnit.moduleTitle}
                    </p>
                  </div>

                  {/* Sanitized Body Notes & Instructions */}
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                    {activeUnit.content_data?.notes_content ? (
                      renderCleanHtml(activeUnit.content_data.notes_content)
                    ) : activeUnit.description ? (
                      renderCleanHtml(activeUnit.description)
                    ) : (
                      <p className="text-sm text-slate-500 leading-relaxed italic">
                        Follow the lesson guidelines above. Review the instructional case and complete the step to proceed.
                      </p>
                    )}
                  </div>

                  {/* Attachment Downloads (Worksheets / PDF resources) */}
                  {activeUnit.content_data?.file_attachment_url && (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 flex items-center justify-center text-lg">
                          📁
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            Practical Laboratory Material
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Download supplementary case files and reference sheets.
                          </div>
                        </div>
                      </div>
                      <a
                        href={getFullVideoUrl(activeUnit.content_data.file_attachment_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs transition-all shadow-xs flex items-center gap-1.5"
                      >
                        <span>Download</span>
                        <span>↓</span>
                      </a>
                    </div>
                  )}

                  {/* Bottom Unit Navigation Footer */}
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-6 flex items-center justify-between">
                    <button
                      type="button"
                      disabled={activeUnitStatus.index === 0}
                      onClick={() => {
                        if (activeUnitStatus.index > 0) {
                          setActiveUnitId(flattenedUnits[activeUnitStatus.index - 1].id);
                        }
                      }}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
                    >
                      <span>←</span>
                      <span>Previous Unit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (isFinalUnit && activeUnitStatus.isCompleted) {
                          handleGoToSummitOrFinish();
                        } else {
                          handleCompleteUnit(activeUnit);
                        }
                      }}
                      disabled={completingUnitId === activeUnit.id}
                      className={`px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-md active:scale-95 flex items-center gap-2 cursor-pointer ${
                        isFinalUnit && activeUnitStatus.isCompleted
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:opacity-95 text-slate-900 font-extrabold shadow-amber-500/20'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      {completingUnitId === activeUnit.id ? (
                        <span>Saving...</span>
                      ) : isFinalUnit && activeUnitStatus.isCompleted ? (
                        <>
                          <span>Course Completed • Summit</span>
                          <span>🏆</span>
                        </>
                      ) : isFinalUnit ? (
                        <>
                          <span>Complete Course & Summit</span>
                          <span>🏆</span>
                        </>
                      ) : activeUnitStatus.isCompleted ? (
                        <>
                          <span>Next Unit</span>
                          <span>→</span>
                        </>
                      ) : (
                        <>
                          <span>Complete & Proceed</span>
                          <span>✓</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* COURSE DETAILS & INSTRUCTOR PROFILE (EVERYTHING BELOW) */}
              <div className="bg-white dark:bg-[#0D1424] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
                <div>
                  <h4 className="text-xs font-mono font-bold tracking-wider uppercase text-blue-600 dark:text-blue-400 mb-1">
                    COURSE SYLLABUS & OVERVIEW
                  </h4>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    About {courseData.title}
                  </h3>
                </div>

                {/* Course Description */}
                <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                  {renderCleanHtml(courseData.description)}
                </div>

                {/* Instructor Card */}
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white flex items-center justify-center font-extrabold text-xl shadow-md shrink-0">
                    {instructorName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-bold text-slate-900 dark:text-white">{instructorName}</h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        Lead Instructor
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {instructorBio}
                    </p>
                  </div>
                </div>

                {/* Course Metadata Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-center">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">Sector</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 truncate">{categoryName}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-center">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">Curriculum</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">{totalUnitsCount} Units</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-center">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">Validity</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">{courseData.validity_days || 365} Days</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-center">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">Mastery Index</div>
                    <div className="text-xs font-bold text-emerald-500 mt-0.5">{progressPercent}% Claimed</div>
                  </div>
                </div>
              </div>

            </div>
          </main>
        </div>
      )}

      {/* ── VIEW MODE 2: INTERACTIVE COURSE ROAD MAP (SERPENTINE HIGHWAY WITH TRAVELING EXPLORER) ── */}
      {viewMode === 'map' && (
        <div className="flex-1 max-w-[1600px] w-full mx-auto p-3 sm:p-6 lg:p-8 flex flex-col items-center">
          
          {/* Map Header Floating Banner */}
          <div className="w-full max-w-5xl bg-white/95 dark:bg-[#0D1424]/95 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 mb-6 shadow-sm flex flex-wrap items-center justify-between gap-4 sticky top-16 z-30">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  🗺️ COURSE ROAD MAP
                </span>
                <span className="text-xs font-mono text-slate-400">Sequential Node Progression</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate max-w-md sm:max-w-xl">
                Trajectory: {courseData.title}
              </h2>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                <span className="text-emerald-500 font-semibold">✓ {completedCount}/{totalUnitsCount} Claimed</span>
                <span>•</span>
                <span className="text-blue-500 font-bold">{progressPercent}%</span>
                <span>•</span>
                <span className="text-amber-500">⚡ {totalXP} XP</span>
              </div>

              {progressPercent >= 100 && (
                <button
                  type="button"
                  onClick={() => setShowConfetti(true)}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:opacity-90 text-slate-900 font-bold text-xs transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <span>🎊</span>
                  <span>Celebrate</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setViewMode('classroom')}
                className="px-4 sm:px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-md active:scale-95 flex items-center gap-2 cursor-pointer"
              >
                <span>Open Classroom Console</span>
                <span>➔</span>
              </button>
            </div>
          </div>

          {/* Serpentine Road Map Canvas Container */}
          <div className="w-full max-w-5xl bg-[#F5F2EF] dark:bg-[#090D16] rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-8 lg:p-12 shadow-lg relative overflow-x-hidden flex justify-center">
            
            {/* Background Grid Accent */}
            <div
              className="absolute inset-0 opacity-[0.05] dark:opacity-[0.09] pointer-events-none"
              style={{
                backgroundImage: 'radial-gradient(circle, #2563EB 1.5px, transparent 1.5px)',
                backgroundSize: '24px 24px'
              }}
            />

            {/* Road Canvas */}
            <div 
              className="relative w-full max-w-[840px] flex flex-col items-center select-none"
              style={{ minHeight: `${mapCanvasHeight}px` }}
            >
              {/* Serpentine Road SVG Layer */}
              <svg 
                className="absolute top-0 left-0 w-full pointer-events-none z-0" 
                style={{ height: `${mapCanvasHeight}px` }}
                viewBox={`0 0 800 ${mapCanvasHeight}`}
                preserveAspectRatio="none"
              >
                <defs>
                  {/* Road Shadow */}
                  <filter id="road-shadow" x="-10%" y="-10%" width="120%" height="120%">
                    <feDropShadow dx="0" dy="6" stdDeviation="6" floodOpacity="0.22" />
                  </filter>

                  {/* Completed Emerald Glow Filter */}
                  <filter id="emerald-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>

                  <linearGradient id="roadGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1E293B" />
                    <stop offset="100%" stopColor="#0F172A" />
                  </linearGradient>

                  <linearGradient id="completedGreenGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#059669" />
                    <stop offset="100%" stopColor="#10B981" />
                  </linearGradient>
                </defs>

                {/* 1. Road Base Ribbon (Thick Slate Foundation Track) */}
                <path 
                  d={roadSvgPath} 
                  fill="none" 
                  stroke="#1E293B" 
                  strokeWidth="56" 
                  strokeLinecap="round" 
                  strokeLinejoin="round"
                  filter="url(#road-shadow)"
                />

                {/* 2. Road Rim Accent Border (Neon Blue Rim) */}
                <path 
                  d={roadSvgPath} 
                  fill="none" 
                  stroke="#3B82F6" 
                  strokeWidth="60" 
                  strokeOpacity="0.25" 
                  strokeLinecap="round" 
                  strokeLinejoin="round"
                />

                {/* 3. Road Driving Surface (Uncompleted Dark Slate) */}
                <path 
                  d={roadSvgPath} 
                  fill="none" 
                  stroke="url(#roadGrad)" 
                  strokeWidth="48" 
                  strokeLinecap="round" 
                  strokeLinejoin="round"
                />

                {/* 4. Completed Green Highway Trail (Solid Vibrant Emerald Over Completed Nodes) */}
                {completedRoadSvgPath && (
                  <path 
                    d={completedRoadSvgPath} 
                    fill="none" 
                    stroke="url(#completedGreenGrad)" 
                    strokeWidth="50" 
                    strokeLinecap="round" 
                    strokeLinejoin="round"
                    filter="url(#emerald-glow)"
                    opacity="1"
                  />
                )}

                {/* 5. Centerline: White Dashed Highway Line */}
                <path 
                  d={roadSvgPath} 
                  fill="none" 
                  stroke="#FFFFFF" 
                  strokeWidth="2.5" 
                  strokeDasharray="12 16" 
                  strokeOpacity="0.85" 
                  strokeLinecap="round" 
                />
              </svg>

              {/* Module Transition Banners along the Serpentine Path */}
              {mapSections.map((sec) => (
                <div
                  key={`sec-banner-${sec.id}`}
                  style={{
                    top: `${sec.bannerY}px`,
                    transform: 'translate(-50%, -50%)'
                  }}
                  className="absolute left-1/2 z-20 flex flex-col items-center text-center w-full max-w-xs sm:max-w-md px-4 cursor-pointer select-none group"
                >
                  <div className="w-full py-2.5 px-4 rounded-2xl bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 shadow-md hover:border-blue-500 transition-all">
                    <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider mb-0.5 opacity-75">
                      <span>Module {sec.index + 1} of {mapSections.length}</span>
                      <span>{sec.nodeCount} Units • {sec.durationMin} Mins</span>
                    </div>
                    <h3 className="text-xs sm:text-sm font-extrabold tracking-tight truncate">
                      {sec.title}
                    </h3>
                  </div>
                </div>
              ))}

              {/* ── ANIMATED TRAVELING EXPLORER (MASCOT ON HOVERING SKATEBOARD) ── */}
              {characterCoords && (
                <div
                  ref={explorerRef}
                  style={{
                    left: `${characterCoords.x}%`,
                    top: `${characterCoords.y}px`,
                    transform: 'translate(-50%, -50%)',
                    transition: 'left 0.85s cubic-bezier(0.34, 1.25, 0.64, 1), top 0.85s cubic-bezier(0.34, 1.25, 0.64, 1)'
                  }}
                  className="absolute z-30 pointer-events-none select-none flex flex-col items-center"
                >
                  {/* Floating Speech Tag / Destination Indicator */}
                  <div className={`mb-1 px-3 py-1 rounded-full text-[10px] font-extrabold font-mono tracking-wider shadow-lg flex items-center gap-1.5 whitespace-nowrap border ${
                    isTraveling 
                      ? 'bg-gradient-to-r from-[#FF6B35] to-[#FF7D47] text-white border-white scale-110 animate-bounce' 
                      : progressPercent >= 100
                      ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-900 border-yellow-200 shadow-amber-500/30 animate-pulse font-extrabold'
                      : 'bg-[#2B4788] text-white border-white'
                  }`}>
                    <span>{isTraveling ? '🚀' : progressPercent >= 100 ? '🏆' : '🛹'}</span>
                    <span>
                      {isTraveling 
                        ? 'SKATING TO NEXT NODE...' 
                        : progressPercent >= 100 
                        ? 'SUMMIT CHAMPION • ALL NODES MASTERED' 
                        : 'CURRENT SCOUT'}
                    </span>
                  </div>

                  {/* Mascot Visual on Skateboard with Glow Halo */}
                  <div className="relative">
                    {/* Pulsing Energy Aura */}
                    <div className="absolute -inset-2 rounded-full bg-blue-500/20 blur-md animate-pulse" />
                    
                    <div 
                      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-white dark:border-slate-800 shadow-xl overflow-hidden bg-white dark:bg-slate-900 transition-transform duration-300 ${
                        isTraveling ? 'scale-115 rotate-6 ring-4 ring-[#FF6B35]/40' : 'hover:scale-105 ring-2 ring-blue-500/30'
                      }`}
                      style={{ filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.35))' }}
                    >
                      <Image
                        src={mascotImg}
                        alt="AfterCommerce Explorer Mascot"
                        width={64}
                        height={64}
                        className="w-full h-full object-cover object-top"
                        priority
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Interactive Journey Nodes along the Serpentine Path */}
              {mapNodes.map((node) => {
                const badge = getUnitTypeBadge(node.unit.type);
                const isSelected = activeUnit?.id === node.id;
                const isDestination = travelingToNodeId === node.id;
                const isLeftAligned = node.x <= 50;

                return (
                  <div
                    key={node.id}
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}px`,
                      transform: 'translate(-50%, -50%)'
                    }}
                    className={`absolute z-20 flex items-center group cursor-pointer ${
                      node.isLocked ? 'cursor-not-allowed opacity-80' : ''
                    }`}
                    onClick={() => travelToNode(node.unit, node)}
                  >
                    {/* 1. Road Milestone Orb (Anchored directly on the highway) */}
                    <div className="relative flex items-center justify-center shrink-0">
                      {/* Active / Destination Highlight Rings */}
                      {(isSelected || isDestination) && (
                        <span className="absolute w-16 h-16 rounded-full border-2 border-blue-500 dark:border-blue-400 animate-ping opacity-60 pointer-events-none" />
                      )}

                      <div
                        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center text-base font-bold shadow-lg transition-all duration-300 active:scale-95 border-2 ${
                          node.isDone
                            ? 'bg-emerald-500 text-white border-white shadow-emerald-500/40'
                            : isSelected
                            ? 'bg-blue-600 text-white border-white scale-110 shadow-xl shadow-blue-600/50 ring-4 ring-blue-500/20'
                            : node.isLocked
                            ? 'bg-slate-800 text-slate-400 border-slate-700 shadow-slate-900/40'
                            : 'bg-[#2B4788] text-white border-white/90 shadow-[#2B4788]/40 hover:scale-105'
                        }`}
                        title={`Node ${node.nodeNumber}: ${node.unit.title} (${badge.label})`}
                      >
                        {node.isDone ? (
                          <span className="text-lg font-bold">✓</span>
                        ) : node.isLocked ? (
                          <span className="text-sm">🔒</span>
                        ) : (
                          <span className="text-base">{badge.icon}</span>
                        )}
                      </div>
                    </div>

                    {/* 2. Horizontal Lesson Card (Wide formatted card from attachment) */}
                    <div 
                      className={`absolute hidden sm:flex flex-col text-left transition-all duration-300 w-[280px] md:w-[340px] p-3.5 sm:p-4 rounded-2xl border shadow-md group-hover:shadow-lg ${
                        isLeftAligned
                          ? 'left-16 ml-3'
                          : 'right-16 mr-3'
                      } ${
                        node.isDone
                          ? 'bg-white/95 dark:bg-slate-900/95 border-emerald-400/50 shadow-emerald-500/5 hover:border-emerald-500'
                          : isSelected
                          ? 'bg-white dark:bg-slate-900 border-blue-500 shadow-xl shadow-blue-500/10 ring-2 ring-blue-500/20 scale-[1.02]'
                          : node.isLocked
                          ? 'bg-slate-50/90 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-400'
                          : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-800 hover:border-blue-400'
                      }`}
                    >
                      {/* Top Meta Line: Unit Type + Duration */}
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${badge.color}`}>
                          {badge.icon} NODE {node.nodeNumber} • {badge.label}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 font-semibold">
                          {node.durationMinutes}m
                        </span>
                      </div>

                      {/* Main Lesson Title */}
                      <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2 mb-1">
                        {node.unit.title}
                      </h4>

                      {/* Module / Section Tag */}
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mb-2">
                        Section: {node.unit.moduleTitle}
                      </p>

                      {/* Bottom Action / Status Pill */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                        {node.isDone ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                            <span>✓</span> Completed • Click to Review
                          </span>
                        ) : isSelected ? (
                          <span className="text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1">
                            <span>▶</span> Active Station • Enter Console
                          </span>
                        ) : node.isLocked ? (
                          <span className="text-slate-400 font-medium flex items-center gap-1">
                            <span>🔒</span> Locked Unit
                          </span>
                        ) : (
                          <span className="text-[#2B4788] dark:text-blue-400 font-bold flex items-center gap-1">
                            <span>➔</span> Travel to Node
                          </span>
                        )}
                        <span className="text-slate-400 font-mono text-[10px]">+{node.durationMinutes * 5} XP</span>
                      </div>
                    </div>

                    {/* Mobile Compact Label (< sm screens) */}
                    <div className={`sm:hidden absolute top-14 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-xl text-center w-36 transition-all shadow-xs border ${
                      isSelected
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent font-bold scale-105'
                        : node.isDone
                        ? 'bg-white/95 dark:bg-slate-900/95 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-semibold'
                        : node.isLocked
                        ? 'bg-slate-100 dark:bg-slate-900/80 text-slate-400 border-slate-200 dark:border-slate-800'
                        : 'bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 font-semibold'
                    }`}>
                      <p className="text-[10px] truncate leading-tight font-medium">
                        {node.nodeNumber}. {node.unit.title}
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Final Course Summit / Certification Apex */}
              <div 
                style={{ top: `${(mapNodes[mapNodes.length - 1]?.y || 1200) + 140}px` }}
                className="absolute z-20 flex flex-col items-center text-center pb-16 cursor-pointer group"
                onClick={() => {
                  if (progressPercent >= 100) {
                    setShowConfetti(true);
                    showToast('🎉 Course Summit Mastered! Accredited credential ready.');
                  } else {
                    showToast(`🏆 Complete all ${totalUnitsCount} nodes to certify at the Summit.`);
                  }
                }}
              >
                <div className={`w-20 h-20 rounded-full flex items-center justify-center text-4xl shadow-2xl transition-transform group-hover:scale-110 border-4 ${
                  progressPercent >= 100
                    ? 'bg-gradient-to-tr from-amber-400 to-yellow-300 border-white shadow-amber-500/40 animate-pulse'
                    : 'bg-gradient-to-tr from-slate-700 to-slate-900 border-slate-600 shadow-slate-900/40 text-slate-400'
                }`}>
                  🏆
                </div>

                <div className="mt-3 px-5 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-amber-500/40 shadow-lg max-w-xs sm:max-w-sm">
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider font-mono block mb-0.5">
                    COURSE SUMMIT APEX
                  </span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                    {progressPercent >= 100 
                      ? '🎉 Course 100% Mastered! Click to Celebrate' 
                      : `Master all ${totalUnitsCount} nodes to unlock Certification`}
                  </span>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Prompt to advance to next unit upon video completion */}
      {showNextUnitModal && targetNextUnit && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 text-center relative animate-in zoom-in-95 duration-200">
            {/* Close button */}
            <button
              type="button"
              onClick={() => setShowNextUnitModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white p-1.5 rounded-full transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            {/* Radiant Icon */}
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/25 text-white text-3xl font-bold">
              ✓
            </div>

            <span className="inline-block px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 mb-2">
              LESSON COMPLETED
            </span>

            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Ready for the Next Unit?
            </h3>

            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              You&apos;ve completed <span className="font-semibold text-slate-800 dark:text-slate-200">&ldquo;{completedModalUnit?.title || activeUnit?.title}&rdquo;</span>.
            </p>

            {/* Next Unit Preview Box */}
            <div className="my-5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-left">
              <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                <span>UPCOMING NODE</span>
                <span className="text-blue-600 dark:text-blue-400">{getUnitTypeBadge(targetNextUnit.type).label}</span>
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                {targetNextUnit.title}
              </h4>
              <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>⏱ {targetNextUnit.duration_minutes || 10} Mins</span>
                <span>•</span>
                <span>Module: {targetNextUnit.moduleTitle}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <button
                type="button"
                onClick={() => setShowNextUnitModal(false)}
                className="w-full sm:w-1/2 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-xs transition-colors cursor-pointer"
              >
                Stay on this Lesson
              </button>

              <button
                type="button"
                onClick={handleConfirmNextUnit}
                className="w-full sm:w-1/2 py-2.5 px-4 rounded-xl bg-[#FF6B35] hover:bg-[#E05A28] text-white font-bold text-xs shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Proceed to Next Unit</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MANDATORY STUDENT KYC PROFILE ONBOARDING GATE (1-TIME SUBMISSION) ── */}
      {showMandatoryKycModal && (
        <div className="fixed inset-0 z-[100] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-300">
          
          {/* Subtle Dotted Matrix Texture */}
          <div 
            className="fixed inset-0 pointer-events-none opacity-15"
            style={{
              backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.35) 1.2px, transparent 1.2px)',
              backgroundSize: '24px 24px'
            }}
          />

          <div className="relative bg-white dark:bg-[#0D1526] rounded-2xl max-w-2xl w-full shadow-[0_25px_70px_-15px_rgba(0,0,0,0.6)] border border-slate-200 dark:border-slate-800 my-8 overflow-hidden">
            
            {/* Institutional Executive Header */}
            <div className="bg-gradient-to-r from-[#0F172A] via-[#172554] to-[#0F172A] px-6 sm:px-8 py-6 border-b border-slate-800 relative">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-emerald-400 shrink-0 shadow-inner">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-widest bg-amber-500/15 text-amber-300 border border-amber-400/30 mb-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    One-Time Candidate Verification • Mandatory
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                    Candidate Identity &amp; Enrollment Verification
                  </h2>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Please complete your official candidate record below. These verified details are required once to unlock your curriculum and issue your accredited certificate.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              {/* Error Notification Banner */}
              {kycError && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2.5">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="shrink-0">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>{kycError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitKyc} className="space-y-6">
                
                {/* Section 01: Official Candidate Photograph */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      01 / Candidate Profile Photograph
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">JPG, PNG • Official Record</span>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="relative w-16 h-16 rounded-xl bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 overflow-hidden shrink-0 shadow-xs">
                      {kycAvatarPreview ? (
                        <img 
                          src={kycAvatarPreview} 
                          alt="Profile preview" 
                          className="w-full h-full object-cover" 
                        />
                      ) : studentUser?.avatar_url ? (
                        <img 
                          src={studentUser.avatar_url} 
                          alt="Avatar" 
                          className="w-full h-full object-cover" 
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        Official Student Portrait
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 mb-2.5">
                        This photo will be set as your account profile picture and used on your verified candidate record.
                      </p>
                      <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs cursor-pointer border border-slate-300 dark:border-slate-600 shadow-2xs transition-colors">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="17 8 12 3 7 8" />
                          <line x1="12" y1="3" x2="12" y2="15" />
                        </svg>
                        <span>{kycAvatarPreview || studentUser?.avatar_url ? 'Change Profile Photo' : 'Upload Profile Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleKycAvatarChange}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Section 02: Dynamic Admin-Configured KYC Fields */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      02 / Candidate Verification Details
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">* Required fields</span>
                  </div>
                  <div className="space-y-4 max-h-[38vh] overflow-y-auto px-1.5 py-1.5">
                {kycFormData?.fields && kycFormData.fields.length > 0 ? (
                  kycFormData.fields.map((field) => (
                    <div key={field._id} className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                        {field.field_label}
                        {field.is_required && <span className="text-red-500 ml-1">*</span>}
                      </label>
                      
                      {field.description && (
                        <p className="text-[11px] text-slate-400">{field.description}</p>
                      )}

                      {field.field_type === 'TEXT' && (
                        <input
                          type="text"
                          required={field.is_required}
                          value={kycAnswers[field.field_name] || ''}
                          onChange={(e) =>
                            setKycAnswers({ ...kycAnswers, [field.field_name]: e.target.value })
                          }
                          placeholder={`Enter your ${field.field_label.toLowerCase()}`}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      )}

                      {field.field_type === 'NUMBER' && (
                        <input
                          type="number"
                          required={field.is_required}
                          value={kycAnswers[field.field_name] || ''}
                          onChange={(e) =>
                            setKycAnswers({ ...kycAnswers, [field.field_name]: e.target.value })
                          }
                          placeholder="e.g. 25"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      )}

                      {field.field_type === 'DATE' && (
                        <input
                          type="date"
                          required={field.is_required}
                          value={kycAnswers[field.field_name] || ''}
                          onChange={(e) =>
                            setKycAnswers({ ...kycAnswers, [field.field_name]: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      )}

                      {field.field_type === 'DROPDOWN' && (
                        <select
                          required={field.is_required}
                          value={kycAnswers[field.field_name] || ''}
                          onChange={(e) =>
                            setKycAnswers({ ...kycAnswers, [field.field_name]: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer"
                        >
                          <option value="">-- Select an option --</option>
                          {(field.options || []).map((opt, oIdx) => (
                            <option key={oIdx} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      )}

                      {field.field_type === 'TEXTAREA' && (
                        <textarea
                          required={field.is_required}
                          rows={3}
                          value={kycAnswers[field.field_name] || ''}
                          onChange={(e) =>
                            setKycAnswers({ ...kycAnswers, [field.field_name]: e.target.value })
                          }
                          placeholder={`Please enter details...`}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
                        />
                      )}

                      {field.field_type === 'FILE' && (
                        <div className="flex items-center gap-2">
                          <label className="px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-300 cursor-pointer flex items-center gap-2">
                            <span>📎 Attach File</span>
                            <input
                              type="file"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  try {
                                    showToast('Uploading document...');
                                    const res = await uploadStudentDocument(f);
                                    if (res?.success && res.data?.url) {
                                      setKycAnswers({
                                        ...kycAnswers,
                                        [field.field_name]: res.data.url
                                      });
                                      showToast('✓ Document attached successfully!');
                                    }
                                  } catch (err) {
                                    showToast('Failed to upload document.');
                                  }
                                }
                              }}
                            />
                          </label>
                          {kycAnswers[field.field_name] && (
                            <span className="text-emerald-500 text-xs font-semibold flex items-center gap-1">
                              <span>✓</span> File attached
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  /* Fallback default fields if no custom fields are created yet */
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Full Legal Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        defaultValue={studentUser?.name || ''}
                        onChange={(e) => setKycAnswers({ ...kycAnswers, full_name: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Contact Phone / WhatsApp <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="+91 9876543210"
                        defaultValue={studentUser?.phone || ''}
                        onChange={(e) => setKycAnswers({ ...kycAnswers, phone: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Current City / Location <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Bangalore, India"
                        onChange={(e) => setKycAnswers({ ...kycAnswers, city: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                      />
                    </div>
                  </div>
                )}
                  </div>
                </div>

              {/* Submit CTA */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="submit"
                  disabled={isSubmittingKyc}
                  className="w-full py-3.5 px-6 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] dark:bg-blue-600 dark:hover:bg-blue-700 text-white font-bold text-sm shadow-lg active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingKyc ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Verifying &amp; Saving Official Record...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit Verification &amp; Access Course</span>
                      <span>→</span>
                    </>
                  )}
                </button>
                <p className="text-[10px] text-center text-slate-500 mt-2.5 font-mono">
                  🔒 Encrypted &amp; stored in your permanent academic profile. Submitted once per account.
                </p>
              </div>

            </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
