import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraErrorCode =
  | 'PERMISSION_DENIED'
  | 'NO_CAMERA'
  | 'BUSY'
  | 'INSECURE'
  | 'UNSUPPORTED'
  | 'UNKNOWN';

export type CameraStatus = 'starting' | 'ready' | 'error';

export function useCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>('starting');
  const [errorCode, setErrorCode] = useState<CameraErrorCode | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const start = useCallback(async () => {
    if (!active) return;

    if (!window.isSecureContext && !window.location.hostname.match(/^(localhost|127\.0\.0\.1)$/)) {
      setErrorCode('INSECURE');
      setStatus('error');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorCode('UNSUPPORTED');
      setStatus('error');
      return;
    }

    stop();
    setStatus('starting');
    setErrorCode(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setStatus('ready');
    } catch (error) {
      stop();
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') setErrorCode('PERMISSION_DENIED');
      else if (name === 'NotFoundError' || name === 'OverconstrainedError') setErrorCode('NO_CAMERA');
      else if (name === 'NotReadableError' || name === 'AbortError') setErrorCode('BUSY');
      else setErrorCode('UNKNOWN');
      setStatus('error');
    }
  }, [active, facingMode, stop]);

  useEffect(() => {
    if (active) void start();
    return () => stop();
  }, [active, start, stop]);

  const flip = useCallback(() => {
    setFacingMode((current) => (current === 'environment' ? 'user' : 'environment'));
  }, []);

  return {
    videoRef,
    status,
    errorCode,
    facingMode,
    start,
    stop,
    flip,
  };
}
