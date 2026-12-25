import { useEffect, useRef, useState } from "react";
import { LocateFixed, Maximize2, Minimize2, SwitchCamera, WandSparkles, X } from "lucide-react";
import { createSurveyPhoto } from "../models/localModels";
import { openLens, readFrame, releaseVideo, wait } from "../utils/surveyCamera";
import { canvasToJpeg, drawSurveyStamp, loadStampLogo } from "../utils/surveyPhotoStamp";

const CAMERA_FILTERS = [
  { id: "none", label: "Original", css: "none" },
  { id: "vivid", label: "Vivid", css: "saturate(1.35) contrast(1.08)" },
  { id: "warm", label: "Warm", css: "sepia(.2) saturate(1.2) brightness(1.03)" },
  { id: "cool", label: "Cool", css: "saturate(.92) hue-rotate(9deg) contrast(1.04)" },
  { id: "mono", label: "Mono", css: "grayscale(1) contrast(1.12)" },
];

export function SurveyViewfinder({ dual, installed, ownerKey, siteName, access, onBack, onCapture }) {
  const { gps, gpsError, refreshGps, setCamera } = access;
  const video = useRef(null);
  const current = useRef(null);
  const [phase, setPhase] = useState("Opening camera…");
  const [error, setError] = useState("");
  const [front, setFront] = useState(false);
  const [expanded, setExpanded] = useState(Boolean(installed || document.fullscreenElement));
  const [filter, setFilter] = useState(CAMERA_FILTERS[0]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const ready = phase === "ready";

  function stop() {
    current.current?.abort();
    current.current = null;
    releaseVideo(video.current);
  }

  function fail(reason) {
    stop();
    setError(reason.message || "Camera interrupted. Please retry.");
    setPhase("error");
  }

  async function start(useFront = false, previousId) {
    stop();
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setError("");
    setFront(useFront);
    setPhase("Opening camera…");
    try {
      await openLens(video.current, useFront ? "user" : "environment", signal, previousId, dual || Boolean(previousId));
      if (signal.aborted) return;
      const track = video.current.srcObject.getVideoTracks()[0];
      const facing = track.getSettings().facingMode;
      if (facing) setFront(facing === "user");
      track.onended = () => {
        if (!signal.aborted) fail(new Error("Camera stopped. Close other camera apps and retry."));
      };
      setCamera("ready");
      setPhase("ready");
    } catch (reason) {
      if (!signal.aborted) fail(reason);
    }
  }

  useEffect(() => {
    loadStampLogo();
    const timer = setTimeout(() => start(), 0);
    const pause = () => {
      if (document.hidden && current.current) fail(new Error("Camera paused while the app was hidden."));
    };
    const fullscreen = () => setExpanded(Boolean(document.fullscreenElement));
    document.addEventListener("visibilitychange", pause);
    document.addEventListener("fullscreenchange", fullscreen);
    return () => {
      clearTimeout(timer);
      stop();
      document.removeEventListener("visibilitychange", pause);
      document.removeEventListener("fullscreenchange", fullscreen);
    };
    // Each mount owns one capture session. GPS updates must not reopen the lens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggleSize() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (expanded) {
      setExpanded(false);
    } else {
      setExpanded(true);
      await document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }

  async function capture() {
    if (!ready || !current.current) return;
    const { signal } = current.current;
    const element = video.current;
    setFiltersOpen(false);
    try {
      const deviceId = element.srcObject.getVideoTracks()[0].getSettings().deviceId;
      const canvas = readFrame(element, dual ? 1920 : 2560, front, filter.css);
      const capturedAt = new Date().toISOString();
      releaseVideo(element);
      let selfie;
      if (dual) {
        setPhase("Look at the front camera…");
        setFront(true);
        await wait(900);
        signal.throwIfAborted();
        await openLens(element, "user", signal, deviceId);
        await wait(750);
        signal.throwIfAborted();
        selfie = readFrame(element, 960);
        releaseVideo(element);
      }
      setPhase("Preparing photo…");
      const address = gps && await Promise.race([gps.lookup, wait(2500).then(() => ({}))]);
      const icon = await Promise.race([loadStampLogo(), wait(800)]);
      signal.throwIfAborted();
      const metadata = { ...gps?.point, ...address, capturedAt, siteName };
      drawSurveyStamp(canvas, metadata, selfie, icon);
      const blob = await canvasToJpeg(canvas);
      signal.throwIfAborted();
      onCapture(createSurveyPhoto({
        ownerKey, blob, ...metadata, filterId: filter.id,
        captureMode: dual ? "survey-selfie" : "single",
        facingMode: front ? "user" : "environment",
      }));
    } catch (reason) {
      if (!signal.aborted) fail(reason);
    }
  }

  useEffect(() => {
    if (!gps || !ready) return;
    const timer = setTimeout(refreshGps, Math.max(0, gps.timestamp + 60000 - Date.now()));
    return () => clearTimeout(timer);
  }, [gps, ready, refreshGps]);

  return (
    <main className={`survey-lens ${expanded ? "is-expanded" : ""}`}>
      <video ref={video} playsInline muted autoPlay aria-label="Live camera"
        style={{ transform: front ? "scaleX(-1)" : undefined, filter: filter.css }} />
      <header>
        <button aria-label="Close camera" onClick={() => { stop(); onBack(); }}><X /></button>
        <strong>{dual ? "Photo with Selfie" : "Single mode"}</strong>
        <button aria-label={expanded ? "Exit full screen" : "Full screen"} onClick={toggleSize}>
          {expanded ? <Minimize2 /> : <Maximize2 />}
        </button>
      </header>

      {error ? <div className="survey-error" role="alert">
        <p>{error}</p><button onClick={() => start(front)}>Retry</button>
        {!dual && <button onClick={() => start(!front)}>Try {front ? "rear" : "front"} camera</button>}
      </div> : !ready && <strong role="status" className="survey-phase">{phase}</strong>}

      <footer>
        {!dual && filtersOpen && <div className="survey-filters">
          {CAMERA_FILTERS.map(item => <button key={item.id} aria-pressed={filter.id === item.id}
            onClick={() => { setFilter(item); setFiltersOpen(false); }}>{item.label}</button>)}
        </div>}
        {ready && <div className="survey-coordinates">
          <strong>{siteName || gps?.point.locality || "PlotScale"}</strong>
          {gps ? <>
            <span>{gps.point.latitude.toFixed(6)}, {gps.point.longitude.toFixed(6)} · ±{Math.round(gps.point.accuracyM)} m</span>
            <span>{gps.point.address}</span>
          </> : <span>{gpsError || "Getting GPS…"}</span>}
          <button aria-label="Refresh GPS" onClick={refreshGps}><LocateFixed size={19} />{gpsError && "Retry GPS"}</button>
        </div>}
        <div className="survey-controls">
          {!dual && <button aria-label="Filters" disabled={!ready} aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}><WandSparkles /></button>}
          <button className="survey-shutter" aria-label="Capture" disabled={!ready || (!gps && (dual || !gpsError))} onClick={capture} />
          {!dual && <button disabled={!ready} aria-label="Switch camera" onClick={() => start(!front, video.current.srcObject?.getVideoTracks()[0].getSettings().deviceId)}><SwitchCamera /></button>}
        </div>
        <small>{dual ? "DUAL · REAR + SELFIE" : `${front ? "FRONT" : "REAR"} · ${filter.label}`}</small>
      </footer>
    </main>
  );
}
