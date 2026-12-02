import type {
  BrandConfig,
  SimulationPayload,
  WhiteboardShape,
  WordTiming,
} from '../types/studio';
import { AFH_EDU_PALETTE, AFH_EDU_SLOGAN } from './systemInstructions';
import { clamp01, easeInOutCubic, easeOutCubic, lerp } from './timeline';

export interface StageBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PenPointResult {
  tipX: number;
  tipY: number;
}

// Cache processed transparent-bg logo canvas per src key to avoid per-frame pixel scanning
const cleanedLogoCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function getTransparentDarkBgLogoCanvas(img: HTMLImageElement): HTMLCanvasElement | null {
  if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) return null;
  const cached = cleanedLogoCache.get(img);
  if (cached) return cached;

  try {
    const off = document.createElement('canvas');
    off.width = img.naturalWidth;
    off.height = img.naturalHeight;
    const octx = off.getContext('2d');
    if (!octx) return null;

    octx.drawImage(img, 0, 0);
    const imgData = octx.getImageData(0, 0, off.width, off.height);
    const data = imgData.data;

    // Sample corners to see if logo has an opaque dark background box
    const corners = [
      0,
      (off.width - 1) * 4,
      (off.height - 1) * off.width * 4,
      (off.height * off.width - 1) * 4,
    ];
    let darkOpaqueCorners = 0;
    for (const idx of corners) {
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      if (a > 210 && r < 48 && g < 55 && b < 72) {
        darkOpaqueCorners++;
      }
    }

    if (darkOpaqueCorners >= 2) {
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (lum < 34) {
          data[i + 3] = 0;
        } else if (lum < 68) {
          const factor = (lum - 34) / 34;
          data[i + 3] = Math.round(data[i + 3] * factor);
        }
      }
      octx.putImageData(imgData, 0, 0);
    }

    cleanedLogoCache.set(img, off);
    return off;
  } catch {
    return null;
  }
}

export function drawCornerWatermarkClean(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topY: number,
  bottomLineY: number,
  logoImg: HTMLImageElement | null | undefined,
  opacity = 0.3,
  removeDarkBg = true
): void {
  const safeAlpha = Math.max(0.22, Math.min(0.38, opacity));
  const minDim = Math.min(w, h);
  const padX = Math.round(Math.max(24, w * 0.038));
  const wmY = Math.round(Math.max(18, topY * 0.42));

  ctx.save();
  ctx.globalAlpha = safeAlpha;

  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    const source: CanvasImageSource =
      (removeDarkBg ? getTransparentDarkBgLogoCanvas(logoImg) : null) || logoImg;
    const drawH = Math.round(Math.max(24, Math.min(48, minDim * 0.042)));
    const drawW = Math.round(drawH * (logoImg.naturalWidth / logoImg.naturalHeight));
    const x = padX;
    const y = Math.min(bottomLineY - drawH - 12, wmY);
    ctx.drawImage(source, x, y, drawW, drawH);
  } else {
    // Clean built-in AFH AI watermark badge
    const fontSize = Math.round(Math.max(15, Math.min(24, minDim * 0.022)));
    ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", "Cairo", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.direction = 'ltr';
    ctx.fillStyle = AFH_EDU_PALETTE.deepNavy;
    ctx.fillText('AFH', padX, wmY + fontSize * 0.4);
    const afhW = ctx.measureText('AFH ').width;
    ctx.fillStyle = AFH_EDU_PALETTE.electricBlue;
    ctx.fillText('AI', padX + afhW, wmY + fontSize * 0.4);
  }

  ctx.restore();
}

function drawCircuitBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number
): void {
  ctx.fillStyle = AFH_EDU_PALETTE.deepNavy;
  ctx.fillRect(0, 0, w, h);

  const minDim = Math.min(w, h);
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.46, minDim * 0.05, w * 0.5, h * 0.46, Math.max(w, h) * 0.68);
  glow.addColorStop(0, 'rgba(22, 119, 255, 0.28)');
  glow.addColorStop(0.45, 'rgba(0, 230, 199, 0.12)');
  glow.addColorStop(1, 'rgba(8, 13, 25, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Circuit traces converging toward center
  const traceCount = 12;
  ctx.save();
  for (let i = 0; i < traceCount; i++) {
    const angle = (i / traceCount) * Math.PI * 2;
    const outerR = Math.max(w, h) * 0.62;
    const innerR = minDim * 0.14;
    const sx = w * 0.5 + Math.cos(angle) * outerR;
    const sy = h * 0.48 + Math.sin(angle) * outerR;
    const midR = lerp(outerR, innerR, 0.52);
    const mx = w * 0.5 + Math.cos(angle) * midR + (i % 2 === 0 ? 28 : -28);
    const my = h * 0.48 + Math.sin(angle) * midR;
    const ex = w * 0.5 + Math.cos(angle) * innerR;
    const ey = h * 0.48 + Math.sin(angle) * innerR;

    ctx.strokeStyle = i % 2 === 0 ? 'rgba(22, 119, 255, 0.24)' : 'rgba(0, 230, 199, 0.22)';
    ctx.lineWidth = Math.max(1.5, minDim * 0.0022);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(mx, my);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Animated glowing signal particle traveling along circuit path
    const travel = (progress * 1.35 + i * 0.09) % 1;
    const px = travel < 0.5 ? lerp(sx, mx, travel * 2) : lerp(mx, ex, (travel - 0.5) * 2);
    const py = travel < 0.5 ? lerp(sy, my, travel * 2) : lerp(my, ey, (travel - 0.5) * 2);
    ctx.fillStyle = i % 2 === 0 ? AFH_EDU_PALETTE.cyan : AFH_EDU_PALETTE.turquoise;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2.5, minDim * 0.0042), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAfhBrandCenterMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  minDim: number,
  scale: number,
  logoImg: HTMLImageElement | null | undefined
): void {
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const source = getTransparentDarkBgLogoCanvas(logoImg) || logoImg;
    const maxBox = Math.round(minDim * 0.34 * scale);
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    const drawW = ratio >= 1 ? maxBox : maxBox * ratio;
    const drawH = ratio >= 1 ? maxBox / ratio : maxBox;
    ctx.drawImage(source, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    return;
  }

  const grad = ctx.createLinearGradient(cx - 120 * scale, cy, cx + 120 * scale, cy);
  grad.addColorStop(0, AFH_EDU_PALETTE.electricBlue);
  grad.addColorStop(0.5, AFH_EDU_PALETTE.cyan);
  grad.addColorStop(1, AFH_EDU_PALETTE.turquoise);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Subtle glowing badge ring
  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(3, minDim * 0.0045);
  ctx.beginPath();
  ctx.roundRect(-minDim * 0.17, -minDim * 0.075, minDim * 0.34, minDim * 0.15, minDim * 0.028);
  ctx.stroke();

  const fontPx = Math.round(Math.max(36, minDim * 0.088));
  ctx.font = `900 ${fontPx}px "Plus Jakarta Sans", "Cairo", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'ltr';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('AFH AI', 0, 2);

  ctx.restore();
}

export function renderBrandedIntroFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  lessonTitle: string,
  subjectLabel: string,
  logoImg?: HTMLImageElement | null
): void {
  const p = clamp01(progress);
  const minDim = Math.min(w, h);
  drawCircuitBackdrop(ctx, w, h, p);

  const logoIn = easeOutCubic(clamp01(p / 0.42));
  const shrinkPhase = clamp01((p - 0.78) / 0.22);

  const targetCx = lerp(w * 0.5, Math.max(85, w * 0.09), shrinkPhase);
  const targetCy = lerp(h * 0.44, Math.max(46, h * 0.06), shrinkPhase);
  const targetScale = lerp(lerp(0.7, 1.0, logoIn), 0.3, shrinkPhase);

  ctx.save();
  ctx.globalAlpha = clamp01(logoIn * (1 - shrinkPhase * 0.55));
  drawAfhBrandCenterMark(ctx, targetCx, targetCy, minDim, targetScale, logoImg);
  ctx.restore();

  if (shrinkPhase < 0.85) {
    const textAlpha = easeOutCubic(clamp01((p - 0.22) / 0.28)) * (1 - shrinkPhase);
    ctx.save();
    ctx.globalAlpha = textAlpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';

    ctx.fillStyle = AFH_EDU_PALETTE.turquoise;
    ctx.font = `700 ${Math.round(Math.max(18, minDim * 0.028))}px "Cairo", sans-serif`;
    ctx.fillText(subjectLabel || AFH_EDU_SLOGAN, w * 0.5, h * 0.59, w * 0.84);

    if (lessonTitle.trim()) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(Math.max(24, minDim * 0.044))}px "Cairo", sans-serif`;
      ctx.fillText(lessonTitle.trim(), w * 0.5, h * 0.67, w * 0.84);
    }
    ctx.restore();
  }
}

