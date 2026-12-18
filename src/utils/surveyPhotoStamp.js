export function formatCoordinate(value, positive, negative) {
  if (!Number.isFinite(value)) return "—";
  return `${Math.abs(value).toFixed(6)}° ${value >= 0 ? positive : negative}`;
}

export function formatCaptureTime(date, locale) {
  const value = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(value);
}

function roundedRect(context, x, y, width, height, radius) {
  const safeRadius = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.roundRect(x, y, width, height, safeRadius);
}

function fitLines(context, text, maxWidth, maximumLines = 2) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  words.forEach((word) => {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  });
  if (line) lines.push(line);
  if (lines.length > maximumLines) {
    const visible = lines.slice(0, maximumLines);
    let last = visible[maximumLines - 1];
    while (last && context.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    visible[maximumLines - 1] = `${last}…`;
    return visible;
  }
  return lines;
}

export function canvasToJpeg(canvas, quality = 0.9) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("Photo encoding failed.")),
      "image/jpeg",
      quality,
    );
  });
}

export function surveyLocation(photo) {
  const { latitude, longitude } = photo;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  const coordinates = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  const link = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordinates)}`;
  const text = [photo.siteName, photo.address, coordinates, link].filter(Boolean).join("\n");
  return { link, text };
}

let logo;
export function loadStampLogo() {
  if (!logo) {
    const icon = new Image();
    icon.src = "/assets/plotscale-192.png";
    logo = icon.decode().then(() => icon).catch(() => {
      logo = null;
      return null;
    });
  }
  return logo;
}

export function drawSurveyStamp(canvas, photo, selfie = null, icon = null) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const unit = Math.min(width, height) / 1000;
  const margin = 26 * unit;
  const w = 255 * unit;
  const h = 310 * unit;
  const x = selfie ? width - w - margin : width;
  ctx.save();
  if (selfie) {
    const y = height - h - margin;
    const scale = Math.max(w / selfie.width, h / selfie.height);

    ctx.save();
    roundedRect(ctx, x, y, w, h, 22 * unit);
    ctx.clip();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(-scale, scale);
    ctx.filter = "brightness(1.025) contrast(1.015)";
    ctx.drawImage(selfie, -selfie.width / 2, -selfie.height / 2);
    ctx.restore();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 4 * unit;
    ctx.stroke();
  }

  const font = Math.min(24 * unit, width / 46);
  const pad = font * .85;
  const maxWidth = Math.min(x - 2 * margin, 38 * font) - 2 * pad;
  const body = `500 ${font}px Arial, sans-serif`;
  const heading = `700 ${font * 1.15}px Arial, sans-serif`;
  ctx.font = body;
  const rows = [
    Number.isFinite(photo.latitude) ? `Lat ${photo.latitude.toFixed(6)}, Long ${photo.longitude.toFixed(6)} · ±${Math.round(photo.accuracyM)} m` : "GPS unavailable",
    ...fitLines(ctx, photo.address, maxWidth, 3),
    formatCaptureTime(photo.capturedAt),
  ];
  ctx.font = heading;
  const titles = ["PlotScale", ...fitLines(ctx, photo.siteName || photo.locality, maxWidth, 1)];
  const iconSize = font * 1.3;
  const indent = icon ? iconSize + font * .35 : 0;
  const titleWidth = Math.max(...titles.map((line, i) => ctx.measureText(line).width + (i === 0 ? indent : 0)));
  ctx.font = body;
  const textWidth = Math.min(maxWidth, Math.max(titleWidth, ...rows.map(line => ctx.measureText(line).width)));
  const lineHeight = font * 1.4;
  const cardHeight = (titles.length + rows.length) * lineHeight + 2 * pad;
  const top = height - margin - cardHeight;
  roundedRect(ctx, margin, top, textWidth + 2 * pad, cardHeight, pad);
  ctx.fillStyle = "rgba(7, 17, 37, .79)";
  ctx.fill();
  ctx.textBaseline = "middle";
  if (icon) {
    ctx.save();
    const y = top + pad + (lineHeight - iconSize) / 2;
    roundedRect(ctx, margin + pad, y, iconSize, iconSize, iconSize * .22);
    ctx.clip();
    ctx.drawImage(icon, margin + pad, y, iconSize, iconSize);
    ctx.restore();
  }
  [...titles, ...rows].forEach((line, i) => {
    ctx.font = i < titles.length ? heading : body;
    ctx.fillStyle = i === 0 ? "#facc15" : "white";
    const offset = i === 0 ? indent : 0;
    ctx.fillText(line, margin + pad + offset, top + pad + (i + .5) * lineHeight, textWidth - offset);
  });
  ctx.restore();
}
