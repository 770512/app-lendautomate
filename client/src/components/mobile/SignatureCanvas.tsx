import { useRef, useEffect, useState } from 'react';
import { RotateCcw, Download, Check } from 'lucide-react';
import { useHapticFeedback } from '@/hooks/useTouchGestures';

/**
 * E-Signature Canvas Component
 * 
 * Features:
 * - Touch-based signature capture
 * - Real-time preview
 * - Clear and retry
 * - Export as image
 * - Pressure sensitivity support
 */

interface SignatureCanvasProps {
  onSignatureChange?: (dataUrl: string) => void;
  onSignatureComplete?: (dataUrl: string) => void;
  width?: number;
  height?: number;
  disabled?: boolean;
}

export default function SignatureCanvas({
  onSignatureChange,
  onSignatureComplete,
  width = 400,
  height = 200,
  disabled = false,
}: SignatureCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const [lineWidth, setLineWidth] = useState(2);
  const { triggerHaptic } = useHapticFeedback();

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = width;
    canvas.height = height;

    // Set drawing properties
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = '#1f2937';

    // Fill with white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Draw border
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, width, height);
  }, [width, height, lineWidth]);

  const startDrawing = (e: React.TouchEvent | React.MouseEvent) => {
    if (disabled || isEmpty === false) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    triggerHaptic('light');
    setIsDrawing(true);
    setIsEmpty(false);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((e as React.TouchEvent).touches?.[0]?.clientX || (e as React.MouseEvent).clientX) - rect.left;
    const y = ((e as React.TouchEvent).touches?.[0]?.clientY || (e as React.MouseEvent).clientY) - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isDrawing || disabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((e as React.TouchEvent).touches?.[0]?.clientX || (e as React.MouseEvent).clientX) - rect.left;
    const y = ((e as React.TouchEvent).touches?.[0]?.clientY || (e as React.MouseEvent).clientY) - rect.top;

    // Support pressure sensitivity for touch
    if ((e as React.TouchEvent).touches) {
      const touch = (e as React.TouchEvent).touches[0];
      const pressure = (touch as any).force || 0.5;
      ctx.lineWidth = lineWidth * (0.5 + pressure);
    }

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;

    setIsDrawing(false);
    triggerHaptic('light');

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.closePath();

    // Get signature data
    const dataUrl = canvas.toDataURL('image/png');
    onSignatureChange?.(dataUrl);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    triggerHaptic('medium');

    // Clear canvas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Redraw border
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, width, height);

    setIsEmpty(true);
    setIsDrawing(false);
  };

  const downloadSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    triggerHaptic('medium');

    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `signature-${Date.now()}.png`;
    link.click();
  };

  const submitSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas || isEmpty) return;

    triggerHaptic('heavy');
    const dataUrl = canvas.toDataURL('image/png');
    onSignatureComplete?.(dataUrl);
  };

  return (
    <div className="w-full space-y-3">
      {/* Canvas */}
      <div className="border-2 border-gray-300 rounded-lg overflow-hidden bg-white">
        <canvas
          ref={canvasRef}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          className={`w-full touch-none ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-crosshair'}`}
          style={{ display: 'block' }}
        />
      </div>

      {/* Instructions */}
      <div className="text-xs text-gray-600 text-center">
        {isEmpty ? 'Sign above' : 'Signature captured'}
      </div>

      {/* Line Width Control */}
      <div className="flex items-center gap-2">
        <label className="text-xs text-gray-600 font-medium">Line Width:</label>
        <input
          type="range"
          min="1"
          max="5"
          value={lineWidth}
          onChange={(e) => setLineWidth(Number(e.target.value))}
          className="flex-1"
          disabled={disabled}
        />
        <span className="text-xs text-gray-600 w-6">{lineWidth}px</span>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={clearSignature}
          disabled={isEmpty || disabled}
          className="py-2 px-3 border border-gray-300 rounded-lg text-gray-700 font-semibold text-sm active:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
        >
          <RotateCcw className="w-4 h-4" />
          Clear
        </button>

        <button
          onClick={downloadSignature}
          disabled={isEmpty || disabled}
          className="py-2 px-3 border border-gray-300 rounded-lg text-gray-700 font-semibold text-sm active:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
        >
          <Download className="w-4 h-4" />
          Save
        </button>

        <button
          onClick={submitSignature}
          disabled={isEmpty || disabled}
          className="py-2 px-3 bg-blue-600 text-white rounded-lg font-semibold text-sm active:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
        >
          <Check className="w-4 h-4" />
          Submit
        </button>
      </div>

      {/* Status */}
      {!isEmpty && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-2 text-xs text-green-800 text-center font-medium">
          ✓ Signature ready to submit
        </div>
      )}
    </div>
  );
}
