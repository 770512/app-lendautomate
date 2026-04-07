import { useEffect, useRef } from "react";

type AlertSeverity = "low" | "medium" | "high" | "critical";

interface NotificationSoundProps {
  severity: AlertSeverity;
  enabled?: boolean;
  volume?: number; // 0-1
  onPlayStart?: () => void;
  onPlayEnd?: () => void;
}

/**
 * NotificationSound Component
 * Plays alert sounds for different severity levels
 * Generates tones dynamically without requiring external audio files
 */
export function NotificationSound({
  severity,
  enabled = true,
  volume = 1,
  onPlayStart,
  onPlayEnd,
}: NotificationSoundProps) {
  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  // Sound configuration for each severity level
  const soundConfig = {
    low: { frequency: 440, duration: 500, baseVolume: 0.3 },
    medium: { frequency: 587, duration: 800, baseVolume: 0.5 },
    high: { frequency: 784, duration: 1200, baseVolume: 0.7 },
    critical: { frequency: 1047, duration: 1500, baseVolume: 0.9 },
  };

  useEffect(() => {
    // Initialize Web Audio API context on first interaction
    if (!audioContextRef.current) {
      try {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = audioContext;
      } catch (error) {
        console.warn("[NotificationSound] Web Audio API not available:", error);
      }
    }
  }, []);

  const playSound = () => {
    if (!enabled || !audioContextRef.current) return;

    const config = soundConfig[severity];
    const audioContext = audioContextRef.current;

    // Resume audio context if suspended (required by modern browsers)
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    try {
      // Create oscillator and gain nodes
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = "sine";
      oscillator.frequency.value = config.frequency;
      gainNode.gain.value = config.baseVolume * volume;

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      // Store references for cleanup
      oscillatorRef.current = oscillator;
      gainNodeRef.current = gainNode;

      // Callback on start
      onPlayStart?.();

      // Start sound
      oscillator.start(audioContext.currentTime);

      // Apply envelope (fade out)
      const fadeOutDuration = 0.1;
      gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        audioContext.currentTime + config.duration / 1000 - fadeOutDuration
      );

      // Stop sound
      oscillator.stop(audioContext.currentTime + config.duration / 1000);

      // Cleanup and callback on end
      oscillator.onended = () => {
        oscillatorRef.current = null;
        gainNodeRef.current = null;
        onPlayEnd?.();
      };
    } catch (error) {
      console.warn("[NotificationSound] Error playing sound:", error);
    }
  };

  const stopSound = () => {
    if (oscillatorRef.current) {
      try {
        oscillatorRef.current.stop();
        oscillatorRef.current = null;
        gainNodeRef.current = null;
      } catch (error) {
        console.warn("[NotificationSound] Error stopping sound:", error);
      }
    }
  };

  // Expose play/stop methods via ref
  useEffect(() => {
    // Auto-play on mount if enabled
    if (enabled) {
      playSound();
    }

    return () => {
      stopSound();
    };
  }, [enabled, severity, volume]);

  return null; // This component doesn't render anything
}

/**
 * Hook to play notification sounds
 */
export function useNotificationSound() {
  const audioContextRef = useRef<AudioContext | null>(null);

  const playSound = (severity: AlertSeverity, options?: { volume?: number }) => {
    if (!audioContextRef.current) {
      try {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = audioContext;
      } catch (error) {
        console.warn("[useNotificationSound] Web Audio API not available:", error);
        return;
      }
    }

    const config = {
      low: { frequency: 440, duration: 500, baseVolume: 0.3 },
      medium: { frequency: 587, duration: 800, baseVolume: 0.5 },
      high: { frequency: 784, duration: 1200, baseVolume: 0.7 },
      critical: { frequency: 1047, duration: 1500, baseVolume: 0.9 },
    };

    const soundConfig = config[severity];
    const audioContext = audioContextRef.current;
    const volume = options?.volume ?? 1;

    // Resume audio context if suspended
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    try {
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = "sine";
      oscillator.frequency.value = soundConfig.frequency;
      gainNode.gain.value = soundConfig.baseVolume * volume;

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.start(audioContext.currentTime);

      // Fade out
      const fadeOutDuration = 0.1;
      gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        audioContext.currentTime + soundConfig.duration / 1000 - fadeOutDuration
      );

      oscillator.stop(audioContext.currentTime + soundConfig.duration / 1000);
    } catch (error) {
      console.warn("[useNotificationSound] Error playing sound:", error);
    }
  };

  return { playSound };
}
