import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { detectImage, drawScene, getLandmarker, FaceError, type FaceErrorCode, type MakeupBrushes, type Mesh } from "@/lib/face";
import { loadImage } from "@/lib/image";
import type { LookSettings } from "@/lib/look-settings";

export type StudioPreviewStatus = "empty" | "loading" | "detecting" | "ready" | FaceErrorCode | "camera-error";

export function useStudioPreview(look: LookSettings, brushes: MakeupBrushes, compare: boolean, split: number) {
  const [mode, setMode] = useState<"none" | "photo" | "live">("none");
  const [status, setStatus] = useState<StudioPreviewStatus>("empty");
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [mesh, setMesh] = useState<Mesh | null>(null);
  const [liveFaces, setLiveFaces] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const tokenRef = useRef(0);
  const lookRef = useRef(look);
  const splitRef = useRef<number | null>(null);
  useLayoutEffect(() => {
    lookRef.current = look;
    // The live preview is mirrored, so invert the comparison split.
    splitRef.current = compare ? (mode === "live" ? 1 - split / 100 : split / 100) : null;
  }, [look, compare, mode, split]);

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);
  useEffect(() => () => {
    tokenRef.current++;
    stopCamera();
  }, [stopCamera]);

  // Photo rendering
  useEffect(() => {
    if (mode !== "photo" || !img || !canvasRef.current) return;
    const c = canvasRef.current;
    const ratio = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * ratio);
    const h = Math.round(img.naturalHeight * ratio);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext("2d");
    if (ctx) drawScene(ctx, img, w, h, mesh, look, compare ? split / 100 : null, brushes);
  }, [mode, img, mesh, look, compare, split, brushes]);

  const openPhoto = async (src: string) => {
    setImg(null);
    stopCamera();
    const token = ++tokenRef.current;
    setMode("photo");
    setMesh(null);
    setStatus("loading");
    try {
      const image = await loadImage(src);
      if (token !== tokenRef.current) return;
      setImg(image);
      setStatus("detecting");
      const m = await detectImage(image);
      if (token !== tokenRef.current) return;
      setMesh(m);
      setStatus("ready");
    } catch (e) {
      if (token !== tokenRef.current) return;
      setStatus(e instanceof FaceError ? e.code : "model");
    }
  };

  const startLive = async () => {
    stopCamera();
    const token = ++tokenRef.current;
    setMode("live");
    setMesh(null);
    setImg(null);
    setLiveFaces(null);
    setStatus("loading");
    let lm;
    try {
      lm = await getLandmarker("VIDEO");
    } catch {
      if (token === tokenRef.current) setStatus("model");
      return;
    }
    if (token !== tokenRef.current) return;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 960 } }, audio: false });
      if (token !== tokenRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      const v = videoRef.current;
      if (!v) throw new Error("Camera preview is unavailable");
      v.srcObject = stream;
      await v.play();
    } catch {
      if (token === tokenRef.current) { stopCamera(); setStatus("camera-error"); }
      return;
    }
    if (token !== tokenRef.current) return;
    setStatus("ready");
    let lastTime = -1;
    let lastCount = -1;
    let lastMesh: Mesh | null = null;
    const loop = () => {
      const v = videoRef.current;
      const c = canvasRef.current;
      if (!v || !c || !streamRef.current) return;
      if (v.videoWidth && v.currentTime !== lastTime) {
        lastTime = v.currentTime;
        if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
        try {
          const res = lm.detectForVideo(v, performance.now());
          const n = res.faceLandmarks.length;
          if (n !== lastCount) { lastCount = n; setLiveFaces(n); }
          lastMesh = n === 1 ? res.faceLandmarks[0] : null;
        } catch {
          lastMesh = null;
        }
        const ctx = c.getContext("2d");
        if (ctx) drawScene(ctx, v, c.width, c.height, lastMesh, lookRef.current, splitRef.current);
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  const captureLivePhoto = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d")!;
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0);
    return c.toDataURL("image/jpeg", 0.92);
  };

  const clearPreview = () => {
    tokenRef.current++;
    stopCamera();
    setMode("none");
    setImg(null);
    setMesh(null);
    setStatus("empty");
    setLiveFaces(null);
  };

  return { mode, status, img, mesh, liveFaces, canvasRef, videoRef, openPhoto, startLive, captureLivePhoto, clearPreview };
}
