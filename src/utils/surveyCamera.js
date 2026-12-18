export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export function releaseVideo(video) {
  if (!video) return;
  video.srcObject?.getTracks().forEach(track => track.stop());
  video.srcObject = null;
}

export async function openLens(video, facing, signal, previousId, strict = true) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera unavailable. Open PlotScale over HTTPS.");
  const label = facing === "user" ? "front" : "rear";
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: strict ? { exact: facing } : { ideal: facing }, width: { ideal: strict ? 1920 : 2560 }, height: { ideal: 1440 } },
    });
  } catch (error) {
    if (["NotAllowedError", "SecurityError"].includes(error.name)) {
      throw new Error("Allow camera access in browser settings, then retry.");
    }
    throw new Error(`Cannot open the ${label} camera. Check that both cameras are available and close other camera apps.`);
  }
  if (signal.aborted) {
    stream.getTracks().forEach(track => track.stop());
    signal.throwIfAborted();
  }
  video.srcObject = stream;
  const track = stream.getVideoTracks()[0];
  const settings = track?.getSettings();
  if (!track || (strict && settings.facingMode && settings.facingMode !== facing) ||
      (previousId && settings.deviceId === previousId)) {
    throw new Error(`Could not switch to the ${label} camera. Retry with a two-camera device.`);
  }
  await Promise.race([
    video.play(),
    wait(6000).then(() => { throw new Error(`The ${label} camera timed out. Please retry.`); }),
  ]);
  signal.throwIfAborted();
  return settings.deviceId;
}

export function readFrame(video, maxEdge, mirror = false, filter = "none") {
  const track = video.srcObject?.getVideoTracks()[0];
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2 ||
      track?.readyState !== "live" || track.muted || !track.enabled) {
    throw new Error("Incomplete camera frame. Hold steady and retry.");
  }
  const scale = Math.min(1, maxEdge / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare the photo. Free some memory and retry.");
  ctx.save();
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.filter = filter;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  return canvas;
}
