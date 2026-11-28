// Flux vidéo de l'appareil photo (arrière sur téléphone) pour viser son assiette en direct.
// Marche dans Safari et dans l'app iOS (WKWebView, NSCameraUsageDescription dans Info.plist).
import { useEffect, useRef, useState } from 'react';

export type CameraState = 'starting' | 'live' | 'denied' | 'unavailable';

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>('starting');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('unavailable');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        const v = videoRef.current;
        if (v) { v.srcObject = s; v.play().catch(() => {}); }
        setState('live');
      })
      .catch((e: DOMException) => !cancelled && setState(e.name === 'NotAllowedError' ? 'denied' : 'unavailable'));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop()); // éteint la caméra en quittant l'écran
    };
  }, []);

  // Image actuelle du flux, en JPEG
  const capture = (): Promise<Blob | null> => {
    const v = videoRef.current;
    if (!v || state !== 'live' || !v.videoWidth) return Promise.resolve(null);
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d')?.drawImage(v, 0, 0);
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  };

  return { videoRef, state, capture };
}
