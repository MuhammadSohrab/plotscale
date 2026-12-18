import {
  ArrowLeft, Camera, ChevronRight, Download, Images, LocateFixed, MessageCircle,
  RefreshCw, ScanFace, Share2, ShieldCheck, Trash2, X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Brand } from "../components/Brand";
import { localDatabaseService } from "../services/LocalDatabaseService";
import { useAppStore } from "../store/useAppStore";
import { formatCaptureTime, surveyLocation } from "../utils/surveyPhotoStamp";
import { useSurveyAccess } from "./useSurveyAccess";
import { SurveyViewfinder } from "./SurveyViewfinder";
import "./surveyCamera.css";

function downloadPhoto(photo) {
  const url = URL.createObjectURL(photo.blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = photo.fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function PhotoImage({ photo }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(photo.blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [photo.blob]);
  return url && <img src={url} alt={photo.siteName || "GPS survey photo"} />;
}

function PhotoReview({ photo, onClose, onRetake, onKeep }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [includeMap, setIncludeMap] = useState(false);
  const location = surveyLocation(photo);

  async function copyMap() {
    try {
      await navigator.clipboard.writeText(location.link);
      setMessage("Google Maps link copied.");
    } catch {
      setMessage(location.link);
    }
  }

  async function share(whatsapp) {
    const file = new File([photo.blob], photo.fileName, { type: photo.mimeType });
    const payload = { files: [file], title: "PlotScale survey photo" };
    if (includeMap && location) payload.text = location.text;
    if (!navigator.share || !navigator.canShare?.(payload)) {
      setMessage("File sharing is unavailable here. Save to device and attach the JPEG in your app.");
      return;
    }
    setMessage(whatsapp ? "Choose WhatsApp in the share sheet." : "");
    try {
      await navigator.share(payload);
    } catch (error) {
      if (error.name !== "AbortError") setMessage("Sharing failed. Try Save to device.");
    }
  }

  async function keep() {
    setBusy(true);
    try {
      await onKeep(photo);
    } catch {
      setMessage("Device gallery storage is unavailable. Save to device instead.");
      setBusy(false);
    }
  }

  return (
    <section className="survey-review" role="dialog" aria-label="Photo preview">
      <header><strong>Photo preview</strong>
        <button type="button" aria-label="Close preview" disabled={busy} onClick={onClose}><X /></button>
      </header>
      <PhotoImage photo={photo} />
      <footer>
        {location && <div className="survey-map-share">
          <label><input type="checkbox" checked={includeMap} onChange={event => {
            setIncludeMap(event.target.checked);
            setMessage("");
          }} /> Include Google Maps location</label>
          {includeMap && <button onClick={copyMap}>Copy link</button>}
        </div>}
        <div className="survey-share">
          <button onClick={() => share(true)}><MessageCircle />WhatsApp</button>
          <button onClick={() => share(false)}><Share2 />Other share</button>
          <button onClick={() => downloadPhoto(photo)}><Download />Save to device</button>
        </div>
        <small role="status">{message || "Select WhatsApp in the share sheet to send the photo."}</small>
        {onKeep && <div className="survey-keep">
          <button disabled={busy} onClick={onRetake}><RefreshCw size={18} />Retake</button>
          <button disabled={busy} onClick={keep}>Save to Gallery</button>
        </div>}
      </footer>
    </section>
  );
}

function CameraModule({ ownerKey }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const mode = params.get("mode");
  const [siteName, setSiteName] = useState("");
  const [photos, setPhotos] = useState([]);
  const [preview, setPreview] = useState(null);
  const [notice, setNotice] = useState("");
  const access = useSurveyAccess();
  const { gps, gpsError, refreshGps, camera, checkCamera } = access;
  const isCamera = mode === "dual" || mode === "single";
  const gallery = mode === "gallery";
  const installed = navigator.standalone || window.matchMedia("(display-mode: standalone)").matches;

  useEffect(() => {
    let active = true;
    localDatabaseService.listSurveyPhotos(ownerKey).then(items => {
      if (active) setPhotos(items);
    }).catch(() => { if (active) setNotice("Could not open the device gallery."); });
    return () => { active = false; };
  }, [ownerKey, gallery]);

  useEffect(() => {
    setPreview(null);
    if (!isCamera && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, [mode, isCamera]);

  useEffect(() => () => {
    if (document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
  }, []);

  const launch = next => {
    setNotice("");
    if (next !== "gallery") {
      if (installed) document.documentElement.requestFullscreen?.().catch(() => {});
      if (gps && Date.now() - gps.timestamp > 30000) refreshGps();
    }
    setParams({ mode: next }, { state: { fromCameraMenu: true } });
  };

  function back() {
    if (location.state?.fromCameraMenu) navigate(-1);
    else setParams({}, { replace: true });
  }

  async function keep(photo) {
    const saved = await localDatabaseService.saveSurveyPhoto(photo);
    setPhotos(items => [saved, ...items]);
    setNotice("Saved to Gallery on this device.");
    back();
  }

  async function remove(photo) {
    if (!window.confirm("Delete this photo from this device?")) return;
    try {
      await localDatabaseService.deleteSurveyPhoto(photo.id);
      setPhotos(items => items.filter(item => item.id !== photo.id));
    } catch { setNotice("Delete failed. Try again."); }
  }

  if (preview && (isCamera || gallery)) return (
    <PhotoReview photo={preview} onClose={() => isCamera ? back() : setPreview(null)}
      onRetake={() => setPreview(null)} onKeep={isCamera ? keep : null} />
  );
  if (isCamera) return (
    <SurveyViewfinder key={mode} dual={mode === "dual"} installed={installed}
      ownerKey={ownerKey} access={access} siteName={siteName.trim()} onBack={back} onCapture={setPreview} />
  );

  return (
    <main className="survey-home">
      <div className="survey-content">
        <header>
          <button className="icon-button" aria-label="Back" onClick={gallery ? back : () => navigate("/dashboard")}><ArrowLeft size={20} /></button>
          <Brand compact />
        </header>
        <h1>{gallery ? "Gallery" : "GPS Survey Camera"}</h1>
        {notice && <p role="status">{notice}</p>}
        {gallery ? <>
          <p>{photos.length} photos on this device</p>
          <div className="survey-grid">{photos.map(photo => (
            <article key={photo.id}>
              <button aria-label="Preview photo" onClick={() => setPreview(photo)}><PhotoImage photo={photo} /></button>
              <div><span>{photo.siteName || photo.locality || "Survey photo"}<small>{formatCaptureTime(photo.capturedAt)}</small></span>
                <button aria-label="Delete photo" onClick={() => remove(photo)}><Trash2 size={18} /></button>
              </div>
            </article>
          ))}</div>
          {!photos.length && <p>No saved photos yet. Choose Save to Gallery after capture.</p>}
        </> : <>
          <div className="survey-fix">
            <LocateFixed size={22} />
            <div>
              <strong>{gps ? `GPS ready · ±${Math.round(gps.point.accuracyM)} m` : gpsError || "Getting precise location…"}</strong>
              {gps && <small>{gps.point.latitude.toFixed(6)}, {gps.point.longitude.toFixed(6)}</small>}
              <small>{camera === "blocked" ? "Allow camera access in site settings." : camera === "ready" ? "Camera ready" : "Checking camera access…"}</small>
            </div>
            <button aria-label="Retry permissions" onClick={() => { refreshGps(); if (camera === "blocked") checkCamera(); }}><RefreshCw size={18} /></button>
          </div>
          <input aria-label="Site name" placeholder="Survey or site name (optional)" value={siteName} maxLength={80} onChange={event => setSiteName(event.target.value)} />
          <nav aria-label="Survey camera modes">
            {[
              ["dual", ScanFace, "Photo with Selfie", "Dual mode · Rear photo, then selfie"],
              ["single", Camera, "Single mode", "One photo · Rear or front camera"],
              ["gallery", Images, "Gallery", `${photos.length} saved on this device`],
            ].map(([id, Icon, label, detail]) => (
              <button key={id} aria-label={label} onClick={() => launch(id)} disabled={id !== "gallery" && camera === "checking"}>
                <Icon size={25} /><span>{label}<small>{detail}</small></span><ChevronRight size={20} />
              </button>
            ))}
          </nav>
          <p className="survey-local"><ShieldCheck size={18} /> Photos stay on this device unless you share them.</p>
        </>}
      </div>
    </main>
  );
}

export function SurveyCameraPage() {
  const ownerKey = useAppStore(state => state.user?.id ?? "guest");
  return <CameraModule key={ownerKey} ownerKey={ownerKey} />;
}
