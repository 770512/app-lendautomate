import { useRef, useEffect, useState } from 'react';

/**
 * Custom hook for handling touch gestures on mobile devices
 * 
 * Supports:
 * - Swipe left/right
 * - Swipe up/down
 * - Long press
 * - Double tap
 * - Pinch zoom
 */

export interface TouchGestureHandlers {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  onLongPress?: () => void;
  onDoubleTap?: () => void;
  onPinch?: (scale: number) => void;
}

interface TouchPoint {
  x: number;
  y: number;
  time: number;
}

const SWIPE_THRESHOLD = 50; // pixels
const SWIPE_DURATION = 500; // milliseconds
const LONG_PRESS_DURATION = 500; // milliseconds
const DOUBLE_TAP_DURATION = 300; // milliseconds

export function useTouchGestures(
  ref: React.RefObject<HTMLElement>,
  handlers: TouchGestureHandlers
) {
  const touchStartRef = useRef<TouchPoint | null>(null);
  const touchEndRef = useRef<TouchPoint | null>(null);
  const lastTapRef = useRef<number>(0);
  const longPressTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isTouching, setIsTouching] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
      };
      setIsTouching(true);

      // Set long press timeout
      if (handlers.onLongPress) {
        longPressTimeoutRef.current = setTimeout(() => {
          handlers.onLongPress?.();
        }, LONG_PRESS_DURATION);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const touch = e.changedTouches[0];
      touchEndRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
      };
      setIsTouching(false);

      // Clear long press timeout
      if (longPressTimeoutRef.current) {
        clearTimeout(longPressTimeoutRef.current);
        longPressTimeoutRef.current = null;
      }

      // Handle gestures
      if (touchStartRef.current && touchEndRef.current) {
        const startX = touchStartRef.current.x;
        const startY = touchStartRef.current.y;
        const endX = touchEndRef.current.x;
        const endY = touchEndRef.current.y;
        const duration = touchEndRef.current.time - touchStartRef.current.time;

        // Swipe detection
        if (duration < SWIPE_DURATION) {
          const diffX = startX - endX;
          const diffY = startY - endY;

          // Horizontal swipe
          if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > SWIPE_THRESHOLD) {
            if (diffX > 0) {
              handlers.onSwipeLeft?.();
            } else {
              handlers.onSwipeRight?.();
            }
          }
          // Vertical swipe
          else if (Math.abs(diffY) > Math.abs(diffX) && Math.abs(diffY) > SWIPE_THRESHOLD) {
            if (diffY > 0) {
              handlers.onSwipeUp?.();
            } else {
              handlers.onSwipeDown?.();
            }
          }
        }

        // Double tap detection
        const now = Date.now();
        if (now - lastTapRef.current < DOUBLE_TAP_DURATION) {
          handlers.onDoubleTap?.();
        }
        lastTapRef.current = now;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      // Clear long press on movement
      if (longPressTimeoutRef.current) {
        clearTimeout(longPressTimeoutRef.current);
        longPressTimeoutRef.current = null;
      }

      // Handle pinch zoom
      if (e.touches.length === 2 && handlers.onPinch) {
        const touch1 = e.touches[0];
        const touch2 = e.touches[1];

        const distance = Math.hypot(
          touch2.clientX - touch1.clientX,
          touch2.clientY - touch1.clientY
        );

        // Store previous distance or calculate scale
        const scale = distance / 100; // Normalize to reasonable scale
        handlers.onPinch(scale);
      }
    };

    element.addEventListener('touchstart', handleTouchStart);
    element.addEventListener('touchend', handleTouchEnd);
    element.addEventListener('touchmove', handleTouchMove);

    return () => {
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchend', handleTouchEnd);
      element.removeEventListener('touchmove', handleTouchMove);

      if (longPressTimeoutRef.current) {
        clearTimeout(longPressTimeoutRef.current);
      }
    };
  }, [handlers]);

  return { isTouching };
}

/**
 * Hook for handling haptic feedback on mobile devices
 */
export function useHapticFeedback() {
  const triggerHaptic = (type: 'light' | 'medium' | 'heavy' = 'medium') => {
    if ('vibrate' in navigator) {
      const patterns: Record<string, number | number[]> = {
        light: 10,
        medium: 20,
        heavy: 30,
      };
      navigator.vibrate(patterns[type]);
    }
  };

  return { triggerHaptic };
}

/**
 * Hook for detecting device orientation
 */
export function useDeviceOrientation() {
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');

  useEffect(() => {
    const handleOrientationChange = () => {
      const isPortrait = window.innerHeight > window.innerWidth;
      setOrientation(isPortrait ? 'portrait' : 'landscape');
    };

    window.addEventListener('orientationchange', handleOrientationChange);
    window.addEventListener('resize', handleOrientationChange);

    // Initial check
    handleOrientationChange();

    return () => {
      window.removeEventListener('orientationchange', handleOrientationChange);
      window.removeEventListener('resize', handleOrientationChange);
    };
  }, []);

  return { orientation };
}

/**
 * Hook for managing mobile viewport meta tag
 */
export function useMobileViewport() {
  useEffect(() => {
    const viewport = document.querySelector('meta[name="viewport"]');
    if (viewport) {
      viewport.setAttribute(
        'content',
        'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes'
      );
    }
  }, []);
}
