const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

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

function drawPositionTile(context, x, y, size, latitude, longitude, satelliteImage) {
  context.save();
  roundedRect(context, x, y, size, size, size * 0.08);
  context.clip();
  if (satelliteImage?.complete && satelliteImage.naturalWidth) {
    context.drawImage(satelliteImage, x, y, size, size);
  } else {
    const gradient = context.createLinearGradient(x, y, x + size, y + size);
    gradient.addColorStop(0, "#16281f");
    gradient.addColorStop(1, "#3b4b3f");
    context.fillStyle = gradient;
    context.fillRect(x, y, size, size);
    context.fillStyle = "rgba(255,255,255,.82)";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `700 ${Math.max(10, size * 0.075)}px Inter, Arial, sans-serif`;
    context.fillText("SATELLITE", x + size / 2, y + size * 0.42);
    context.font = `500 ${Math.max(8, size * 0.055)}px Inter, Arial, sans-serif`;
    context.fillText("Enable GPS / go online", x + size / 2, y + size * 0.56);
  }

  const pinX = x + size / 2;
  const pinY = y + size / 2;
  context.fillStyle = "#ef4444";
  context.beginPath();
  context.arc(pinX, pinY - size * 0.06, size * 0.07, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.moveTo(pinX - size * 0.045, pinY - size * 0.01);
  context.lineTo(pinX, pinY + size * 0.11);
  context.lineTo(pinX + size * 0.045, pinY - size * 0.01);
  context.closePath();
  context.fill();
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.arc(pinX, pinY - size * 0.06, size * 0.022, 0, Math.PI * 2);
  context.fill();
  context.restore();

  context.strokeStyle = "#facc15";
  context.lineWidth = Math.max(3, size * 0.025);
  roundedRect(context, x, y, size, size, size * 0.08);
  context.stroke();
}

export function drawSurveyStamp(context, width, height, metadata = {}) {
  const scale = clamp(Math.min(width, height) / 760, 0.72, 2.2);
  const margin = 20 * scale;
  const tileSize = clamp(width * 0.19, 116 * scale, 230 * scale);
  const cardHeight = clamp(168 * scale, height * 0.18, 260 * scale);
  const cardX = margin;
  const cardY = height - cardHeight - margin;
  const cardWidth = width - margin * 2;
  const tileX = cardX + cardWidth - tileSize - 12 * scale;
  const tileY = cardY + (cardHeight - tileSize) / 2;

  context.save();
  context.fillStyle = "rgba(8, 15, 26, .78)";
  roundedRect(context, cardX, cardY, cardWidth, cardHeight, 18 * scale);
  context.fill();

  const textX = cardX + 18 * scale;
  const textWidth = Math.max(120, tileX - textX - 16 * scale);
  context.textBaseline = "top";
  context.fillStyle = "#ffffff";
  context.font = `700 ${22 * scale}px Inter, Arial, sans-serif`;
  context.fillText("PlotScale Survey Camera", textX, cardY + 15 * scale);

  context.font = `700 ${28 * scale}px Inter, Arial, sans-serif`;
  const locality = metadata.locality || "GPS-tagged site photo";
  context.fillText(fitLines(context, locality, textWidth, 1)[0] || locality, textX, cardY + 45 * scale);

  context.font = `500 ${16 * scale}px Inter, Arial, sans-serif`;
  const addressLines = fitLines(context, metadata.address || "Location address unavailable", textWidth, 2);
  addressLines.forEach((line, index) => {
    context.fillText(line, textX, cardY + (81 + index * 21) * scale);
  });

  const latitude = Number.isFinite(metadata.latitude)
    ? formatCoordinate(metadata.latitude, "N", "S")
    : "GPS unavailable";
  const longitude = Number.isFinite(metadata.longitude)
    ? formatCoordinate(metadata.longitude, "E", "W")
    : "";
  context.font = `500 ${15 * scale}px ui-monospace, SFMono-Regular, Consolas, monospace`;
  context.fillText(`${latitude}${longitude ? `   ${longitude}` : ""}`, textX, cardY + 128 * scale);

  context.fillStyle = "rgba(255,255,255,.82)";
  context.font = `500 ${14 * scale}px Inter, Arial, sans-serif`;
  const accuracy = Number.isFinite(metadata.accuracyM) ? ` · ±${Math.round(metadata.accuracyM)} m` : "";
  context.fillText(`${formatCaptureTime(metadata.capturedAt ?? new Date())}${accuracy}`, textX, cardY + 151 * scale);

  drawPositionTile(
    context,
    tileX,
    tileY,
    tileSize,
    metadata.latitude,
    metadata.longitude,
    metadata.satelliteImage,
  );
  context.restore();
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

export function drawSelfieStamp(canvas, selfie, photo) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const unit = Math.min(width, height) / 1000;
  const margin = 26 * unit;
  const w = 255 * unit;
  const h = 310 * unit;
  const x = width - w - margin;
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
  ctx.save();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 4 * unit;
  ctx.stroke();

  const font = Math.min(24 * unit, width / 46);
  const pad = font * .85;
  const maxWidth = Math.min(x - 2 * margin, 38 * font) - 2 * pad;
  const body = `500 ${font}px Arial, sans-serif`;
  const heading = `700 ${font * 1.15}px Arial, sans-serif`;
  ctx.font = body;
  const rows = [
    `Lat ${photo.latitude.toFixed(6)}, Long ${photo.longitude.toFixed(6)} · ±${Math.round(photo.accuracyM)} m`,
    ...fitLines(ctx, photo.address, maxWidth, 3),
    formatCaptureTime(photo.capturedAt),
  ];
  ctx.font = heading;
  const titles = ["PlotScale", ...fitLines(ctx, photo.siteName, maxWidth, 1)];
  const titleWidth = Math.max(...titles.map(line => ctx.measureText(line).width));
  ctx.font = body;
  const textWidth = Math.min(maxWidth, Math.max(titleWidth, ...rows.map(line => ctx.measureText(line).width)));
  const lineHeight = font * 1.4;
  const cardHeight = (titles.length + rows.length) * lineHeight + 2 * pad;
  const top = height - margin - cardHeight;
  roundedRect(ctx, margin, top, textWidth + 2 * pad, cardHeight, pad);
  ctx.fillStyle = "rgba(7, 17, 37, .79)";
  ctx.fill();
  ctx.textBaseline = "middle";
  [...titles, ...rows].forEach((line, i) => {
    ctx.font = i < titles.length ? heading : body;
    ctx.fillStyle = i === 0 ? "#facc15" : "white";
    ctx.fillText(line, margin + pad, top + pad + (i + .5) * lineHeight, textWidth);
  });
  ctx.restore();
}