export function renderBrandedOutroFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  _brand: BrandConfig,
  logoImg?: HTMLImageElement | null
): void {
  const p = clamp01(progress);
  const minDim = Math.min(w, h);
  drawCircuitBackdrop(ctx, w, h, p + 0.35);

  const scaleIn = easeOutCubic(clamp01(p / 0.38));
  ctx.save();
  ctx.globalAlpha = scaleIn;
  drawAfhBrandCenterMark(ctx, w * 0.5, h * 0.42, minDim, lerp(0.84, 1.04, scaleIn), logoImg);
  ctx.restore();

  const sloganAlpha = easeOutCubic(clamp01((p - 0.2) / 0.35));
  ctx.save();
  ctx.globalAlpha = sloganAlpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';

  const grad = ctx.createLinearGradient(w * 0.25, h * 0.58, w * 0.75, h * 0.58);
  grad.addColorStop(0, AFH_EDU_PALETTE.electricBlue);
  grad.addColorStop(0.5, AFH_EDU_PALETTE.cyan);
  grad.addColorStop(1, AFH_EDU_PALETTE.turquoise);
  ctx.fillStyle = grad;
  ctx.font = `800 ${Math.round(Math.max(24, minDim * 0.046))}px "Cairo", sans-serif`;
  ctx.fillText(AFH_EDU_SLOGAN, w * 0.5, h * 0.58, w * 0.84);

  ctx.fillStyle = 'rgba(245, 248, 255, 0.78)';
  ctx.font = `600 ${Math.round(Math.max(15, minDim * 0.024))}px "Cairo", sans-serif`;
  ctx.fillText('مراجعة وشرح متكامل بالذكاء الاصطناعي التفاعلي', w * 0.5, h * 0.66, w * 0.84);
  ctx.restore();
}

export function drawWordByWordProgressiveText(
  ctx: CanvasRenderingContext2D,
  text: string,
  wordTimings: WordTiming[] | undefined,
  localTimeSec: number,
  centerX: number,
  centerY: number,
  font: string,
  color: string,
  dir: 'rtl' | 'ltr',
  fallbackProgress: number,
  maxWidth: number
): PenPointResult | null {
  const trimmed = text.trim();
  if (!trimmed || fallbackProgress <= 0) return null;

  ctx.save();
  ctx.font = font;
  ctx.direction = dir;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const words = trimmed.split(/\s+/).filter(Boolean);
  let visibleWordsCount = words.length;
  let activeWordPartial = 1;

  if (wordTimings && wordTimings.length > 0) {
    let idx = 0;
    while (idx < wordTimings.length && localTimeSec >= wordTimings[idx].endSec) {
      idx++;
    }
    if (idx < wordTimings.length) {
      const wt = wordTimings[idx];
      const span = Math.max(0.08, wt.endSec - wt.startSec);
      activeWordPartial = clamp01((localTimeSec - wt.startSec) / span);
      visibleWordsCount = Math.min(words.length, idx + 1);
    } else {
      visibleWordsCount = words.length;
      activeWordPartial = 1;
    }
  } else {
    const fTotal = clamp01(fallbackProgress) * words.length;
    visibleWordsCount = Math.max(1, Math.min(words.length, Math.ceil(fTotal)));
    activeWordPartial = fTotal >= words.length ? 1 : fTotal - Math.floor(fTotal);
  }

  const shownText =
    visibleWordsCount >= words.length
      ? trimmed
      : words.slice(0, visibleWordsCount).join(' ');

  const fullMetrics = ctx.measureText(trimmed);
  const measuredFullW = Math.min(fullMetrics.width, maxWidth);
  const shownMetrics = ctx.measureText(shownText);
  const measuredShownW = Math.min(shownMetrics.width, maxWidth);
  const fontSizeMatch = font.match(/(\d+)px/);
  const fontSize = fontSizeMatch ? parseInt(fontSizeMatch[1], 10) : 44;

  // Clip carefully around revealed portion for smooth word writing without jumping layout
  const fullLeft = centerX - measuredFullW / 2 - 18;
  const fullRight = centerX + measuredFullW / 2 + 18;
  const clipW = Math.min(measuredFullW + 36, measuredShownW + 14);

  ctx.beginPath();
  if (dir === 'rtl') {
    ctx.rect(fullRight - clipW, centerY - fontSize * 0.9, clipW + 10, fontSize * 1.8);
  } else {
    ctx.rect(fullLeft, centerY - fontSize * 0.9, clipW + 10, fontSize * 1.8);
  }
  ctx.clip();

  ctx.fillStyle = color;
  ctx.fillText(trimmed, centerX, centerY, maxWidth);
  ctx.restore();

  if (visibleWordsCount >= words.length && activeWordPartial >= 0.98) {
    return null;
  }

  const activeEdgeX = dir === 'rtl' ? fullRight - clipW + 8 : fullLeft + clipW - 8;
  const wobbleY = Math.sin(fallbackProgress * Math.PI * 16) * (fontSize * 0.22);
  return { tipX: activeEdgeX, tipY: centerY + wobbleY };
}

function resolveShapeColor(color?: WhiteboardShape['color']): string {
  if (color === 'blue') return AFH_EDU_PALETTE.electricBlue;
  if (color === 'turquoise') return AFH_EDU_PALETTE.turquoise;
  return AFH_EDU_PALETTE.deepNavy;
}

