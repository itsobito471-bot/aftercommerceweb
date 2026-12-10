"use client";

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { getFullVideoUrl } from '@/components/course-builder/LearningUnitForm';

export interface SecureVideoPlayerProps {
  src: string;
  title?: string;
  candidateName?: string;
  candidateEmail?: string;
  onVideoComplete?: () => void;
  isAlreadyCompleted?: boolean;
}

export const SecureVideoPlayer: React.FC<SecureVideoPlayerProps> = ({
  src,
  title,
  candidateName = 'Enrolled Student',
  candidateEmail = 'student@aftercommerce.com',
  onVideoComplete,
  isAlreadyCompleted = false
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const endedTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Player state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [bufferedEnd, setBufferedEnd] = useState<number>(0);
  const [hasCompleted, setHasCompleted] = useState<boolean>(isAlreadyCompleted);
  const [isSpeedMenuOpen, setIsSpeedMenuOpen] = useState<boolean>(false);
  const [skipNotice, setSkipNotice] = useState<string | null>(null);

  // Anti-Recording & Anti-Screenshot state
  const [securityBlocked, setSecurityBlocked] = useState<boolean>(false);
  const [securityReason, setSecurityReason] = useState<string>('');
  const [watermarkPos, setWatermarkPos] = useState<{ x: number; y: number }>({ x: 12, y: 15 });
  const [watermarkTime, setWatermarkTime] = useState<string>('');

  const resolvedVideoUrl = getFullVideoUrl(src);

  // Format time utility (mm:ss or hh:mm:ss)
  const formatTime = (seconds: number): string => {
    if (isNaN(seconds) || seconds < 0) return '00:00';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 1. Dynamic Floating Watermark to prevent screen recording / leaks
  useEffect(() => {
    const updateWatermark = () => {
      // Drift to random quadrant every 8 seconds
      const randX = Math.floor(Math.random() * 60) + 10; // 10% - 70%
      const randY = Math.floor(Math.random() * 65) + 10; // 10% - 75%
      setWatermarkPos({ x: randX, y: randY });
      setWatermarkTime(new Date().toLocaleTimeString('en-US', { hour12: false }));
    };

    updateWatermark();
    const interval = setInterval(updateWatermark, 8000);
    return () => clearInterval(interval);
  }, []);

  // 2. Anti-Screenshot & Screen Capture Protection Listeners
  useEffect(() => {
    const triggerSecurityShield = (reason: string) => {
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
      setSecurityReason(reason);
      setSecurityBlocked(true);

      setTimeout(() => {
        setSecurityBlocked(false);
      }, 3500);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // PrintScreen on Windows / Linux
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        e.preventDefault();
        triggerSecurityShield('Screenshot capture is prohibited by course copyright policy.');
        return;
      }

      // macOS Command + Shift + 3 / 4 / 5 (Screenshot shortcuts)
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && ['3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        triggerSecurityShield('Screen recording and captures are strictly restricted.');
        return;
      }

      // Inspect elements / DevTools keys (F12, Ctrl+Shift+I, Ctrl+Shift+C, Ctrl+Shift+J)
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'i', 'C', 'c', 'J', 'j'].includes(e.key)) ||
        ((e.ctrlKey || e.metaKey) && ['u', 'U'].includes(e.key))
      ) {
        e.preventDefault();
        triggerSecurityShield('Developer tools inspection restricted during video stream.');
        return;
      }

      // Quick keyboard shortcuts for video controls
      if (e.code === 'Space' && containerRef.current?.contains(document.activeElement)) {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowLeft') {
        skipSeconds(-5);
      } else if (e.code === 'ArrowRight') {
        skipSeconds(5);
      }
    };

    const handleWindowBlur = () => {
      // If window blurs (e.g. user toggles screen recording app / snipping tool), pause video
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (endedTimeoutRef.current) {
        clearTimeout(endedTimeoutRef.current);
      }
    };
  }, []);

  // Reset pending completion timer if the video source changes
  useEffect(() => {
    if (endedTimeoutRef.current) {
      clearTimeout(endedTimeoutRef.current);
      endedTimeoutRef.current = null;
    }
    setHasCompleted(isAlreadyCompleted);
  }, [src, isAlreadyCompleted]);

  // 3. Auto-hide controls after inactivity
  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
        setIsSpeedMenuOpen(false);
      }
    }, 2800);
  };

  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  }, []);

  // 4. 5-Second Skip Functionality (Backward / Forward)
  const skipSeconds = useCallback((seconds: number) => {
    if (!videoRef.current) return;
    const newTime = Math.min(Math.max(videoRef.current.currentTime + seconds, 0), duration || 10000);
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    setSkipNotice(seconds > 0 ? '+5s' : '-5s');
    setTimeout(() => setSkipNotice(null), 800);
  }, [duration]);

  // Handle Video Time Update
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const curr = videoRef.current.currentTime;
    setCurrentTime(curr);

    // Buffer range
    if (videoRef.current.buffered.length > 0) {
      try {
        const bufferedTime = videoRef.current.buffered.end(videoRef.current.buffered.length - 1);
        setBufferedEnd(bufferedTime);
      } catch {
        // Safe buffer check
      }
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setHasCompleted(true);
    if (endedTimeoutRef.current) {
      clearTimeout(endedTimeoutRef.current);
    }
    if (onVideoComplete) {
      // Wait 2.5 seconds after the video finishes before showing the Next Unit modal
      endedTimeoutRef.current = setTimeout(() => {
        onVideoComplete();
      }, 2500);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const seekTime = parseFloat(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = seekTime;
      setCurrentTime(seekTime);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (videoRef.current) {
      videoRef.current.volume = val;
      videoRef.current.muted = val === 0;
      setIsMuted(val === 0);
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    const nextMuted = !isMuted;
    videoRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      setVolume(0.5);
      videoRef.current.volume = 0.5;
    }
  };

  const handleSpeedSelect = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
    setIsSpeedMenuOpen(false);
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? (bufferedEnd / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      onContextMenu={(e) => e.preventDefault()}
      className="relative w-full aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl select-none group border border-slate-800 focus:outline-none"
      tabIndex={0}
      style={{ WebkitUserSelect: 'none', userSelect: 'none' }}
    >
      {/* HTML5 Native Video with Download Disabled */}
      <video
        ref={videoRef}
        src={resolvedVideoUrl}
        preload="metadata"
        playsInline
        controlsList="nodownload noplaybackrate noremoteplayback"
        disablePictureInPicture
        onContextMenu={(e) => e.preventDefault()}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={() => {
          if (videoRef.current) {
            setDuration(videoRef.current.duration);
          }
        }}
        onEnded={handleEnded}
        onClick={togglePlay}
        className="w-full h-full object-contain cursor-pointer"
      />

      {/* 5-Second Skip Visual Feedback Badge */}
      {skipNotice && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
          <div className="px-5 py-3 rounded-full bg-black/80 backdrop-blur-md border border-white/20 text-white font-mono font-bold text-xl flex items-center gap-2 animate-ping">
            {skipNotice === '+5s' ? (
              <>
                <span>⏩</span>
                <span>+5 SECONDS</span>
              </>
            ) : (
              <>
                <span>⏪</span>
                <span>-5 SECONDS</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Dynamic Floating Watermark (DRM Anti-Screen Recording Defense) */}
      <div
        className="absolute pointer-events-none z-20 select-none transition-all duration-1000 ease-in-out"
        style={{
          left: `${watermarkPos.x}%`,
          top: `${watermarkPos.y}%`,
          transform: 'translate(-50%, -50%)',
          opacity: 0.35
        }}
      >
        <div className="flex flex-col items-start bg-black/40 px-3 py-1.5 rounded-lg border border-white/10 backdrop-blur-xs text-[11px] font-mono text-white/90 leading-tight">
          <div className="font-semibold text-emerald-400">{candidateName}</div>
          <div className="text-slate-300">{candidateEmail}</div>
          <div className="text-[9px] text-slate-400 mt-0.5">AC-DRM PROTECTED • {watermarkTime}</div>
        </div>
      </div>

      {/* Security Privacy Shield (Anti-Screenshot / Anti-Screen Recording) */}
      {securityBlocked && (
        <div className="absolute inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center text-center p-6 select-none animate-fadeIn">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-3xl mb-4 text-rose-500">
            🔒
          </div>
          <h3 className="text-xl font-bold text-white mb-2 tracking-tight">Protected Course Material</h3>
          <p className="text-sm text-slate-300 max-w-md mb-4 leading-relaxed font-sans">
            {securityReason || 'Screen capture and external recording tools are disabled to protect proprietary instructional rights.'}
          </p>
          <div className="px-4 py-2 rounded-full bg-slate-900 border border-slate-700 text-xs font-mono text-emerald-400">
            Student Watermark Attached: {candidateEmail}
          </div>
        </div>
      )}

      {/* Center Big Play Button (when paused) */}
      {!isPlaying && !securityBlocked && (
        <div
          onClick={togglePlay}
          className="absolute inset-0 flex items-center justify-center cursor-pointer bg-black/30 backdrop-blur-[2px] transition-all z-20"
        >
          <button
            type="button"
            className="w-20 h-20 rounded-full bg-blue-600/90 hover:bg-blue-600 text-white flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-all border border-blue-400/40"
            title="Play Video"
          >
            <svg className="w-9 h-9 fill-current translate-x-0.5" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        </div>
      )}

      {/* Completed Checkmark Toast Overlay */}
      {hasCompleted && (
        <div className="absolute top-4 right-4 z-20 pointer-events-none">
          <div className="px-3.5 py-1.5 rounded-full bg-emerald-500/90 text-white font-mono text-xs font-semibold flex items-center gap-2 shadow-lg backdrop-blur-md border border-emerald-300/30 animate-bounce">
            <span>✓</span>
            <span>Unit Completed & Saved</span>
          </div>
        </div>
      )}

      {/* Custom Video Controls Bar */}
      <div
        className={`absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-4 pb-3 pt-8 transition-opacity duration-300 ${
          showControls || !isPlaying ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Scrub Bar */}
        <div className="relative w-full h-2 mb-3 flex items-center group/scrub cursor-pointer">
          {/* Background rail */}
          <div className="absolute inset-x-0 h-1.5 rounded-full bg-white/20 overflow-hidden">
            {/* Buffered track */}
            <div
              className="h-full bg-white/30 transition-all duration-200"
              style={{ width: `${bufferedPercent}%` }}
            />
          </div>
          {/* Played track */}
          <div
            className="absolute left-0 h-1.5 rounded-full bg-blue-500 transition-all duration-75"
            style={{ width: `${progressPercent}%` }}
          />
          {/* Scrub input */}
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            title="Seek timeline"
          />
        </div>

        {/* Action Controls Row */}
        <div className="flex items-center justify-between gap-3 text-white">
          {/* Left Controls: Play/Pause, -5s, +5s, Volume, Time */}
          <div className="flex items-center gap-3">
            {/* Play/Pause */}
            <button
              type="button"
              onClick={togglePlay}
              className="p-1.5 hover:text-blue-400 transition-colors"
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            >
              {isPlaying ? (
                <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
                  <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                </svg>
              ) : (
                <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            {/* 5-SECOND SKIP BACKWARD BUTTON */}
            <button
              type="button"
              onClick={() => skipSeconds(-5)}
              className="relative p-1.5 hover:text-blue-400 transition-colors flex items-center justify-center group/skip"
              title="Skip backward 5 seconds (←)"
            >
              <svg className="w-6 h-6 stroke-current stroke-2 fill-none" viewBox="0 0 24 24">
                <path d="M12.5 3a9 9 0 1 0 8.5 6" />
                <path d="M12.5 3v5h5" />
              </svg>
              <span className="absolute text-[8px] font-mono font-bold tracking-tighter top-[8px]">5</span>
            </button>

            {/* 5-SECOND SKIP FORWARD BUTTON */}
            <button
              type="button"
              onClick={() => skipSeconds(5)}
              className="relative p-1.5 hover:text-blue-400 transition-colors flex items-center justify-center group/skip"
              title="Skip forward 5 seconds (→)"
            >
              <svg className="w-6 h-6 stroke-current stroke-2 fill-none" viewBox="0 0 24 24">
                <path d="M11.5 3a9 9 0 1 1-8.5 6" />
                <path d="M11.5 3v5h-5" />
              </svg>
              <span className="absolute text-[8px] font-mono font-bold tracking-tighter top-[8px]">5</span>
            </button>

            {/* Volume Control */}
            <div className="flex items-center gap-1.5 group/vol">
              <button
                type="button"
                onClick={toggleMute}
                className="p-1 hover:text-blue-400 transition-colors"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? (
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                  </svg>
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-16 h-1 rounded bg-white/30 accent-blue-500 cursor-pointer"
                title="Volume slider"
              />
            </div>

            {/* Timestamp */}
            <div className="text-xs font-mono text-slate-300 ml-2">
              <span className="text-white font-semibold">{formatTime(currentTime)}</span>
              <span className="text-slate-500 mx-1">/</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Right Controls: Playback Speed, DRM Badge, Fullscreen */}
          <div className="flex items-center gap-3">
            {/* Playback Speed Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsSpeedMenuOpen(!isSpeedMenuOpen)}
                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs font-mono font-medium transition-colors"
                title="Playback Speed"
              >
                {playbackRate}x
              </button>
              {isSpeedMenuOpen && (
                <div className="absolute bottom-full right-0 mb-2 w-24 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1 z-40 text-xs font-mono">
                  {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => handleSpeedSelect(rate)}
                      className={`w-full text-left px-3 py-1.5 hover:bg-blue-600/30 transition-colors flex items-center justify-between ${
                        playbackRate === rate ? 'text-blue-400 font-bold bg-blue-500/10' : 'text-slate-300'
                      }`}
                    >
                      <span>{rate}x</span>
                      {playbackRate === rate && <span>✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* DRM Indicator */}
            <div className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>DRM SECURE</span>
            </div>

            {/* Fullscreen Button */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 hover:text-blue-400 transition-colors"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? (
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-14v3h3v2h-5V5h2z" />
                </svg>
              ) : (
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
