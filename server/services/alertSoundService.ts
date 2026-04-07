/**
 * Alert Sound Notification Service
 * Manages sound notifications for different alert severities
 */

export type AlertSeverity = "low" | "medium" | "high" | "critical";

interface SoundConfig {
  enabled: boolean;
  volume: number; // 0-1
  duration: number; // milliseconds
  frequency: number; // Hz for tone generation
}

const SOUND_CONFIGS: Record<AlertSeverity, SoundConfig> = {
  low: {
    enabled: true,
    volume: 0.3,
    duration: 500,
    frequency: 440, // A4
  },
  medium: {
    enabled: true,
    volume: 0.5,
    duration: 800,
    frequency: 587, // D5
  },
  high: {
    enabled: true,
    volume: 0.7,
    duration: 1200,
    frequency: 784, // G5
  },
  critical: {
    enabled: true,
    volume: 0.9,
    duration: 1500,
    frequency: 1047, // C6
  },
};

/**
 * Generate a base64-encoded WAV file for the alert sound
 * This creates a simple sine wave tone that can be played in the browser
 */
export function generateAlertTone(severity: AlertSeverity): string {
  const config = SOUND_CONFIGS[severity];
  const sampleRate = 44100;
  const samples = Math.floor((config.duration / 1000) * sampleRate);
  const audioBuffer = new Float32Array(samples);

  // Generate sine wave
  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    const amplitude = config.volume * Math.sin(2 * Math.PI * config.frequency * t);
    
    // Apply envelope (fade in and out)
    const fadeInDuration = 0.05;
    const fadeOutDuration = 0.1;
    let envelope = 1;

    if (t < fadeInDuration) {
      envelope = t / fadeInDuration;
    } else if (t > config.duration / 1000 - fadeOutDuration) {
      envelope = (config.duration / 1000 - t) / fadeOutDuration;
    }

    audioBuffer[i] = amplitude * envelope;
  }

  // Convert to WAV format
  const wavData = audioBufferToWav(audioBuffer, sampleRate);
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...new Uint8Array(wavData)))}`;
}

/**
 * Convert audio buffer to WAV format
 */
function audioBufferToWav(audioBuffer: Float32Array, sampleRate: number): ArrayBuffer {
  const numChannels = 1;
  const length = audioBuffer.length * numChannels * 2 + 36;
  const arrayBuffer = new ArrayBuffer(44 + length);
  const view = new DataView(arrayBuffer);
  const channels = [audioBuffer];

  // WAV file header
  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + length, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2 * numChannels, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, length, true);

  // Write audio data
  let offset = 44;
  for (let i = 0; i < audioBuffer.length; i++) {
    view.setInt16(offset, audioBuffer[i] < 0 ? audioBuffer[i] * 0x8000 : audioBuffer[i] * 0x7fff, true);
    offset += 2;
  }

  return arrayBuffer;
}

/**
 * Get sound configuration for a severity level
 */
export function getSoundConfig(severity: AlertSeverity): SoundConfig {
  return SOUND_CONFIGS[severity];
}

/**
 * Update sound configuration for a severity level
 */
export function updateSoundConfig(
  severity: AlertSeverity,
  config: Partial<SoundConfig>
): void {
  SOUND_CONFIGS[severity] = {
    ...SOUND_CONFIGS[severity],
    ...config,
  };
}

/**
 * Check if sound notifications are enabled for a severity
 */
export function isSoundEnabled(severity: AlertSeverity): boolean {
  return SOUND_CONFIGS[severity].enabled;
}

/**
 * Disable sound notifications for a severity
 */
export function disableSoundForSeverity(severity: AlertSeverity): void {
  SOUND_CONFIGS[severity].enabled = false;
}

/**
 * Enable sound notifications for a severity
 */
export function enableSoundForSeverity(severity: AlertSeverity): void {
  SOUND_CONFIGS[severity].enabled = true;
}