export function drawWhiteboardVectorShapes(
  ctx: CanvasRenderingContext2D,
  shapes: WhiteboardShape[],
  box: StageBox,
  progress: number
): PenPointResult | null {
  if (!shapes.length || progress <= 0) return null;
  const p = clamp01(progress);
  const per = 1 / shapes.length;
  let lastTip: PenPointResult | null = null;

  const toPxX = (nx: number) => box.x + (clamp01(nx / 100)) * box.w;
  const toPxY = (ny: number) => box.y + (clamp01(ny / 100)) * box.h;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < shapes.length; i++) {
    const start = i * per;
    if (p <= start) break;
    const sp = easeOutCubic(clamp01((p - start) / per));
    const sh = shapes[i];
    const x1 = toPxX(sh.x1);
    const y1 = toPxY(sh.y1);
    const x2 = toPxX(sh.x2 ?? sh.x1 + 18);
    const y2 = toPxY(sh.y2 ?? sh.y1);

    ctx.strokeStyle = resolveShapeColor(sh.color);
    ctx.fillStyle = resolveShapeColor(sh.color);
    ctx.lineWidth = Math.max(2.5, Math.min(box.w, box.h) * 0.008);

    if (sh.kind === 'arrow') {
      const cx = lerp(x1, x2, sp);
      const cy = lerp(y1, y2, sp);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      if (sp > 0.72) {
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const head = Math.max(10, Math.min(box.w, box.h) * 0.032);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - head * Math.cos(ang - 0.5), cy - head * Math.sin(ang - 0.5));
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - head * Math.cos(ang + 0.5), cy - head * Math.sin(ang + 0.5));
        ctx.stroke();
      }
      lastTip = { tipX: cx, tipY: cy };
    } else if (sh.kind === 'circle') {
      const r = ((sh.r ?? 12) / 100) * Math.min(box.w, box.h);
      const endAng = -Math.PI / 2 + sp * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x1, y1, r, -Math.PI / 2, endAng);
      ctx.stroke();
      lastTip = { tipX: x1 + Math.cos(endAng) * r, tipY: y1 + Math.sin(endAng) * r };
    } else if (sh.kind === 'underline') {
      const cx = lerp(x1, x2, sp);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(cx, y1);
      ctx.stroke();
      lastTip = { tipX: cx, tipY: y1 };
    } else if (sh.kind === 'box') {
      const wBox = Math.max(20, Math.abs(x2 - x1));
      const hBox = Math.max(20, Math.abs(y2 - y1));
      const bx = Math.min(x1, x2);
      const by = Math.min(y1, y2);
      ctx.beginPath();
      ctx.roundRect(bx, by, wBox * sp, hBox, 10);
      ctx.stroke();
      lastTip = { tipX: bx + wBox * sp, tipY: by + hBox * 0.5 };
    } else if (sh.kind === 'triangle') {
      const topX = (x1 + x2) / 2;
      const topY = Math.min(y1, y2);
      const botY = Math.max(y1, y2);
      ctx.beginPath();
      ctx.moveTo(x1, botY);
      ctx.lineTo(lerp(x1, x2, clamp01(sp * 3)), botY);
      if (sp > 0.33) {
        const s2 = clamp01((sp - 0.33) * 3);
        ctx.lineTo(lerp(x2, topX, s2), lerp(botY, topY, s2));
      }
      if (sp > 0.66) {
        const s3 = clamp01((sp - 0.66) * 3);
        ctx.lineTo(lerp(topX, x1, s3), lerp(topY, botY, s3));
      }
      ctx.stroke();
      lastTip = { tipX: topX, tipY: lerp(botY, topY, sp) };
    } else if (sh.kind === 'axes') {
      const ox = x1;
      const oy = y2;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox, lerp(oy, y1, sp));
      ctx.moveTo(ox, oy);
      ctx.lineTo(lerp(ox, x2, sp), oy);
      ctx.stroke();
      lastTip = { tipX: lerp(ox, x2, sp), tipY: oy };
    } else if (sh.kind === 'fraction') {
      const fSize = Math.round(Math.max(18, Math.min(38, box.h * 0.11)));
      const fw = Math.max(54, fSize * 2.5);
      ctx.font = `800 ${fSize}px "Plus Jakarta Sans", "Cairo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = sp;
      ctx.fillText(sh.numerator || '1', x1, y1 - fSize * 0.72);
      ctx.beginPath();
      ctx.moveTo(x1 - fw / 2, y1);
      ctx.lineTo(x1 - fw / 2 + fw * sp, y1);
      ctx.stroke();
      ctx.fillText(sh.denominator || '2', x1, y1 + fSize * 0.78);
      ctx.globalAlpha = 1;
      lastTip = { tipX: x1 + fw * 0.4, tipY: y1 };
    }

    if (sh.label && sp > 0.45 && sh.kind !== 'fraction') {
      ctx.save();
      ctx.globalAlpha = clamp01((sp - 0.45) / 0.55);
      const lSize = Math.round(Math.max(14, Math.min(26, box.h * 0.065)));
      ctx.font = `700 ${lSize}px "Cairo", "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(sh.label, (x1 + x2) / 2, Math.min(y1, y2) - 8);
      ctx.restore();
    }
  }

  ctx.restore();
  return lastTip;
}

