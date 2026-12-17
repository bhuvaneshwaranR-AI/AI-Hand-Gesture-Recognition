import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  Camera,
  CameraOff,
  MousePointer,
  Hand,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import {
  DrawingLayer,
  GestureType,
  HandLandmark,
  ToolSettings,
} from '../types/drawing';
import { recognizeGesture, PointSmoother } from '../utils/handDetection';

interface DrawingCanvasProps {
  settings: ToolSettings;
  layers: DrawingLayer[];
  activeLayerId: string;
  onGestureChange: (gesture: GestureType) => void;
  onSaveSnapshot: (dataUrl: string) => void;
  onLayersModified: () => void;
}

type CameraStatus = 'off' | 'requesting' | 'active' | 'error';
type TrackingStatus = 'idle' | 'loading' | 'ready' | 'error';

function formatCameraError(err: any): string {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera permission was blocked by the browser. Allow camera access in your browser address bar, then click Turn On Camera.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No webcam was detected on this device. Connect a camera and click Turn On Camera, or use the Mouse Simulator.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your webcam is currently in use by another app or tab. Close the other app and click Turn On Camera.';
  }
  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return 'The requested video resolution was not supported. Click Turn On Camera to connect using default settings.';
  }
  if (name === 'SecurityError') {
    return 'Camera access requires a secure HTTPS context with camera permissions enabled.';
  }
  return err?.message || 'Unable to turn on the camera. Check your browser permissions or try the Mouse Simulator.';
}

