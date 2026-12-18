import { useEffect, useRef, useState } from "react";
import { Camera, Share2, X } from "lucide-react";
import { createSurveyPhoto } from "../models/localModels";
import { localDatabaseService } from "../services/LocalDatabaseService";
import { supabase } from "../services/supabaseClient";
import { openLens, readFrame, releaseVideo, wait } from "../utils/surveyCamera";
import { canvasToJpeg, drawSelfieStamp } from "../utils/surveyPhotoStamp";

async function upload(photo) {
  const { latitude, longitude, accuracyM, capturedAt, siteName, address, captureMode } = photo;
  const { error } = await supabase.storage.from("survey-photos")
    .upload(`${photo.ownerKey}/${photo.id}.jpg`, photo.blob, {
      contentType: "image/jpeg",
      metadata: { latitude, longitude, accuracyM, capturedAt, siteName, address, captureMode },
    });
  if (error) throw new Error("Upload failed. Check connectivity and private storage access, then retry or save locally.");
}

export function SurveySelfie({ ownerKey, getPosition, resolveAddress, sharePhoto, onSaved }) {
  const video = useRef(null);
  const session = useRef(null);
  const [phase, setPhase] = useState("idle");
  const [siteName, setSiteName] = useState("");
  const [gps, setGps] = useState(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const active = phase !== "idle";

  function cancel() {
    session.current?.abort();
    session.current = null;
    releaseVideo(video.current);
    setPhase("idle");
    setGps(null);
    setError("");
  }

  useEffect(() => {
    const element = video.current;
    const pause = () => {
      if (document.hidden && session.current) cancel();
    };
    document.addEventListener("visibilitychange", pause);
    return () => {
      session.current?.abort();
      releaseVideo(element);
      document.removeEventListener("visibilitychange", pause);
    };
  }, []);

  const previewUrl = draft?.url;
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function start() {
    cancel();
    setDraft(null);
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    setPhase("Opening rear camera · Finding GPS…");
    try {
      const position = getPosition(0).catch(reason => {
        throw new Error(reason.code === 1
          ? "Allow location access in browser settings and retry."
          : "GPS unavailable. Enable precise location and retry outdoors.");
      });
      const [rearId, fix] = await Promise.all([openLens(video.current, "environment", signal), position]);
      signal.throwIfAborted();
      const { latitude, longitude, accuracy, altitude } = fix.coords;
      if (![latitude, longitude, accuracy].every(Number.isFinite)) throw new Error("Incomplete GPS fix. Please retry.");
      setGps({
        rearId, timestamp: fix.timestamp,
        point: { latitude, longitude, accuracyM: accuracy, altitudeM: altitude },
        address: resolveAddress(latitude, longitude),
      });
      setPhase("ready");
    } catch (reason) {
      if (signal.aborted) return;
      cancel();
      setError(reason.message);
    }
  }

  async function capture() {
    if (phase !== "ready" || !session.current) return;
    const { signal } = session.current;
    const element = video.current;
    try {
      if (Date.now() - gps.timestamp > 60000) throw new Error("GPS fix expired. Retry to refresh your position.");
      const rear = readFrame(element, 1920);
      const capturedAt = new Date().toISOString();
      releaseVideo(element);
      setPhase("Look at the front camera…");
      await wait(900);
      signal.throwIfAborted();
      await openLens(element, "user", signal, gps.rearId);
      await wait(750);
      signal.throwIfAborted();
      const selfie = readFrame(element, 960);
      releaseVideo(element);
      setPhase("Preparing preview…");
      const address = await Promise.race([gps.address, wait(3000).then(() => ({}))]);
      signal.throwIfAborted();
      const metadata = { ...gps.point, ...address, siteName: siteName.trim(), capturedAt };
      drawSelfieStamp(rear, selfie, metadata);
      const blob = await canvasToJpeg(rear);
      signal.throwIfAborted();
      const photo = createSurveyPhoto({ ...metadata, ownerKey, blob, captureMode: "survey-selfie" });
      setDraft({ photo, url: URL.createObjectURL(blob) });
    } catch (reason) {
      if (!signal.aborted) setError(reason.message || "Capture failed. Retry both photos.");
    } finally {
      if (!signal.aborted) {
        releaseVideo(element);
        session.current = null;
        setPhase("idle");
        setGps(null);
      }
    }
  }

  async function review(action) {
    setBusy(true);
    setError("");
    try {
      if (action === "share") return await sharePhoto(draft.photo);
      if (action === "submit" && !draft.submitted) {
        await upload(draft.photo);
        setDraft({ ...draft, submitted: true });
      }
      const saved = await localDatabaseService.saveSurveyPhoto(draft.photo);
      setDraft(null);
      onSaved(saved, Boolean(draft.submitted || action === "submit"));
    } catch (reason) {
      if (reason.name !== "AbortError") setError(reason.message || "Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="survey-camera-workspace">
      <div className={`survey-viewfinder survey-pair ${phase.startsWith("Look") ? "is-front" : ""}`}>
        <video ref={video} muted playsInline autoPlay aria-label="Survey and selfie preview" />
        {!active ? (
          <div className="survey-viewfinder__empty">
            <Camera size={36} />
            <strong>Survey photo + Selfie</strong>
            <p>One tap takes the rear photo, then a selfie. GPS required. Google may resolve your address.</p>
            <input aria-label="Site name" placeholder="Site name (optional)" maxLength={80} value={siteName} onChange={e => setSiteName(e.target.value)} />
            {!draft && error && <span role="alert">{error}</span>}
            <button type="button" onClick={start}>{error ? "Retry" : "Start camera"}</button>
          </div>
        ) : (
          <div className="survey-pair-controls">
            <strong role="status">{phase === "ready" ? `GPS ±${Math.round(gps.point.accuracyM)} m · Rear photo, then selfie` : phase}</strong>
            <div>
              <button type="button" onClick={cancel}>Cancel</button>
              {phase === "ready" && <button type="button" onClick={capture}><Camera size={18} /> Capture</button>}
            </div>
          </div>
        )}
      </div>
      {draft && (
        <div className="survey-capture-review" role="dialog" aria-modal="true" aria-label="Survey preview">
          <div className="survey-capture-review__card">
            <header><strong>Survey photo + Selfie</strong><button disabled={busy} aria-label="Discard preview" onClick={() => { setDraft(null); setError(""); }}><X /></button></header>
            <img src={draft.url} alt="Survey with selfie and GPS stamp" />
            <div className="survey-capture-review__actions">
              {error && <span role="alert">{error}</span>}
              <button className="is-primary" disabled={busy} onClick={() => review("save")}>Save to offline gallery</button>
              {draft.submitted && <span>Submitted. Retry the offline save if needed.</span>}
              {!draft.submitted && ownerKey !== "guest" && supabase && <button disabled={busy} onClick={() => review("submit")}>Submit to private storage + save</button>}
              <button disabled={busy} onClick={() => review("share")}><Share2 size={16} /> Share</button>
              <button disabled={busy} onClick={start}>Retake</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