export function renderSimulationWidget(
  ctx: CanvasRenderingContext2D,
  sim: SimulationPayload,
  box: StageBox,
  progress: number,
  dir: 'rtl' | 'ltr'
): PenPointResult | null {
  const p = clamp01(progress);
  const minDim = Math.min(box.w, box.h);
  const pad = Math.round(Math.max(16, minDim * 0.045));
  const innerX = box.x + pad;
  const innerY = box.y + pad;
  const innerW = Math.max(120, box.w - pad * 2);
  const innerH = Math.max(120, box.h - pad * 2);
  const cx = box.x + box.w / 2;

  // Card Container (Crisp White + Deep Navy hairline border, zero gold/orange)
  ctx.save();
  ctx.fillStyle = '#F8FBFF';
  ctx.strokeStyle = 'rgba(22, 119, 255, 0.28)';
  ctx.lineWidth = Math.max(2, minDim * 0.004);
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, Math.max(16, minDim * 0.04));
  ctx.fill();
  ctx.stroke();

  // Top gradient bar
  const topGrad = ctx.createLinearGradient(box.x, box.y, box.x + box.w, box.y);
  topGrad.addColorStop(0, AFH_EDU_PALETTE.electricBlue);
  topGrad.addColorStop(1, AFH_EDU_PALETTE.turquoise);
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.roundRect(box.x + 12, box.y + 8, box.w - 24, 5, 3);
  ctx.fill();

  const titleSize = Math.round(Math.max(16, Math.min(34, minDim * 0.055)));
  ctx.fillStyle = AFH_EDU_PALETTE.deepNavy;
  ctx.font = `800 ${titleSize}px "Cairo", "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.direction = dir;
  ctx.fillText(sim.title, cx, innerY + 6, innerW);

  const bodyTop = innerY + titleSize * 1.65;
  const bodyH = Math.max(80, innerY + innerH - bodyTop);
  let penTip: PenPointResult | null = null;

  if (sim.type === 'slider-math') {
    // Oscillate smoothly from min -> max -> sweet spot
    const sliderRatio = 0.18 + 0.68 * (0.5 - 0.5 * Math.cos(p * Math.PI * 1.45));
    const currentVal = Number(lerp(sim.min, sim.max, sliderRatio).toFixed(1));
    let computedOutput = currentVal;
    if (sim.relationKind === 'circle-area') {
      computedOutput = Number((Math.PI * currentVal * currentVal).toFixed(1));
    } else if (sim.relationKind === 'quadratic') {
      computedOutput = Number((currentVal * currentVal).toFixed(1));
    } else if (sim.relationKind === 'triangle') {
      computedOutput = Number((0.5 * currentVal * (currentVal * 0.8)).toFixed(1));
    } else if (sim.relationKind === 'percent') {
      computedOutput = Number(((currentVal / Math.max(1, sim.max)) * 100).toFixed(0));
    } else {
      computedOutput = Number((2 * currentVal + 3).toFixed(1));
    }

    // Visual Geometry Area
    const geoCy = bodyTop + bodyH * 0.36;
    const geoMaxR = Math.min(innerW * 0.25, bodyH * 0.3);

    if (sim.relationKind === 'circle-area') {
      const r = lerp(geoMaxR * 0.32, geoMaxR, sliderRatio);
      ctx.fillStyle = 'rgba(0, 230, 199, 0.18)';
      ctx.strokeStyle = AFH_EDU_PALETTE.electricBlue;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, geoCy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Radius line
      ctx.strokeStyle = AFH_EDU_PALETTE.deepNavy;
      ctx.beginPath();
      ctx.moveTo(cx, geoCy);
      ctx.lineTo(cx + r, geoCy);
      ctx.stroke();
      penTip = { tipX: cx + r, tipY: geoCy };
    } else if (sim.relationKind === 'triangle') {
      const bw = lerp(geoMaxR * 0.7, geoMaxR * 2.1, sliderRatio);
      const bh = geoMaxR * 1.4;
      ctx.fillStyle = 'rgba(22, 119, 255, 0.14)';
      ctx.strokeStyle = AFH_EDU_PALETTE.electricBlue;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - bw / 2, geoCy + bh / 2);
      ctx.lineTo(cx + bw / 2, geoCy + bh / 2);
      ctx.lineTo(cx, geoCy - bh / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      penTip = { tipX: cx + bw / 2, tipY: geoCy + bh / 2 };
    } else {
      // Dynamic Coordinate Plot
      const gx = cx - innerW * 0.32;
      const gy = geoCy + geoMaxR * 0.65;
      const gw = innerW * 0.64;
      const gh = geoMaxR * 1.4;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx, gy - gh);
      ctx.lineTo(gx, gy);
      ctx.lineTo(gx + gw, gy);
      ctx.stroke();

      ctx.strokeStyle = AFH_EDU_PALETTE.electricBlue;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let t = 0; t <= 1.001; t += 0.05) {
        const px = gx + t * gw;
        const valY = sim.relationKind === 'quadratic' ? t * t : t;
        const py = gy - valY * gh * 0.88;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      const dotX = gx + sliderRatio * gw;
      const dotValY = sim.relationKind === 'quadratic' ? sliderRatio * sliderRatio : sliderRatio;
      const dotY = gy - dotValY * gh * 0.88;
      ctx.fillStyle = AFH_EDU_PALETTE.turquoise;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 8, 0, Math.PI * 2);
      ctx.fill();
      penTip = { tipX: dotX, tipY: dotY };
    }

    // Live Formula & Result Pill
    const readY = bodyTop + bodyH * 0.68;
    const readFont = Math.round(Math.max(15, Math.min(28, minDim * 0.044)));
    ctx.fillStyle = AFH_EDU_PALETTE.electricBlue;
    ctx.font = `800 ${readFont}px "Cairo", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(
      `${sim.formulaDisplay}  ←  ${sim.paramSymbol} = ${currentVal}${sim.unit ? ` ${sim.unit}` : ''} | النتيجة = ${computedOutput}`,
      cx,
      readY,
      innerW
    );

    // Self-playing Slider Track
    const barW = innerW * 0.76;
    const barX = cx - barW / 2;
    const barY = bodyTop + bodyH * 0.85;
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(barX, barY - 5, barW, 10, 5);
    ctx.fill();

    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.roundRect(barX, barY - 5, barW * sliderRatio, 10, 5);
    ctx.fill();

    const knobX = barX + barW * sliderRatio;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = AFH_EDU_PALETTE.electricBlue;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(knobX, barY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = AFH_EDU_PALETTE.deepNavy;
    ctx.font = `700 ${Math.round(Math.max(12, readFont * 0.72))}px "Cairo", sans-serif`;
    ctx.fillText(`${sim.paramLabel}: ${currentVal}`, cx, barY + 18, innerW);
  } else if (sim.type === 'drag-label') {
    const diagX = innerX + innerW * 0.08;
    const diagY = bodyTop + 10;
    const diagW = innerW * 0.84;
    const diagH = bodyH - 20;

    // Clean backdrop outline representing the science/geography diagram
    ctx.strokeStyle = 'rgba(8, 13, 25, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    if (sim.diagramKind === 'plant-cell') {
      ctx.roundRect(diagX + diagW * 0.16, diagY + diagH * 0.12, diagW * 0.68, diagH * 0.74, 34);
    } else if (sim.diagramKind === 'solar-system' || sim.diagramKind === 'heart') {
      ctx.ellipse(cx, diagY + diagH * 0.5, diagW * 0.34, diagH * 0.38, 0, 0, Math.PI * 2);
    } else {
      ctx.roundRect(diagX + diagW * 0.1, diagY + diagH * 0.1, diagW * 0.8, diagH * 0.78, 18);
    }
    ctx.fill();
    ctx.stroke();

    const count = Math.max(1, sim.items.length);
    for (let i = 0; i < sim.items.length; i++) {
      const item = sim.items[i];
      const itemStart = (i / count) * 0.55;
      const moveP = easeInOutCubic(clamp01((p - itemStart) / 0.35));

      const sx = diagX + (item.startX / 100) * diagW;
      const sy = diagY + (item.startY / 100) * diagH;
      const tx = diagX + (item.targetX / 100) * diagW;
      const ty = diagY + (item.targetY / 100) * diagH;
      const curX = lerp(sx, tx, moveP);
      const curY = lerp(sy, ty, moveP) - Math.sin(moveP * Math.PI) * 22;

      // Target anchor pin
      ctx.fillStyle = moveP > 0.92 ? AFH_EDU_PALETTE.turquoise : AFH_EDU_PALETTE.electricBlue;
      ctx.beginPath();
      ctx.arc(tx, ty, 6, 0, Math.PI * 2);
      ctx.fill();

      // Label tag gliding into place
      const tagFontPx = Math.round(Math.max(13, Math.min(22, minDim * 0.036)));
      ctx.font = `700 ${tagFontPx}px "Cairo", sans-serif`;
      const labelW = Math.min(diagW * 0.44, ctx.measureText(item.label).width + 24);
      const labelH = tagFontPx * 1.65;

      ctx.fillStyle = moveP > 0.92 ? '#E6FFFA' : '#EFF6FF';
      ctx.strokeStyle = moveP > 0.92 ? AFH_EDU_PALETTE.turquoise : AFH_EDU_PALETTE.electricBlue;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(curX - labelW / 2, curY - labelH / 2, labelW, labelH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = AFH_EDU_PALETTE.deepNavy;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, curX, curY, labelW - 10);

      if (moveP > 0.05 && moveP < 0.98) {
        penTip = { tipX: curX, tipY: curY };
      }
    }
  } else if (sim.type === 'sequence-highlight') {
    const steps = sim.steps.slice(0, 5);
    const activeIndex = Math.min(steps.length - 1, Math.floor(p * steps.length));
    const rowH = Math.min(82, (bodyH - 16) / Math.max(1, steps.length));

    for (let i = 0; i < steps.length; i++) {
      const y = bodyTop + 10 + i * rowH;
      const isLit = i <= activeIndex;
      const isCurrent = i === activeIndex;

      ctx.fillStyle = isCurrent
        ? 'rgba(22, 119, 255, 0.12)'
        : isLit
          ? 'rgba(0, 230, 199, 0.08)'
          : '#FFFFFF';
      ctx.strokeStyle = isCurrent
        ? AFH_EDU_PALETTE.electricBlue
        : isLit
          ? AFH_EDU_PALETTE.turquoise
          : '#CBD5E1';
      ctx.lineWidth = isCurrent ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(innerX + 8, y, innerW - 16, rowH - 10, 10);
      ctx.fill();
      ctx.stroke();

      const badgeX = dir === 'rtl' ? innerX + innerW - 34 : innerX + 34;
      ctx.fillStyle = isLit ? AFH_EDU_PALETTE.electricBlue : '#94A3B8';
      ctx.beginPath();
      ctx.arc(badgeX, y + (rowH - 10) / 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), badgeX, y + (rowH - 10) / 2);

      const textX = dir === 'rtl' ? innerX + innerW - 58 : innerX + 58;
      ctx.textAlign = dir === 'rtl' ? 'right' : 'left';
      ctx.fillStyle = AFH_EDU_PALETTE.deepNavy;
      const lPx = Math.round(Math.max(14, Math.min(22, rowH * 0.34)));
      ctx.font = `800 ${lPx}px "Cairo", sans-serif`;
      ctx.fillText(steps[i].label, textX, y + (rowH - 10) * 0.34, innerW - 84);

      ctx.fillStyle = '#475569';
      ctx.font = `600 ${Math.round(lPx * 0.82)}px "Cairo", sans-serif`;
      ctx.fillText(steps[i].detail, textX, y + (rowH - 10) * 0.72, innerW - 84);

      if (isCurrent) {
        penTip = { tipX: badgeX, tipY: y + (rowH - 10) / 2 };
      }
    }
  } else if (sim.type === 'step-solver') {
    const lines = [sim.expressionOriginal, ...sim.steps.map((s) => s.stepText), `الحل النهائي: ${sim.finalAnswer}`];
    const lineCount = lines.length;
    const rowH = Math.min(68, (bodyH - 22) / Math.max(1, lineCount));
    const fontPx = Math.round(Math.max(16, Math.min(28, rowH * 0.5)));

    // Subtle non-gold AFH AI example badge if AI-generated
    if (sim.isAiGeneratedExample) {
      const bW = Math.min(180, innerW * 0.45);
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.roundRect(cx - bW / 2, bodyTop - 4, bW, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 12px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('مثال من AFH AI', cx, bodyTop + 8);
    }

    const startY = bodyTop + (sim.isAiGeneratedExample ? 28 : 8);
    for (let i = 0; i < lineCount; i++) {
      const threshold = i / lineCount;
      if (p < threshold) break;
      const lp = clamp01((p - threshold) * lineCount);
      const y = startY + i * rowH + rowH * 0.45;
      const isFinal = i === lineCount - 1;

      ctx.save();
      ctx.globalAlpha = easeOutCubic(lp);
      if (isFinal) {
        ctx.fillStyle = 'rgba(0, 230, 199, 0.15)';
        ctx.strokeStyle = AFH_EDU_PALETTE.turquoise;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cx - innerW * 0.42, y - rowH * 0.4, innerW * 0.84, rowH * 0.8, 10);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = isFinal ? AFH_EDU_PALETTE.electricBlue : AFH_EDU_PALETTE.deepNavy;
      ctx.font = `${isFinal ? 800 : 700} ${fontPx}px "Cairo", "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = dir;
      ctx.fillText(lines[i], cx, y, innerW - 24);
      ctx.restore();

      if (lp < 0.98) {
        penTip = { tipX: cx + (dir === 'rtl' ? -innerW * 0.2 : innerW * 0.2), tipY: y };
      }
    }
  } else if (sim.type === 'grammar-parse') {
    const tokens = sim.tokens.slice(0, 7);
    const activeIdx = Math.min(tokens.length - 1, Math.floor(p * tokens.length));
    const slotW = Math.min(180, (innerW - 24) / Math.max(1, tokens.length));
    const totalW = slotW * tokens.length;
    const startX = dir === 'rtl' ? cx + totalW / 2 - slotW / 2 : cx - totalW / 2 + slotW / 2;
    const wordY = bodyTop + bodyH * 0.36;
    const roleY = bodyTop + bodyH * 0.68;

    const colorMap: Record<string, string> = {
      primary: AFH_EDU_PALETTE.deepNavy,
      blue: AFH_EDU_PALETTE.electricBlue,
      turquoise: AFH_EDU_PALETTE.turquoise,
      navy: '#0F3D7A',
    };

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const wx = dir === 'rtl' ? startX - i * slotW : startX + i * slotW;
      const isLit = i <= activeIdx;
      const col = colorMap[tok.colorRole] || AFH_EDU_PALETTE.electricBlue;

      if (i === activeIdx) {
        ctx.fillStyle = 'rgba(22, 119, 255, 0.12)';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(wx - slotW * 0.44, wordY - 26, slotW * 0.88, 52, 10);
        ctx.fill();
        ctx.stroke();
        penTip = { tipX: wx, tipY: wordY + 26 };
      }

      ctx.fillStyle = isLit ? col : '#64748B';
      ctx.font = `800 ${Math.round(Math.max(16, Math.min(30, slotW * 0.25)))}px "Cairo", "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tok.word, wx, wordY, slotW - 10);

      if (isLit) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wx, wordY + 28);
        ctx.lineTo(wx, roleY - 18);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.font = `700 ${Math.round(Math.max(12, Math.min(18, slotW * 0.16)))}px "Cairo", sans-serif`;
        ctx.fillText(tok.role, wx, roleY, slotW - 6);
      }
    }
  } else if (sim.type === 'quiz-countdown') {
    const thinkRatio = 0.62;
    const isRevealed = p >= thinkRatio;
    const countdownP = clamp01(p / thinkRatio);
    const remainingSec = Math.max(0, Math.ceil(sim.thinkSeconds * (1 - countdownP)));

    const qPx = Math.round(Math.max(16, Math.min(28, minDim * 0.044)));
    ctx.fillStyle = AFH_EDU_PALETTE.deepNavy;
    ctx.font = `800 ${qPx}px "Cairo", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.direction = dir;
    ctx.fillText(sim.question, cx, bodyTop + 4, innerW - 16);

    // Countdown Ring
    const ringR = Math.max(22, Math.min(34, bodyH * 0.11));
    const ringY = bodyTop + qPx * 1.9 + ringR;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, ringY, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = isRevealed ? AFH_EDU_PALETTE.turquoise : AFH_EDU_PALETTE.electricBlue;
    ctx.beginPath();
    ctx.arc(
      cx,
      ringY,
      ringR,
      -Math.PI / 2,
      -Math.PI / 2 + (1 - countdownP) * Math.PI * 2
    );
    ctx.stroke();

    ctx.fillStyle = isRevealed ? AFH_EDU_PALETTE.turquoise : AFH_EDU_PALETTE.electricBlue;
    ctx.font = `900 ${Math.round(ringR * 0.85)}px "Plus Jakarta Sans", "Cairo", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(isRevealed ? '✓' : String(remainingSec), cx, ringY);

    // Options
    const optStart = ringY + ringR + 18;
    const optCount = sim.options.slice(0, 4).length;
    const optH = Math.min(54, Math.max(34, (innerY + innerH - optStart - 48) / Math.max(1, optCount)));
    for (let i = 0; i < optCount; i++) {
      const oy = optStart + i * (optH + 8);
      const isCorrect = i === sim.correctIndex;
      ctx.fillStyle =
        isRevealed && isCorrect ? 'rgba(0, 230, 199, 0.18)' : '#FFFFFF';
      ctx.strokeStyle =
        isRevealed && isCorrect ? AFH_EDU_PALETTE.turquoise : '#CBD5E1';
      ctx.lineWidth = isRevealed && isCorrect ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(innerX + 20, oy, innerW - 40, optH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle =
        isRevealed && isCorrect ? AFH_EDU_PALETTE.deepNavy : '#334155';
      ctx.font = `700 ${Math.round(Math.max(13, Math.min(22, optH * 0.44)))}px "Cairo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sim.options[i], cx, oy + optH / 2, innerW - 60);
    }

    if (isRevealed && sim.explanation) {
      const expY = optStart + optCount * (optH + 8) + 6;
      ctx.fillStyle = AFH_EDU_PALETTE.electricBlue;
      ctx.font = `700 ${Math.round(Math.max(12, qPx * 0.68))}px "Cairo", sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(sim.explanation, cx, expY, innerW - 24);
    }
  }

  ctx.restore();
  return penTip;
}
