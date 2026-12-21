import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, RefreshCw, X } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';

export type ClockActionType = 'clock-in' | 'clock-out';

interface ClockPhotoModalProps {
  open: boolean;
  action: ClockActionType;
  onClose: () => void;
  onConfirm: (photoDataUrl: string, timestamp: number) => void;
}

const formatClockTime = (ms: number) =>
  new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/**
 * Verification selfie modal triggered on Clock In and Clock Out.
 * Uses the live webcam to capture a selfie before recording the timestamp.
 */
export const ClockPhotoModal: React.FC<ClockPhotoModalProps> = ({ open, action, onClose, onConfirm }) => {
  const { isDark } = useTheme();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const isClockIn = action === 'clock-in';
  const title = isClockIn ? 'Clock In — Take Selfie' : 'Clock Out — Take Selfie';
  const confirmLabel = isClockIn ? 'Confirm Clock In' : 'Confirm Clock Out';

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopStream();
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera is not supported in this browser or context. Please use HTTPS or localhost.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        try {
          await video.play();
        } catch {
          // autoPlay + onCanPlay will handle playback if play() is interrupted
        }
        if (video.readyState >= 2) {
          setCameraReady(true);
        }
      }
    } catch {
      setCameraError('Camera permission denied or no camera detected. Allow camera access and click Retry.');
    }
  }, [stopStream]);

  useEffect(() => {
    if (!open) {
      stopStream();
      setCapturedPhoto(null);
      setCameraError(null);
      return;
    }

    setCapturedPhoto(null);
    startCamera();
    const timer = window.setInterval(() => setNow(Date.now()), 1000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('keydown', onKeyDown);
      stopStream();
    };
  }, [open, onClose, startCamera, stopStream]);

  if (!open) return null;

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !cameraReady) return;
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Mirror horizontally to match the selfie preview
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedPhoto(dataUrl);
    stopStream();
  };

  const handleRetake = () => {
    setCapturedPhoto(null);
    startCamera();
  };

  const handleConfirm = () => {
    if (!capturedPhoto) return;
    onConfirm(capturedPhoto, Date.now());
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clock-photo-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden transition-colors ${
          isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-3 px-5 py-4 border-b ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isClockIn
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              }`}
            >
              <Camera className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 id="clock-photo-modal-title" className="text-sm font-bold leading-tight truncate">
                {title}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isClockIn
                  ? 'Take a selfie to record your shift start time'
                  : 'Take a selfie to record clock-out and work duration'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close selfie verification"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera / Preview Viewport */}
        <div className="p-5 space-y-4">
          <div
            className={`relative aspect-[4/3] w-full rounded-xl overflow-hidden border flex items-center justify-center ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
            }`}
          >
            {capturedPhoto ? (
              <img src={capturedPhoto} alt="Captured verification selfie" className="w-full h-full object-cover" />
            ) : cameraError ? (
              <div className="px-6 text-center space-y-3">
                <div className="mx-auto w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500">
                  <Camera className="w-5 h-5" />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{cameraError}</p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#1d3fae] text-white hover:brightness-110 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Camera</span>
                </button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  onLoadedMetadata={() => setCameraReady(true)}
                  onCanPlay={() => setCameraReady(true)}
                  className="w-full h-full object-cover -scale-x-100"
                />
                {!cameraReady && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                    Starting camera…
                  </div>
                )}
              </>
            )}

            {/* Live timestamp pill */}
            <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md bg-slate-950/75 text-white text-[11px] font-mono font-semibold backdrop-blur-xs">
              {formatClockTime(now)}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-2.5">
            {capturedPhoto ? (
              <>
                <button
                  type="button"
                  onClick={handleRetake}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    isDark
                      ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retake</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white transition cursor-pointer ${
                    isClockIn ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-[#1d3fae] hover:brightness-110'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{confirmLabel}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!cameraReady}
                onClick={handleCapture}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#1d3fae] text-white hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Take Selfie</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
