'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

export type SnapPoint = 'partial' | 'full';

export interface BottomSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  initialSnap?: SnapPoint;
  allowSnapToggle?: boolean;
  onSnapChange?: (snap: SnapPoint) => void;
  desktopMode?: 'dialog' | 'sheet';
  zIndex?: number;
  headerSubContent?: React.ReactNode;
  children: React.ReactNode;
  containerClassName?: string;
}

type AnimationPhase = 'entering' | 'entered' | 'exiting' | 'closed';

/**
 * Standardized Apple HIG Adaptive Modal Component
 * - Mobile (< 768px): Native iOS Bottom Sheet with grabber bar, slide-up motion & swipe gestures.
 * - Desktop (>= 768px): macOS Popover Dialog centered with scale-in motion.
 * - Pure CSS Responsive Switching: 0 JS media lag, 0 flicking, single children instance (no Leaflet crash).
 * - Standardized Z-Index: z-[100] by default (above Navbar z-50), backdrop covers full viewport.
 */
export default function BottomSheetModal({
  isOpen,
  onClose,
  title,
  initialSnap = 'partial',
  allowSnapToggle = true,
  onSnapChange,
  desktopMode = 'dialog',
  zIndex = 100,
  headerSubContent,
  children,
  containerClassName = '',
}: BottomSheetModalProps) {
  const [animPhase, setAnimPhase] = useState<AnimationPhase>(isOpen ? 'entering' : 'closed');
  const [snap, setSnap] = useState<SnapPoint>(initialSnap);
  const touchStartYRef = useRef<number | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const updateSnap = useCallback((nextSnap: SnapPoint) => {
    setSnap(nextSnap);
    onSnapChange?.(nextSnap);
  }, [onSnapChange]);

  // Synchronize open/close state with explicit keyframe animation phases
  useEffect(() => {
    if (isOpen) {
      if (timerRef.current) clearTimeout(timerRef.current);
      updateSnap(initialSnap);
      setAnimPhase('entering');
      timerRef.current = setTimeout(() => {
        setAnimPhase('entered');
      }, 400);
    } else {
      if (animPhase === 'entering' || animPhase === 'entered') {
        if (timerRef.current) clearTimeout(timerRef.current);
        setAnimPhase('exiting');
        timerRef.current = setTimeout(() => {
          setAnimPhase('closed');
        }, 280);
      }
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isOpen, initialSnap, updateSnap]);

  // Lock body scroll stack-safely while sheet is open
  useBodyScrollLock(animPhase !== 'closed');

  // Trigger close with animation
  const handleClose = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setAnimPhase('exiting');
    timerRef.current = setTimeout(() => {
      setAnimPhase('closed');
      onClose();
    }, 280);
  }, [onClose]);

  // Close on Escape key
  useEffect(() => {
    if (animPhase === 'closed') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [animPhase, handleClose]);

  if (animPhase === 'closed') return null;

  // Touch handlers on mobile grabber bar
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null) return;
    const deltaY = e.changedTouches[0].clientY - touchStartYRef.current;
    touchStartYRef.current = null;

    if (deltaY > 80) {
      if (snap === 'full') {
        updateSnap('partial');
      } else {
        handleClose();
      }
    } else if (deltaY < -60) {
      if (snap === 'partial') {
        updateSnap('full');
      }
    }
  };

  const toggleSnap = () => {
    updateSnap(snap === 'partial' ? 'full' : 'partial');
  };

  const backdropAnimClass =
    animPhase === 'entering'
      ? 'animate-backdrop-enter pointer-events-auto'
      : animPhase === 'exiting'
      ? 'animate-backdrop-exit pointer-events-none'
      : 'opacity-100 pointer-events-auto';

  // Responsive Pure-CSS Animations: Slide-up on Mobile, Scale-in Dialog on Desktop
  const boxAnimClass =
    animPhase === 'entering'
      ? 'animate-sheet-enter md:animate-dialog-enter'
      : animPhase === 'exiting'
      ? 'animate-sheet-exit md:animate-dialog-exit'
      : 'opacity-100';

  return (
    <div
      style={{ zIndex }}
      className="fixed inset-0 flex items-end md:items-center md:justify-center p-0 md:p-6 pointer-events-auto"
    >
      {/* Apple Frosted Glass Backdrop (Covers full viewport, including Navbar) */}
      <div
        onClick={handleClose}
        onTouchMove={(e) => e.preventDefault()}
        className={`fixed inset-0 bg-slate-900/50 backdrop-blur-xs touch-none overscroll-none ${backdropAnimClass}`}
      />

      {/* Adaptive Modal Card (Mobile Bottom Sheet <-> Desktop Centered Dialog) */}
      <div
        className={`relative z-10 bg-white flex flex-col overscroll-none shadow-2xl overflow-hidden w-full transition-[max-width,height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] rounded-t-[32px] border-t md:rounded-3xl md:border border-slate-200/90 ${
          snap === 'full'
            ? 'h-[100dvh] md:h-[92vh] md:max-w-5xl md:max-h-[920px]'
            : 'h-[65vh] md:h-[86vh] md:max-w-4xl md:max-h-[820px]'
        } ${boxAnimClass} ${containerClassName}`}
      >
        {/* Mobile Grabber Touch Area (Hidden on Desktop via CSS) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="md:hidden w-full pt-3 pb-1 flex justify-center cursor-pointer select-none [transform:translateZ(0)]"
        >
          <div
            onClick={toggleSnap}
            className="w-12 h-1.5 bg-slate-300 rounded-full hover:bg-slate-400 active:bg-slate-500 transition-colors"
            title={snap === 'full' ? 'Kéo xuống để thu nhỏ' : 'Kéo lên để mở rộng'}
          />
        </div>

        {/* Modal Header Bar */}
        <div className="w-full py-2.5 sm:py-3.5 px-4 sm:px-6 bg-white border-b border-slate-200/80 shrink-0 select-none flex flex-col gap-2">
          <div className="w-full flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              {typeof title === 'string' ? (
                <h3 className="text-sm sm:text-base font-black text-slate-900 truncate tracking-tight">
                  {title}
                </h3>
              ) : (
                title
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {allowSnapToggle && (
                <button
                  type="button"
                  onClick={toggleSnap}
                  className="flex items-center gap-1 sm:gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-[#007AFF] font-bold text-xs border border-blue-200/80 shadow-xs active:scale-95 transition-all cursor-pointer"
                  title={snap === 'full' ? 'Thu nhỏ' : 'Mở rộng'}
                >
                  <span className="text-[11px] font-semibold">
                    {snap === 'full' ? 'Thu nhỏ' : 'Mở rộng'}
                  </span>
                  {snap === 'full' ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleClose}
                aria-label="Đóng"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 flex items-center justify-center font-bold shrink-0 border border-slate-200/70 shadow-xs active:scale-95 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {headerSubContent && (
            <div className="w-full pt-1">
              {headerSubContent}
            </div>
          )}
        </div>

        {/* Scrollable Content Body (Single Instance rendered directly, 0 duplicate Leaflet) */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden relative">
          {children}
        </div>
      </div>
    </div>
  );
}