export const DrawingCanvas: React.FC<DrawingCanvasProps> = ({
  settings,
  layers,
  activeLayerId,
  onGestureChange,
  onSaveSnapshot,
  onLayersModified,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement>(null);

  // Status & Telemetry
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('off');
  const [trackingStatus, setTrackingStatus] = useState<TrackingStatus>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [currentGesture, setCurrentGesture] = useState<GestureType>('NONE');
  const [fps, setFps] = useState<number>(0);
  const [confidence, setConfidence] = useState<number>(0);
  const [handedness, setHandedness] = useState<'Left' | 'Right'>('Right');
  const [isSimulatorMode, setIsSimulatorMode] = useState<boolean>(false);

  // Refs to prevent stale closures inside MediaPipe callbacks and rAF loop
  const settingsRef = useRef(settings);
  const layersRef = useRef(layers);
  const activeLayerIdRef = useRef(activeLayerId);
  const onGestureChangeRef = useRef(onGestureChange);
  const onSaveSnapshotRef = useRef(onSaveSnapshot);
  const onLayersModifiedRef = useRef(onLayersModified);
  const isSimulatorModeRef = useRef(isSimulatorMode);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);
  useEffect(() => {
    activeLayerIdRef.current = activeLayerId;
  }, [activeLayerId]);
  useEffect(() => {
    onGestureChangeRef.current = onGestureChange;
  }, [onGestureChange]);
  useEffect(() => {
    onSaveSnapshotRef.current = onSaveSnapshot;
  }, [onSaveSnapshot]);
  useEffect(() => {
    onLayersModifiedRef.current = onLayersModified;
  }, [onLayersModified]);
  useEffect(() => {
    isSimulatorModeRef.current = isSimulatorMode;
  }, [isSimulatorMode]);

  // Drawing & pipeline refs
  const prevPointRef = useRef<{ x: number; y: number } | null>(null);
  const rainbowHueRef = useRef<number>(0);
  const smootherRef = useRef<PointSmoother>(new PointSmoother(0.42));
  const saveCooldownRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(performance.now());
  const fpsSmoothedRef = useRef<number>(30);
  const mediaPipeHandsRef = useRef<any>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const isProcessingFrameRef = useRef<boolean>(false);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const pollTimerRef = useRef<number | null>(null);

  // Internal layer canvas references
  const layerCanvasesRef = useRef<{ [id: string]: HTMLCanvasElement | null }>({});

  const drawSkeleton = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      landmarks: HandLandmark[],
      w: number,
      h: number
    ) => {
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.7)';
      ctx.fillStyle = 'rgba(236, 72, 153, 0.9)';

      const CONNECTIONS = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [5, 9], [9, 10], [10, 11], [11, 12],
        [9, 13], [13, 14], [14, 15], [15, 16],
        [13, 17], [17, 18], [18, 19], [19, 20],
        [0, 17],
      ];

      CONNECTIONS.forEach(([i, j]) => {
        const p1x = (1 - landmarks[i].x) * w;
        const p1y = landmarks[i].y * h;
        const p2x = (1 - landmarks[j].x) * w;
        const p2y = landmarks[j].y * h;

        ctx.beginPath();
        ctx.moveTo(p1x, p1y);
        ctx.lineTo(p2x, p2y);
        ctx.stroke();
      });

      landmarks.forEach((lm) => {
        const px = (1 - lm.x) * w;
        const py = lm.y * h;
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    },
    []
  );

  const drawCursor = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      gesture: GestureType,
      x: number,
      y: number
    ) => {
      const currentSettings = settingsRef.current;
      ctx.save();
      if (gesture === 'DRAW') {
        const color = currentSettings.rainbowMode
          ? `hsl(${rainbowHueRef.current}, 100%, 50%)`
          : currentSettings.color;

        ctx.beginPath();
        ctx.arc(x, y, currentSettings.brushSize / 2 + 3, 0, Math.PI * 2);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, currentSettings.brushSize / 2, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      } else if (gesture === 'MOVE') {
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      } else if (gesture === 'ERASER') {
        ctx.beginPath();
        ctx.arc(x, y, currentSettings.eraserSize / 2, 0, Math.PI * 2);
        ctx.strokeStyle = '#EF4444';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (gesture === 'PINCH') {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#EC4899';
        ctx.fill();
      }
      ctx.restore();
    },
    []
  );

  const triggerSnapshot = useCallback(() => {
    const w = 1280;
    const h = 720;
    const compositeCanvas = document.createElement('canvas');
    compositeCanvas.width = w;
    compositeCanvas.height = h;
    const compCtx = compositeCanvas.getContext('2d');
    if (!compCtx) return;

    compCtx.fillStyle = '#0f172a';
    compCtx.fillRect(0, 0, w, h);

    layersRef.current.forEach((layer) => {
      if (!layer.visible || layer.opacity <= 0) return;
      const lCanvas = layerCanvasesRef.current[layer.id];
      if (lCanvas) {
        compCtx.globalAlpha = layer.opacity;
        compCtx.drawImage(lCanvas, 0, 0, w, h);
      }
    });

    const dataUrl = compositeCanvas.toDataURL('image/png');
    onSaveSnapshotRef.current(dataUrl);

    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#10B981', '#6366F1', '#EC4899', '#F59E0B'],
    });
  }, []);

  const handleGestureAction = useCallback(
    (gesture: GestureType, x: number, y: number) => {
      const currentSettings = settingsRef.current;
      const canvas = layerCanvasesRef.current[activeLayerIdRef.current];
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (gesture === 'DRAW') {
        if (!prevPointRef.current) {
          prevPointRef.current = { x, y };
          return;
        }

        ctx.save();
        const prev = prevPointRef.current;

        let strokeColor = currentSettings.color;
        if (currentSettings.rainbowMode) {
          rainbowHueRef.current = (rainbowHueRef.current + 3) % 360;
          strokeColor = `hsl(${rainbowHueRef.current}, 100%, 50%)`;
        }

        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(x, y);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = currentSettings.brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (currentSettings.neonGlow) {
          ctx.shadowColor = strokeColor;
          ctx.shadowBlur = Math.max(12, currentSettings.brushSize * 1.8);
        }

        ctx.stroke();
        ctx.restore();

        prevPointRef.current = { x, y };
        onLayersModifiedRef.current();
      } else if (gesture === 'ERASER') {
        if (!prevPointRef.current) {
          prevPointRef.current = { x, y };
        }

        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(x, y, currentSettings.eraserSize / 2, 0, Math.PI * 2);
        ctx.fill();

        if (prevPointRef.current) {
          ctx.beginPath();
          ctx.moveTo(prevPointRef.current.x, prevPointRef.current.y);
          ctx.lineTo(x, y);
          ctx.lineWidth = currentSettings.eraserSize;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        ctx.restore();
        prevPointRef.current = { x, y };
        onLayersModifiedRef.current();
      } else if (gesture === 'THUMB_UP') {
        prevPointRef.current = null;
        const now = Date.now();
        if (now - saveCooldownRef.current > 3000) {
          saveCooldownRef.current = now;
          triggerSnapshot();
        }
      } else {
        prevPointRef.current = null;
      }
    },
    [triggerSnapshot]
  );

  const onHandResults = useCallback(
    (results: any) => {
      if (!isMountedRef.current || isSimulatorModeRef.current) return;

      const hudCanvas = hudCanvasRef.current;
      if (!hudCanvas) return;
      const hudCtx = hudCanvas.getContext('2d');
      if (!hudCtx) return;

      setTrackingStatus('ready');

      const now = performance.now();
      const delta = (now - lastFrameTimeRef.current) / 1000;
      lastFrameTimeRef.current = now;
      if (delta > 0) {
        const instFps = 1 / delta;
        fpsSmoothedRef.current = 0.9 * fpsSmoothedRef.current + 0.1 * instFps;
        setFps(Math.round(fpsSmoothedRef.current));
      }

      hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);

      if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
        setCurrentGesture('NONE');
        onGestureChangeRef.current('NONE');
        prevPointRef.current = null;
        smootherRef.current.reset();
        setConfidence(0);
        return;
      }

      const landmarks: HandLandmark[] = results.multiHandLandmarks[0];
      const handLabel = results.multiHandedness?.[0]?.label === 'Left' ? 'Left' : 'Right';
      const conf = Math.round((results.multiHandedness?.[0]?.score || 0.85) * 100);

      setHandedness(handLabel);
      setConfidence(conf);

      const { gesture } = recognizeGesture(
        landmarks,
        handLabel,
        hudCanvas.width,
        hudCanvas.height
      );
      setCurrentGesture(gesture);
      onGestureChangeRef.current(gesture);

      const rawX = (1 - landmarks[8].x) * hudCanvas.width;
      const rawY = landmarks[8].y * hudCanvas.height;
      const smoothed = smootherRef.current.smooth(rawX, rawY);

      if (settingsRef.current.showSkeleton) {
        drawSkeleton(hudCtx, landmarks, hudCanvas.width, hudCanvas.height);
      }

      handleGestureAction(gesture, smoothed.x, smoothed.y);
      drawCursor(hudCtx, gesture, smoothed.x, smoothed.y);
    },
    [drawSkeleton, handleGestureAction, drawCursor]
  );

  const startProcessingLoop = useCallback(() => {
    if (animFrameIdRef.current !== null) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }

    const tick = async () => {
      if (!isMountedRef.current) return;

      const video = videoRef.current;
      const hands = mediaPipeHandsRef.current;

      if (
        !isSimulatorModeRef.current &&
        video &&
        hands &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
        !isProcessingFrameRef.current
      ) {
        isProcessingFrameRef.current = true;
        try {
          await hands.send({ image: video });
        } catch (err) {
          console.warn('MediaPipe frame send warning:', err);
        } finally {
          isProcessingFrameRef.current = false;
        }
      }

      if (isMountedRef.current) {
        animFrameIdRef.current = requestAnimationFrame(tick);
      }
    };

    animFrameIdRef.current = requestAnimationFrame(tick);
  }, []);

  const initMediaPipe = useCallback(() => {
    if (!isMountedRef.current) return;

    if (mediaPipeHandsRef.current) {
      startProcessingLoop();
      return;
    }

    setTrackingStatus('loading');

    const tryInit = (attempt = 0) => {
      if (!isMountedRef.current) return;

      if (typeof window.Hands === 'undefined') {
        if (attempt > 40) {
          setTrackingStatus('error');
          console.error('Timed out waiting for MediaPipe Hands CDN script.');
          return;
        }
        pollTimerRef.current = window.setTimeout(() => tryInit(attempt + 1), 250);
        return;
      }

      try {
        const hands = new window.Hands({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
        });

        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.7,
          minTrackingConfidence: 0.5,
        });

        hands.onResults(onHandResults);
        mediaPipeHandsRef.current = hands;
        startProcessingLoop();
      } catch (err) {
        console.error('Failed to instantiate MediaPipe Hands:', err);
        setTrackingStatus('error');
      }
    };

    tryInit();
  }, [onHandResults, startProcessingLoop]);

  const stopCamera = useCallback(() => {
    if (animFrameIdRef.current !== null) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach((track) => track.stop());
      activeStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    const hudCanvas = hudCanvasRef.current;
    if (hudCanvas) {
      const ctx = hudCanvas.getContext('2d');
      ctx?.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
    }
    prevPointRef.current = null;
    setConfidence(0);
    setCurrentGesture('NONE');
    setCameraStatus('off');
  }, []);

  const refreshVideoDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      setVideoDevices(devices.filter((d) => d.kind === 'videoinput'));
    } catch {
      // Ignore enumeration errors
    }
  }, []);

  const startCamera = useCallback(
    async (deviceId?: string) => {
      stopCamera();
      setIsSimulatorMode(false);
      setCameraError(null);
      setCameraStatus('requesting');

      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error(
            'Camera API (getUserMedia) is not available in this browser context.'
          );
        }

        const preferredConstraints: MediaStreamConstraints = {
          video: deviceId
            ? {
                deviceId: { exact: deviceId },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              }
            : {
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: 'user',
              },
          audio: false,
        };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia(preferredConstraints);
        } catch (constraintErr: any) {
          if (
            constraintErr?.name === 'OverconstrainedError' ||
            constraintErr?.name === 'ConstraintNotSatisfiedError' ||
            constraintErr?.name === 'NotFoundError'
          ) {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw constraintErr;
          }
        }

        if (!isMountedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        activeStreamRef.current = stream;
        const activeTrack = stream.getVideoTracks()[0];
        const trackDeviceId = activeTrack?.getSettings?.().deviceId;
        if (trackDeviceId) {
          setSelectedDeviceId(trackDeviceId);
        }

        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream;

        await new Promise<void>((resolve, reject) => {
          const onReady = () => {
            video.removeEventListener('loadedmetadata', onReady);
            video.removeEventListener('error', onErr);
            resolve();
          };
          const onErr = () => {
            video.removeEventListener('loadedmetadata', onReady);
            video.removeEventListener('error', onErr);
            reject(new Error('Webcam video stream failed to load.'));
          };

          if (video.readyState >= 1) {
            resolve();
          } else {
            video.addEventListener('loadedmetadata', onReady);
            video.addEventListener('error', onErr);
          }
        });

        await video.play();

        if (!isMountedRef.current) return;

        setCameraStatus('active');
        await refreshVideoDevices();
        initMediaPipe();
      } catch (err: any) {
        console.warn('Camera initialization error:', err);
        if (!isMountedRef.current) return;
        setCameraError(formatCameraError(err));
        setCameraStatus('error');
      }
    },
    [stopCamera, refreshVideoDevices, initMediaPipe]
  );

  const handleSimulatorPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSimulatorMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    let gesture: GestureType = 'MOVE';
    if (e.buttons === 1) {
      gesture = e.shiftKey ? 'ERASER' : 'DRAW';
    } else if (e.buttons === 2) {
      gesture = 'ERASER';
    }

    setCurrentGesture(gesture);
    onGestureChange(gesture);
    handleGestureAction(gesture, x, y);

    const hudCanvas = hudCanvasRef.current;
    if (hudCanvas) {
      const hudCtx = hudCanvas.getContext('2d');
      if (hudCtx) {
        hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
        drawCursor(hudCtx, gesture, x, y);
      }
    }
  };

  const handlePointerUp = () => {
    prevPointRef.current = null;
    if (isSimulatorMode) {
      setCurrentGesture('MOVE');
      onGestureChange('MOVE');
    }
  };

  // Turn on camera automatically on mount & clean up on unmount
  useEffect(() => {
    isMountedRef.current = true;
    startCamera();

    return () => {
      isMountedRef.current = false;
      if (pollTimerRef.current !== null) {
        clearTimeout(pollTimerRef.current);
      }
      stopCamera();
      if (mediaPipeHandsRef.current?.close) {
        try {
          mediaPipeHandsRef.current.close();
        } catch {
          // Ignore close errors
        }
        mediaPipeHandsRef.current = null;
      }
    };
  }, [startCamera, stopCamera]);

  const cameraActive = cameraStatus === 'active';

  return (
    <div
      ref={containerRef}
      onPointerMove={handleSimulatorPointer}
      onPointerDown={handleSimulatorPointer}
      onPointerUp={handlePointerUp}
      onContextMenu={(e) => isSimulatorMode && e.preventDefault()}
      className="relative w-full aspect-video max-w-6xl mx-auto rounded-2xl overflow-hidden bg-neutral-950 border border-neutral-800 shadow-2xl select-none"
    >
      {/* 1. Mirrored Webcam Video Feed */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
          cameraActive && !isSimulatorMode ? 'opacity-90' : 'opacity-15'
        }`}
        style={{ transform: 'scaleX(-1)' }}
      />

      {/* Grid Pattern / Canvas Backdrop when webcam is off */}
      <div className="absolute inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px] opacity-30 pointer-events-none" />

      {/* 2. Multi-layer Drawing Canvases */}
      {layers.map((layer) => (
        <canvas
          key={layer.id}
          ref={(el) => {
            layerCanvasesRef.current[layer.id] = el;
          }}
          width={1280}
          height={720}
          style={{ opacity: layer.visible ? layer.opacity : 0 }}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
      ))}

      {/* 3. Real-Time HUD & Landmark Tracking Canvas */}
      <canvas
        ref={hudCanvasRef}
        width={1280}
        height={720}
        className="absolute inset-0 w-full h-full pointer-events-none z-10"
      />

      {/* 4. Live Telemetry HUD Overlay (Top-Left) */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2 pointer-events-auto">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neutral-900/90 backdrop-blur-md border border-neutral-800 text-xs shadow-lg">
          <span className="text-neutral-400">Mode:</span>
          <span
            className={`font-mono font-bold tracking-wide uppercase px-2 py-0.5 rounded text-[11px] ${
              currentGesture === 'DRAW'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : currentGesture === 'MOVE'
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                : currentGesture === 'ERASER'
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                : currentGesture === 'THUMB_UP'
                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                : currentGesture === 'PAUSE'
                ? 'bg-purple-500/20 text-purple-400 border border-purple-500/40'
                : 'bg-neutral-800 text-neutral-400'
            }`}
          >
            {currentGesture}
          </span>
        </div>

        {cameraActive && !isSimulatorMode && trackingStatus === 'loading' && (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-neutral-900/90 backdrop-blur-md border border-neutral-800 text-xs text-amber-300">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Loading hand model...</span>
          </div>
        )}

        {confidence > 0 && !isSimulatorMode && (
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-neutral-900/90 backdrop-blur-md border border-neutral-800 text-xs font-mono text-neutral-300">
            <Hand className="w-3.5 h-3.5 text-indigo-400" />
            <span>{handedness} Hand</span>
            <span className="text-emerald-400 font-semibold">{confidence}%</span>
          </div>
        )}

        <div className="px-2.5 py-1.5 rounded-xl bg-neutral-900/90 backdrop-blur-md border border-neutral-800 text-xs font-mono text-neutral-400">
          <span className="text-neutral-500">FPS: </span>
          <span className="text-emerald-400 font-semibold">{fps || 60}</span>
        </div>
      </div>

      {/* 5. Camera Controls & Mode Switcher (Top-Right) */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        {cameraActive && !isSimulatorMode && videoDevices.length > 1 && (
          <select
            value={selectedDeviceId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedDeviceId(id);
              startCamera(id);
            }}
            aria-label="Select camera"
            className="px-2.5 py-1.5 text-xs font-medium rounded-xl bg-neutral-900/90 border border-neutral-700/80 text-neutral-200 backdrop-blur-md shadow-lg max-w-44 truncate"
          >
            {videoDevices.map((dev, idx) => (
              <option key={dev.deviceId} value={dev.deviceId}>
                {dev.label || `Camera ${idx + 1}`}
              </option>
            ))}
          </select>
        )}

        {cameraActive && !isSimulatorMode ? (
          <button
            onClick={stopCamera}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border bg-neutral-900/90 border-neutral-700/80 text-neutral-200 hover:bg-neutral-800 backdrop-blur-md transition-all shadow-lg whitespace-nowrap"
          >
            <CameraOff className="w-3.5 h-3.5 text-rose-400" />
            <span>Turn Off Camera</span>
          </button>
        ) : (
          <button
            onClick={() => startCamera(selectedDeviceId || undefined)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white backdrop-blur-md transition-all shadow-lg whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Turn On Camera</span>
          </button>
        )}

        <button
          onClick={() => {
            if (isSimulatorMode) {
              startCamera(selectedDeviceId || undefined);
            } else {
              setIsSimulatorMode(true);
            }
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border backdrop-blur-md transition-all shadow-lg whitespace-nowrap ${
            isSimulatorMode
              ? 'bg-amber-950/80 border-amber-600/80 text-amber-200 hover:bg-amber-900/80'
              : 'bg-neutral-900/90 border-neutral-700/80 text-neutral-200 hover:bg-neutral-800'
          }`}
        >
          <MousePointer className="w-3.5 h-3.5 text-amber-400" />
          <span>{isSimulatorMode ? 'Mouse Sim Active' : 'Mouse Sim'}</span>
        </button>
      </div>

      {/* 6. Camera Connecting Overlay */}
      {cameraStatus === 'requesting' && !isSimulatorMode && (
        <div className="absolute inset-0 z-30 bg-neutral-950/80 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="bg-neutral-900 border border-neutral-700 rounded-2xl px-6 py-5 text-center shadow-2xl flex flex-col items-center gap-3">
            <Loader2 className="w-7 h-7 text-emerald-400 animate-spin" />
            <div>
              <h3 className="text-sm font-semibold text-neutral-100">Turning On Camera...</h3>
              <p className="text-xs text-neutral-400 mt-1">
                Click Allow if your browser asks for webcam access.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 7. Camera Off / Error Overlay */}
      {(cameraStatus === 'off' || cameraStatus === 'error') && !isSimulatorMode && (
        <div className="absolute inset-0 z-30 bg-neutral-950/85 backdrop-blur-md flex items-center justify-center p-6">
          <div className="max-w-md bg-neutral-900 border border-neutral-700 rounded-2xl p-6 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto mb-3">
              {cameraStatus === 'error' ? (
                <CameraOff className="w-6 h-6 text-amber-400" />
              ) : (
                <Camera className="w-6 h-6" />
              )}
            </div>
            <h3 className="text-base font-bold text-neutral-100">
              {cameraStatus === 'error' ? 'Camera Could Not Start' : 'Camera Is Off'}
            </h3>
            <p className="text-xs text-neutral-300 mt-2 mb-5 leading-relaxed">
              {cameraStatus === 'error' && cameraError
                ? cameraError
                : 'Turn on your webcam to draw in the air with real-time MediaPipe hand tracking.'}
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => startCamera(selectedDeviceId || undefined)}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-2"
              >
                {cameraStatus === 'error' ? (
                  <RefreshCw className="w-4 h-4" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
                <span>Turn On Camera</span>
              </button>
              <button
                onClick={() => setIsSimulatorMode(true)}
                className="w-full py-2.5 px-4 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-2"
              >
                <MousePointer className="w-4 h-4" />
                <span>Use Mouse Simulator Instead</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Bottom Gestures Tip Banner */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
        <div className="px-3.5 py-1.5 rounded-full bg-neutral-950/80 backdrop-blur-md border border-neutral-800/80 text-[11px] text-neutral-300 flex items-center gap-3 shadow-md">
          {isSimulatorMode ? (
            <>
              <span>🖱️ <strong>Left Drag:</strong> Draw</span>
              <span className="text-neutral-600">·</span>
              <span><strong>Move:</strong> Hover</span>
              <span className="text-neutral-600">·</span>
              <span><strong>Right Drag / Shift+Drag:</strong> Eraser</span>
            </>
          ) : (
            <>
              <span>☝️ <strong>Index:</strong> Draw</span>
              <span className="text-neutral-600">·</span>
              <span>✌️ <strong>Index+Middle:</strong> Hover</span>
              <span className="text-neutral-600">·</span>
              <span>✊ <strong>Fist:</strong> Eraser</span>
              <span className="text-neutral-600">·</span>
              <span>👍 <strong>Thumb Up:</strong> Save</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
