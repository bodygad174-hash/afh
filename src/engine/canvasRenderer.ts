import {
  getIconTotalLength,
  getStrokeLength,
  ICON_DEFINITIONS,
  sampleStrokeAt,
  type IconStroke,
} from './icons';
import {
  clamp01,
  computeScenePhases,
  computeTimeline,
  easeInOutCubic,
  easeOutCubic,
  findActiveScene,
  getCanvasDimensions,
  lerp,
  resolveSceneDirection,
} from './timeline';
import type {
  BrandConfig,
  CaptionStyle,
  IconId,
  ImageRevealMode,
  ProjectState,
  Scene,
  TransitionType,
  VideoStyle,
} from '../types/studio';
import {
  drawCornerWatermarkClean,
  drawWhiteboardVectorShapes,
  drawWordByWordProgressiveText,
  renderBrandedIntroFrame,
  renderBrandedOutroFrame,
  renderSimulationWidget,
} from './simulationRenderer';

interface PenTarget {
  x: number;
  y: number;
  angleDeg: number;
  visible: boolean;
}

interface EffectivePalette {
  isDark: boolean;
  primaryInk: string;
  accentInk: string;
  royalInk: string;
  borderSubtle: string;
  calloutFill: string;
  calloutBorder: string;
}

function resolveStylePalette(brand: BrandConfig, style: VideoStyle): EffectivePalette {
  if (style === 'blackboard') {
    return {
      isDark: true,
      primaryInk: '#F8FAFC',
      accentInk: '#2DD4BF',
      royalInk: '#FDE047',
      borderSubtle: 'rgba(248, 250, 252, 0.16)',
      calloutFill: 'rgba(45, 212, 191, 0.12)',
      calloutBorder: '#2DD4BF',
    };
  }
  if (style === 'dark-promo') {
    return {
      isDark: true,
      primaryInk: '#FFFFFF',
      accentInk: '#00E5D4',
      royalInk: '#38BDF8',
      borderSubtle: 'rgba(255, 255, 255, 0.14)',
      calloutFill: 'rgba(0, 229, 212, 0.12)',
      calloutBorder: '#00E5D4',
    };
  }
  return {
    isDark: false,
    primaryInk: brand.primaryColor,
    accentInk: brand.accentColor,
    royalInk: brand.royalColor || '#1D4ED8',
    borderSubtle: '#E2E8F0',
    calloutFill: 'rgba(0, 191, 178, 0.05)',
    calloutBorder: brand.accentColor,
  };
}

function drawStyleBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  brand: BrandConfig,
  style: VideoStyle,
  rawProgress: number
): void {
  const minDim = Math.min(w, h);

  if (style === 'blackboard') {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, minDim * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    grad.addColorStop(0, '#183C31');
    grad.addColorStop(1, '#0A1E18');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = Math.max(2, minDim * 0.004);
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.restore();
    return;
  }

  if (style === 'dark-promo') {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, minDim * 0.08, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
    grad.addColorStop(0, '#123163');
    grad.addColorStop(0.55, '#091B3D');
    grad.addColorStop(1, '#040B1C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    const drift = Math.sin(rawProgress * Math.PI * 2) * minDim * 0.03;
    const g1 = ctx.createRadialGradient(w * 0.2, h * 0.25 + drift, 0, w * 0.2, h * 0.25 + drift, minDim * 0.45);
    g1.addColorStop(0, 'rgba(0, 229, 212, 0.14)');
    g1.addColorStop(1, 'rgba(0, 229, 212, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.82, h * 0.78 - drift, 0, w * 0.82, h * 0.78 - drift, minDim * 0.5);
    g2.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
    g2.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }

  if (style === 'motion-gradient') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#F8FAFC');
    grad.addColorStop(0.5, '#EFF6FF');
    grad.addColorStop(1, '#ECFEFF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    const drift = Math.sin(rawProgress * Math.PI * 2) * minDim * 0.025;
    ctx.fillStyle = 'rgba(0, 191, 178, 0.07)';
    ctx.beginPath();
    ctx.arc(w * 0.14, h * 0.2 + drift, minDim * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(29, 78, 216, 0.06)';
    ctx.beginPath();
    ctx.arc(w * 0.88, h * 0.82 - drift, minDim * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (style === 'grid-notebook') {
    ctx.fillStyle = '#FAFBFD';
    ctx.fillRect(0, 0, w, h);

    const step = Math.max(24, Math.round(minDim * 0.04));
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(244, 63, 94, 0.22)';
    ctx.lineWidth = 2;
    const marginX = Math.max(48, Math.round(w * 0.06));
    ctx.beginPath();
    ctx.moveTo(w - marginX, 0);
    ctx.lineTo(w - marginX, h);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (style === 'kinetic-typography') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, '#F1F5F9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  ctx.fillStyle = brand.backgroundColor || '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
}

function drawTopBottomFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  brand: BrandConfig,
  palette: EffectivePalette
): { topY: number; bottomLineY: number } {
  const minDim = Math.min(w, h);
  const topY = Math.round(Math.max(26, Math.min(108, h * 0.056)));
  const bottomLineY = Math.round(h - Math.max(44, Math.min(120, h * 0.064)));

  if (!brand.showFrameLines) {
    return { topY: Math.round(h * 0.03), bottomLineY: Math.round(h - h * 0.03) };
  }

  ctx.save();

  ctx.strokeStyle = palette.borderSubtle;
  ctx.lineWidth = Math.max(1.2, minDim * 0.0018);

  const arcRadius = Math.max(24, Math.min(78, minDim * 0.068));
  ctx.beginPath();
  ctx.arc(0, 0, arcRadius, 0, Math.PI / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w, 0, arcRadius, Math.PI / 2, Math.PI);
  ctx.stroke();

  const barInset = Math.max(22, Math.min(60, w * 0.045));
  const titleFontSize = Math.round(Math.max(13, Math.min(26, minDim * 0.024)));
  const estimatedTitleSpace = brand.topTitle.trim()
    ? Math.min(w * 0.42, Math.max(140, brand.topTitle.trim().length * titleFontSize * 0.72 + 48))
    : 40;
  const barLen = Math.max(24, (w - barInset * 2 - estimatedTitleSpace) / 2);

  const leftGrad = ctx.createLinearGradient(barInset, topY, barInset + barLen, topY);
  leftGrad.addColorStop(0, palette.royalInk);
  leftGrad.addColorStop(1, palette.accentInk);

  const rightGrad = ctx.createLinearGradient(w - barInset - barLen, topY, w - barInset, topY);
  rightGrad.addColorStop(0, palette.accentInk);
  rightGrad.addColorStop(1, palette.royalInk);

  ctx.lineWidth = Math.max(2.2, Math.min(4.2, minDim * 0.0038));
  ctx.lineCap = 'round';

  ctx.strokeStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(barInset, topY);
  ctx.lineTo(barInset + barLen, topY);
  ctx.stroke();

  ctx.strokeStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(w - barInset - barLen, topY);
  ctx.lineTo(w - barInset, topY);
  ctx.stroke();

  if (brand.topTitle.trim()) {
    ctx.fillStyle = palette.primaryInk;
    ctx.font = `800 ${titleFontSize}px "Plus Jakarta Sans", "Cairo", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'ltr';
    ctx.fillText(brand.topTitle.trim(), w / 2, topY, w * 0.45);
  }

  ctx.strokeStyle = palette.borderSubtle;
  ctx.lineWidth = Math.max(1.2, minDim * 0.0016);
  ctx.beginPath();
  ctx.moveTo(barInset, bottomLineY);
  ctx.lineTo(w - barInset, bottomLineY);
  ctx.stroke();

  if (brand.bottomTitle.trim()) {
    const bottomFontSize = Math.round(Math.max(12, Math.min(22, minDim * 0.02)));
    ctx.fillStyle = palette.accentInk;
    ctx.font = `700 ${bottomFontSize}px "Plus Jakarta Sans", "Cairo", sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.direction = 'ltr';
    ctx.fillText(brand.bottomTitle.trim(), w - barInset, (bottomLineY + h) / 2, w * 0.5);
  }

  ctx.restore();
  return { topY, bottomLineY };
}

function drawProgressiveStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: IconStroke[],
  centerX: number,
  centerY: number,
  size: number,
  progress: number,
  palette: EffectivePalette
): { tipX: number; tipY: number } | null {
  if (strokes.length === 0 || progress <= 0) return null;

  const totalLen = getIconTotalLength(strokes);
  const targetLen = totalLen * clamp01(progress);

  const scale = size / 100;
  const originX = centerX - size / 2;
  const originY = centerY - size / 2;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let traversed = 0;
  let lastTip: { tipX: number; tipY: number } | null = null;

  for (const stroke of strokes) {
    const strokeLen = Math.max(getStrokeLength(stroke.points), 1);
    const strokeColor = stroke.color === 'accent' ? palette.accentInk : palette.primaryInk;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.5, (stroke.width ?? 3) * (size / 100) * 1.05);

    if (traversed + strokeLen <= targetLen) {
      ctx.beginPath();
      stroke.points.forEach(([px, py], idx) => {
        const sx = originX + px * scale;
        const sy = originY + py * scale;
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
      const endPt = stroke.points[stroke.points.length - 1];
      lastTip = {
        tipX: originX + endPt[0] * scale,
        tipY: originY + endPt[1] * scale,
      };
      traversed += strokeLen;
    } else if (traversed < targetLen) {
      const partial = sampleStrokeAt(stroke.points, targetLen - traversed);
      if (partial.drawnPoints.length >= 2) {
        ctx.beginPath();
        partial.drawnPoints.forEach(([px, py], idx) => {
          const sx = originX + px * scale;
          const sy = originY + py * scale;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
      }
      lastTip = {
        tipX: originX + partial.x * scale,
        tipY: originY + partial.y * scale,
      };
      break;
    } else {
      break;
    }
  }

  ctx.restore();
  return lastTip;
}

function drawProgressiveIcon(
  ctx: CanvasRenderingContext2D,
  iconId: IconId,
  centerX: number,
  centerY: number,
  size: number,
  progress: number,
  palette: EffectivePalette
): { tipX: number; tipY: number } | null {
  if (iconId === 'none' || progress <= 0) return null;
  const def = ICON_DEFINITIONS[iconId];
  if (!def) return null;
  return drawProgressiveStrokes(ctx, def.strokes, centerX, centerY, size, progress, palette);
}

function drawProgressiveImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  centerX: number,
  centerY: number,
  maxW: number,
  maxH: number,
  progress: number,
  isDarkBackground: boolean,
  revealMode: ImageRevealMode = 'standard',
  beforeImg?: HTMLImageElement | null
): { tipX: number; tipY: number } | null {
  const hasAfter = img.complete && img.naturalWidth > 0;
  const hasBefore = Boolean(beforeImg && beforeImg.complete && beforeImg.naturalWidth > 0);
  if ((!hasAfter && !hasBefore) || progress <= 0) return null;

  const baseImg = hasAfter ? img : beforeImg!;
  const p = clamp01(progress);
  const ratio = Math.min(maxW / baseImg.naturalWidth, maxH / baseImg.naturalHeight);
  const drawW = baseImg.naturalWidth * ratio;
  const drawH = baseImg.naturalHeight * ratio;
  const left = centerX - drawW / 2;
  const top = centerY - drawH / 2;

  const drawContained = (targetImg: HTMLImageElement, grayscaleSketch = false) => {
    ctx.save();
    if (grayscaleSketch) {
      ctx.filter = 'grayscale(100%) contrast(165%) brightness(108%)';
    }
    if (isDarkBackground) {
      const pad = Math.max(10, Math.min(18, drawW * 0.08));
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(left - pad, top - pad, drawW + pad * 2, drawH + pad * 2, Math.max(12, pad));
      ctx.fill();
      ctx.drawImage(targetImg, left, top, drawW, drawH);
    } else {
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(targetImg, left, top, drawW, drawH);
    }
    ctx.restore();
  };

  if (revealMode === 'before-after' || revealMode === 'outline-then-color') {
    const sketchPhase = clamp01(p / 0.48);
    const colorPhase = clamp01((p - 0.48) / 0.52);

    // Phase 1: sketch/before layer
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 14, top - 14, (drawW + 28) * sketchPhase, drawH + 28);
    ctx.clip();
    if (revealMode === 'before-after' && hasBefore) {
      drawContained(beforeImg!, false);
    } else if (hasAfter) {
      drawContained(img, true);
    }
    ctx.restore();

    // Phase 2: colored final layer sweeping across the sketch
    if (colorPhase > 0 && hasAfter) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(left - 14, top - 14, (drawW + 28) * colorPhase, drawH + 28);
      ctx.clip();
      drawContained(img, false);
      ctx.restore();
    }

    const activeSweep = colorPhase > 0 ? colorPhase : sketchPhase;
    const scanY = centerY + Math.sin(activeSweep * Math.PI * 12) * (drawH * 0.3);
    return { tipX: left + drawW * activeSweep, tipY: scanY };
  }

  if (revealMode === 'standard' && p >= 0.999) {
    // Allow subtle Ken Burns motion when called with full progress
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(left - 14, top - 14, (drawW + 28) * p, drawH + 28);
  ctx.clip();
  drawContained(baseImg, false);
  ctx.restore();

  const scanY = centerY + Math.sin(p * Math.PI * 10) * (drawH * 0.28);
  return { tipX: left + drawW * p, tipY: scanY };
}

function drawKenBurnsAnimatedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  centerX: number,
  centerY: number,
  maxW: number,
  maxH: number,
  rawProgress: number
): void {
  if (!img.complete || img.naturalWidth <= 0) return;
  const p = clamp01(rawProgress);
  const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
  const baseW = img.naturalWidth * ratio;
  const baseH = img.naturalHeight * ratio;
  const left = centerX - baseW / 2;
  const top = centerY - baseH / 2;
  const radius = Math.max(12, Math.min(22, Math.min(baseW, baseH) * 0.05));
  const zoom = lerp(1.0, 1.09, easeInOutCubic(p));
  const panX = lerp(-baseW * 0.018, baseW * 0.018, p);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top, baseW, baseH, radius);
  ctx.clip();
  ctx.translate(centerX + panX, centerY);
  ctx.scale(zoom, zoom);
  ctx.drawImage(img, -baseW / 2, -baseH / 2, baseW, baseH);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(22, 119, 255, 0.26)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(left, top, baseW, baseH, radius);
  ctx.stroke();
  ctx.restore();
}

function drawProgressiveVideo(
  ctx: CanvasRenderingContext2D,
  videoEl: HTMLVideoElement,
  centerX: number,
  centerY: number,
  maxW: number,
  maxH: number,
  progress: number,
  isDarkBackground: boolean
): { tipX: number; tipY: number } | null {
  if (videoEl.readyState < 2 || videoEl.videoWidth <= 0 || videoEl.videoHeight <= 0 || progress <= 0) {
    return null;
  }
  const p = clamp01(progress);
  const ratio = Math.min(maxW / videoEl.videoWidth, maxH / videoEl.videoHeight);
  const drawW = videoEl.videoWidth * ratio;
  const drawH = videoEl.videoHeight * ratio;
  const left = centerX - drawW / 2;
  const top = centerY - drawH / 2;
  const radius = Math.max(10, Math.min(18, Math.min(drawW, drawH) * 0.06));

  ctx.save();
  ctx.globalAlpha *= Math.min(1, p * 2.2);
  ctx.beginPath();
  ctx.roundRect(left, top, drawW, drawH, radius);
  ctx.clip();
  ctx.drawImage(videoEl, left, top, drawW, drawH);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = isDarkBackground ? 'rgba(255,255,255,0.22)' : 'rgba(42,56,144,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(left, top, drawW, drawH, radius);
  ctx.stroke();
  ctx.restore();

  return null;
}

function drawProgressiveTextLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  font: string,
  color: string,
  dir: 'rtl' | 'ltr',
  progress: number,
  maxWidth: number,
  highlightBarColor?: string
): { tipX: number; tipY: number } | null {
  const trimmed = text.trim();
  if (!trimmed || progress <= 0) return null;

  ctx.save();
  ctx.font = font;
  ctx.direction = dir;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const metrics = ctx.measureText(trimmed);
  const measuredW = Math.min(metrics.width, maxWidth);
  const fontSizeMatch = font.match(/(\d+)px/);
  const fontSize = fontSizeMatch ? parseInt(fontSizeMatch[1], 10) : 48;
  const lineHeight = fontSize * 1.55;

  const boxLeft = centerX - measuredW / 2 - 16;
  const boxRight = centerX + measuredW / 2 + 16;
  const boxWidth = boxRight - boxLeft;
  const boxTop = centerY - lineHeight / 2;

  const p = clamp01(progress);

  if (highlightBarColor) {
    ctx.save();
    ctx.fillStyle = highlightBarColor;
    ctx.beginPath();
    ctx.roundRect(boxLeft, centerY - fontSize * 0.55, boxWidth * p, fontSize * 1.1, 10);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.beginPath();
  if (dir === 'rtl') {
    const revealLeft = boxRight - boxWidth * p;
    ctx.rect(revealLeft, boxTop, boxWidth * p + 8, lineHeight);
  } else {
    ctx.rect(boxLeft - 8, boxTop, boxWidth * p + 8, lineHeight);
  }
  ctx.clip();

  ctx.fillStyle = color;
  ctx.fillText(trimmed, centerX, centerY, maxWidth);
  ctx.restore();

  const edgeX = dir === 'rtl' ? boxRight - boxWidth * p : boxLeft + boxWidth * p;
  const wobbleY = p < 1 ? Math.sin(p * Math.PI * 14) * (fontSize * 0.24) : 0;
  const tipY = centerY + wobbleY;

  ctx.restore();
  return { tipX: edgeX, tipY };
}

function drawProgressiveDivider(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  totalWidth: number,
  progress: number,
  dir: 'rtl' | 'ltr',
  palette: EffectivePalette,
  lineWidth = 3.2
): { tipX: number; tipY: number } | null {
  if (progress <= 0) return null;
  const p = easeOutCubic(progress);
  const half = totalWidth / 2;
  const startX = dir === 'rtl' ? centerX + half : centerX - half;
  const endX = dir === 'rtl' ? centerX - half : centerX + half;
  const currentX = lerp(startX, endX, p);

  const grad = ctx.createLinearGradient(centerX - half, y, centerX + half, y);
  grad.addColorStop(0, palette.royalInk);
  grad.addColorStop(0.5, palette.accentInk);
  grad.addColorStop(1, palette.royalInk);

  ctx.save();
  ctx.strokeStyle = grad;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, y);
  ctx.lineTo(currentX, y);
  ctx.stroke();
  ctx.restore();

  return { tipX: currentX, tipY: y };
}

function drawBrandEmblemOrLogo(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  progress: number,
  brand: BrandConfig,
  palette: EffectivePalette,
  maxBoxSize: number,
  includeWordmark: boolean,
  loadedLogoImg?: HTMLImageElement | null
): { tipX: number; tipY: number } | null {
  if (progress <= 0) return null;

  if (loadedLogoImg && loadedLogoImg.complete && loadedLogoImg.naturalWidth > 0) {
    return drawProgressiveImage(
      ctx,
      loadedLogoImg,
      centerX,
      centerY,
      maxBoxSize,
      maxBoxSize,
      progress,
      palette.isDark
    );
  }

  const p = clamp01(progress);
  const scaleFactor = maxBoxSize / 260;
  const boxW = (includeWordmark ? 440 : 230) * scaleFactor;
  const boxH = 165 * scaleFactor;
  const left = centerX - boxW / 2;
  const top = centerY - boxH / 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, boxW * p, boxH);
  ctx.clip();

  ctx.save();
  const emblemX = includeWordmark ? left + 92 * scaleFactor : centerX;
  const emblemY = centerY + 6 * scaleFactor;
  ctx.translate(emblemX, emblemY);
  ctx.scale(scaleFactor, scaleFactor);

  ctx.fillStyle = palette.primaryInk;
  ctx.font = '900 66px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'ltr';
  ctx.fillText('AFH', 0, 8);

  ctx.fillStyle = palette.royalInk;
  ctx.beginPath();
  ctx.arc(10, 12, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.isDark ? '#2D3748' : '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(4, 3);
  ctx.lineTo(20, 12);
  ctx.lineTo(4, 21);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = palette.accentInk;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-66, 28);
  ctx.quadraticCurveTo(6, 56, 74, -4);
  ctx.stroke();

  if (includeWordmark) {
    const brandLabel = brand.bottomTitle.trim() || brand.topTitle.trim() || 'AFH AI';
    ctx.font = '800 44px "Plus Jakarta Sans", "Cairo", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const parts = brandLabel.split(' ');
    if (parts.length >= 2) {
      ctx.fillStyle = palette.primaryInk;
      ctx.fillText(parts[0], 92, 6);
      const firstW = ctx.measureText(parts[0] + ' ').width;
      ctx.fillStyle = palette.accentInk;
      ctx.fillText(parts.slice(1).join(' '), 92 + firstW, 6);
    } else {
      ctx.fillStyle = palette.primaryInk;
      ctx.fillText(brandLabel, 92, 6);
    }
  }

  ctx.restore();
  ctx.restore();

  const scanY = centerY + Math.sin(p * Math.PI * 8) * 32 * scaleFactor;
  return { tipX: left + boxW * p, tipY: scanY };
}

function drawContactCallout(
  ctx: CanvasRenderingContext2D,
  callout: string,
  centerX: number,
  centerY: number,
  boxW: number,
  boxH: number,
  progress: number,
  palette: EffectivePalette
): { tipX: number; tipY: number } | null {
  const trimmed = callout.trim();
  if (!trimmed || progress <= 0) return null;

  const p = clamp01(progress);

  const colonIdx = trimmed.indexOf(':');
  const hasLabelAndDigits = colonIdx !== -1;
  const labelPart = hasLabelAndDigits ? trimmed.slice(0, colonIdx + 1).trim() : trimmed;
  const numberPart = hasLabelAndDigits ? trimmed.slice(colonIdx + 1).trim() : '';

  const boxLeft = centerX - boxW / 2;
  const boxTop = centerY - boxH / 2;
  const radius = Math.max(10, Math.min(24, boxH * 0.14));

  ctx.save();

  const boxProg = clamp01(p / 0.32);
  ctx.strokeStyle = palette.calloutBorder;
  ctx.lineWidth = Math.max(2, Math.min(4, boxH * 0.025));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (boxProg > 0.2) {
    ctx.fillStyle = palette.calloutFill;
    ctx.beginPath();
    ctx.roundRect(boxLeft, boxTop, boxW, boxH, radius);
    ctx.fill();
  }

  const perimeter = 2 * (boxW + boxH);
  const drawnLen = perimeter * easeOutCubic(boxProg);
  ctx.beginPath();
  ctx.moveTo(boxLeft, boxTop);
  let rem = drawnLen;
  let penTip: { tipX: number; tipY: number } = { tipX: boxLeft, tipY: boxTop };

  if (rem > 0) {
    const seg = Math.min(rem, boxW);
    ctx.lineTo(boxLeft + seg, boxTop);
    penTip = { tipX: boxLeft + seg, tipY: boxTop };
    rem -= seg;
  }
  if (rem > 0) {
    const seg = Math.min(rem, boxH);
    ctx.lineTo(boxLeft + boxW, boxTop + seg);
    penTip = { tipX: boxLeft + boxW, tipY: boxTop + seg };
    rem -= seg;
  }
  if (rem > 0) {
    const seg = Math.min(rem, boxW);
    ctx.lineTo(boxLeft + boxW - seg, boxTop + boxH);
    penTip = { tipX: boxLeft + boxW - seg, tipY: boxTop + boxH };
    rem -= seg;
  }
  if (rem > 0) {
    const seg = Math.min(rem, boxH);
    ctx.lineTo(boxLeft, boxTop + boxH - seg);
    penTip = { tipX: boxLeft, tipY: boxTop + boxH - seg };
  }
  ctx.stroke();

  if (p > 0.32) {
    const textProg = clamp01((p - 0.32) / 0.68);
    if (hasLabelAndDigits && numberPart) {
      const labelProg = clamp01(textProg / 0.48);
      const numProg = clamp01((textProg - 0.48) / 0.52);

      const labelFontSize = Math.round(Math.max(15, Math.min(40, boxH * 0.22)));
      const numFontSize = Math.round(Math.max(18, Math.min(58, boxH * 0.31)));

      const labelY = centerY - boxH * 0.2;
      const numY = centerY + boxH * 0.2;

      const lTip = drawProgressiveTextLine(
        ctx,
        labelPart,
        centerX,
        labelY,
        `700 ${labelFontSize}px "Cairo", sans-serif`,
        palette.primaryInk,
        'rtl',
        labelProg,
        boxW - 36
      );
      if (textProg <= 0.48 && lTip) {
        penTip = lTip;
      }

      if (numProg > 0) {
        const nTip = drawProgressiveTextLine(
          ctx,
          numberPart,
          centerX,
          numY,
          `800 ${numFontSize}px "Plus Jakarta Sans", sans-serif`,
          palette.royalInk,
          'ltr',
          numProg,
          boxW - 36
        );
        if (nTip) penTip = nTip;
      }
    } else {
      const singleFontSize = Math.round(Math.max(16, Math.min(42, boxH * 0.28)));
      const tTip = drawProgressiveTextLine(
        ctx,
        trimmed,
        centerX,
        centerY,
        `800 ${singleFontSize}px "Cairo", "Plus Jakarta Sans", sans-serif`,
        palette.primaryInk,
        'rtl',
        textProg,
        boxW - 36
      );
      if (tTip) penTip = tTip;
    }
  }

  ctx.restore();
  return penTip;
}

function drawPenHand(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  angleDeg: number,
  brand: BrandConfig,
  palette: EffectivePalette,
  scaleMult = 1.0,
  loadedPenImg?: HTMLImageElement | null
): void {
  if (loadedPenImg && loadedPenImg.complete && loadedPenImg.naturalWidth > 0) {
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(((angleDeg - 18) * Math.PI) / 180);
    const drawW = 190 * scaleMult;
    const drawH = (loadedPenImg.naturalHeight / loadedPenImg.naturalWidth) * drawW;
    ctx.drawImage(loadedPenImg, 0, 0, drawW, drawH);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate((angleDeg * Math.PI) / 180);
  const s = 0.68 * scaleMult;
  ctx.scale(s, s);

  ctx.shadowColor = 'rgba(15, 43, 70, 0.16)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 5;

  ctx.fillStyle = palette.accentInk;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(11, -5);
  ctx.lineTo(11, 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2A3890';
  ctx.beginPath();
  ctx.moveTo(11, -5.5);
  ctx.lineTo(29, -8.5);
  ctx.lineTo(29, 8.5);
  ctx.lineTo(11, 5.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.accentInk;
  ctx.beginPath();
  ctx.roundRect(27, -8.5, 68, 17, 4);
  ctx.fill();

  ctx.fillStyle = brand.primaryColor;
  ctx.beginPath();
  ctx.roundRect(78, -8.5, 20, 17, 3);
  ctx.fill();

  ctx.fillStyle = '#F3C7A0';
  ctx.strokeStyle = '#DBA479';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(30, 6);
  ctx.quadraticCurveTo(54, 4, 78, 14);
  ctx.lineTo(106, 30);
  ctx.lineTo(98, 72);
  ctx.quadraticCurveTo(60, 74, 40, 52);
  ctx.quadraticCurveTo(22, 34, 30, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F6D0AC';
  ctx.beginPath();
  ctx.moveTo(22, -3);
  ctx.quadraticCurveTo(38, -16, 58, -9);
  ctx.quadraticCurveTo(64, -1, 50, 6);
  ctx.quadraticCurveTo(34, 8, 22, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F8D6B6';
  ctx.beginPath();
  ctx.moveTo(20, 4);
  ctx.quadraticCurveTo(34, 20, 60, 21);
  ctx.quadraticCurveTo(68, 13, 56, 4);
  ctx.quadraticCurveTo(36, 0, 20, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ECBA8E';
  ctx.beginPath();
  ctx.roundRect(42, 23, 26, 13, 6.5);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(47, 37, 24, 12, 6);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(94, 22);
  ctx.lineTo(108, 26);
  ctx.lineTo(100, 76);
  ctx.lineTo(86, 72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = brand.sleeveColor || brand.primaryColor;
  ctx.beginPath();
  ctx.moveTo(104, 24);
  ctx.lineTo(188, 52);
  ctx.lineTo(166, 108);
  ctx.lineTo(94, 76);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export interface RendererAssets {
  logoImg?: HTMLImageElement | null;
  sceneImg?: HTMLImageElement | null;
  beforeImg?: HTMLImageElement | null;
  penImg?: HTMLImageElement | null;
  sceneVideo?: HTMLVideoElement | null;
}

function applyTransitionTransform(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stageTop: number,
  stageBottom: number,
  transition: TransitionType,
  enterProgress: number,
  exitFade: number
): void {
  const easeIn = easeInOutCubic(enterProgress);
  const easeOut = easeInOutCubic(exitFade);

  let alpha = 1 - easeOut;
  let offsetX = 0;
  let offsetY = 0;
  let scale = 1;

  if (transition === 'none') {
    ctx.globalAlpha = 1;
    return;
  }

  if (transition === 'fade') {
    alpha *= easeIn;
  } else if (transition === 'slide-left') {
    alpha *= Math.min(1, easeIn * 1.4);
    offsetX = (1 - easeIn) * (w * 0.28) - easeOut * (w * 0.24);
  } else if (transition === 'slide-right') {
    alpha *= Math.min(1, easeIn * 1.4);
    offsetX = -(1 - easeIn) * (w * 0.28) + easeOut * (w * 0.24);
  } else if (transition === 'slide-up') {
    alpha *= Math.min(1, easeIn * 1.4);
    offsetY = (1 - easeIn) * (h * 0.16) - easeOut * (h * 0.12);
  } else if (transition === 'zoom-in') {
    alpha *= Math.min(1, easeIn * 1.4);
    scale = lerp(0.86, 1.0, easeIn) + easeOut * 0.08;
  } else if (transition === 'zoom-out') {
    alpha *= Math.min(1, easeIn * 1.4);
    scale = lerp(1.14, 1.0, easeIn) - easeOut * 0.08;
  } else if (transition === 'wipe') {
    const clipW = w * easeIn * (1 - easeOut);
    ctx.beginPath();
    ctx.rect(0, stageTop - 16, clipW, stageBottom - stageTop + 32);
    ctx.clip();
  }

  ctx.globalAlpha = clamp01(alpha);
  if (offsetX !== 0 || offsetY !== 0 || scale !== 1) {
    const cx = w / 2;
    const cy = (stageTop + stageBottom) / 2;
    ctx.translate(cx + offsetX, cy + offsetY);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
  }
}

function renderSceneLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topY: number,
  bottomLineY: number,
  brand: BrandConfig,
  style: VideoStyle,
  palette: EffectivePalette,
  scene: Scene,
  localTimeSec: number,
  sceneDurationSec: number,
  assets: RendererAssets,
  options: {
    showPen: boolean;
    transitionOverride?: { enterProgress: number; exitFade: number; transition: TransitionType };
  }
): void {
  const phases = computeScenePhases(
    localTimeSec,
    sceneDurationSec,
    scene,
    brand.penSpeed
  );
  const dir = resolveSceneDirection(scene);
  const transition =
    options.transitionOverride?.transition ?? scene.transition ?? brand.defaultTransition ?? 'fade';
  const enterProgress = options.transitionOverride?.enterProgress ?? phases.enterProgress;
  const exitFade = options.transitionOverride?.exitFade ?? phases.exitFade;

  const cx = w / 2;
  const stageTop = topY + Math.max(24, h * 0.035);
  const stageBottom = bottomLineY - Math.max(24, h * 0.035);
  const stageH = Math.max(160, stageBottom - stageTop);
  const minDim = Math.min(w, h);
  const isPortrait = h > w * 1.12;

  const hasHeadline = scene.headline.trim().length > 0;
  const hasSubline = scene.subline.trim().length > 0;
  const hasCallout = Boolean(scene.callout && scene.callout.trim().length > 0);
  const hasSimulation = Boolean(scene.simulation);
  const hasWhiteboardShapes = Boolean(scene.whiteboardShapes && scene.whiteboardShapes.length > 0);
  const hasCustomSketch = Boolean(scene.customStrokes && scene.customStrokes.length > 0);
  const hasCustomVideo = Boolean(scene.customVideoDataUrl && assets.sceneVideo);
  const hasCustomImage = Boolean(
    (scene.customImageDataUrl && assets.sceneImg) ||
      (scene.beforeImageDataUrl && assets.beforeImg)
  );
  const effectiveRevealMode: ImageRevealMode =
    scene.imageRevealMode ||
    (scene.beforeImageDataUrl ? 'before-after' : 'standard');
  const hasIcon =
    scene.layout !== 'text-only' &&
    (scene.icon !== 'none' ||
      scene.layout === 'logo-top-text-bottom' ||
      hasCustomSketch ||
      hasCustomImage ||
      hasCustomVideo ||
      hasWhiteboardShapes);

  const baseScale = isPortrait
    ? Math.min(w / 1080, stageH / 1450)
    : Math.min(w / 1200, stageH / 600);
  const s = Math.max(0.28, Math.min(1.6, baseScale));

  const kineticMult = style === 'kinetic-typography' ? 1.2 : 1.0;
  const rawHeadlinePx = (scene.headline.length > 26 ? 46 : 56) * s * kineticMult * (isPortrait ? 1.15 : 1.0);
  const headlinePx = Math.round(Math.max(18, Math.min(82, rawHeadlinePx)));
  const sublinePx = Math.round(Math.max(14, Math.min(62, (scene.subline.length > 30 ? 34 : 42) * s * (isPortrait ? 1.15 : 1.0))));

  const headlineFont = `800 ${headlinePx}px "Cairo", "Plus Jakarta Sans", sans-serif`;
  const sublineFont = `700 ${sublinePx}px "Cairo", "Plus Jakarta Sans", sans-serif`;

  const logoBoxSize = Math.round(Math.min(w * 0.56, stageH * 0.34, (isPortrait ? 390 : 255) * s));
  const mainIconSize = Math.round(Math.min(w * 0.38, stageH * 0.3, (isPortrait ? 235 : 165) * s));
  const miniIconSize = Math.round(Math.min(w * 0.25, stageH * 0.16, 155 * s));

  const calloutBoxW = Math.round(Math.min(w * 0.82, (isPortrait ? 820 : 620) * s));
  const calloutBoxH = Math.round(Math.min(stageH * 0.24, (isPortrait ? 196 : 108) * s));

  // If this scene holds a dedicated self-playing Educational Simulation, give it prime stage space!
  if (hasSimulation && scene.simulation) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, topY + 2, w, Math.max(40, bottomLineY - topY - 4));
    ctx.clip();
    applyTransitionTransform(ctx, w, h, stageTop, stageBottom, transition, enterProgress, exitFade);

    let headY = stageTop + 26 * s;
    if (scene.badgeText?.trim()) {
      const bFontPx = Math.round(Math.max(12, 16 * s));
      ctx.font = `800 ${bFontPx}px "Cairo", sans-serif`;
      const bw = Math.min(w * 0.6, ctx.measureText(scene.badgeText.trim()).width + 32);
      const bGrad = ctx.createLinearGradient(cx - bw / 2, headY, cx + bw / 2, headY);
      bGrad.addColorStop(0, '#1677FF');
      bGrad.addColorStop(1, '#00E6C7');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.roundRect(cx - bw / 2, headY - 12, bw, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(scene.badgeText.trim(), cx, headY + 2);
      headY += 34;
    }

    if (hasHeadline) {
      drawProgressiveTextLine(
        ctx,
        scene.headline,
        cx,
        headY + headlinePx * 0.4,
        headlineFont,
        scene.headlineColor === 'accent' ? palette.accentInk : palette.primaryInk,
        dir,
        Math.min(1, phases.headlineProgress * 2.2),
        w * 0.86
      );
      headY += headlinePx * 1.15;
    }

    const simPadX = Math.round(w * (isPortrait ? 0.06 : 0.08));
    const simTop = headY + 8;
    const simH = Math.max(220, stageBottom - simTop - 16);
    const simTip = renderSimulationWidget(
      ctx,
      scene.simulation,
      { x: simPadX, y: simTop, w: w - simPadX * 2, h: simH },
      phases.rawProgress,
      dir
    );
    ctx.restore();

    if (options.showPen && brand.showPenHand !== false && simTip && phases.rawProgress < 0.92) {
      const penScale = Math.max(0.55, Math.min(1.4, minDim / 850));
      drawPenHand(ctx, simTip.tipX, simTip.tipY, 18, brand, palette, penScale, assets.penImg);
    }
    return;
  }

  interface SlotItem {
    key: 'logoOrIcon' | 'headline' | 'subline' | 'divider' | 'bottomIcon' | 'callout' | 'miniAccent';
    height: number;
  }

  const slots: SlotItem[] = [];
  const iconFirst = scene.layout === 'icon-top-text-bottom' || scene.layout === 'logo-top-text-bottom';

  if (hasIcon && iconFirst) {
    slots.push({
      key: 'logoOrIcon',
      height: scene.layout === 'logo-top-text-bottom' ? logoBoxSize : mainIconSize,
    });
  }
  if (hasHeadline) {
    slots.push({ key: 'headline', height: headlinePx * 1.35 });
  }
  if (hasSubline) {
    slots.push({ key: 'subline', height: sublinePx * 1.35 });
  }
  if (scene.showDivider) {
    slots.push({ key: 'divider', height: Math.max(14, 24 * s) });
  }
  if (hasIcon && !iconFirst) {
    slots.push({ key: 'bottomIcon', height: hasWhiteboardShapes ? mainIconSize * 1.35 : mainIconSize });
  }
  if (hasCallout) {
    slots.push({ key: 'callout', height: calloutBoxH });
  }
  if (
    scene.layout === 'logo-top-text-bottom' &&
    isPortrait &&
    (hasCustomSketch || hasCustomImage || scene.icon !== 'none')
  ) {
    slots.push({ key: 'miniAccent', height: miniIconSize });
  }

  const baseGap = Math.max(10, Math.min(48, stageH * (isPortrait ? 0.032 : 0.035)));
  const rawTotalH =
    slots.reduce((acc, item) => acc + item.height, 0) + Math.max(0, slots.length - 1) * baseGap;
  const compress = rawTotalH > stageH * 0.92 ? (stageH * 0.92) / rawTotalH : 1;

  const effGap = baseGap * compress;
  const effTotalH =
    slots.reduce((acc, item) => acc + item.height * compress, 0) +
    Math.max(0, slots.length - 1) * effGap;

  let cursorY = stageTop + (stageH - effTotalH) / 2;
  const yMap: Partial<Record<SlotItem['key'], number>> = {};
  for (const slot of slots) {
    const hSlot = slot.height * compress;
    yMap[slot.key] = cursorY + hSlot / 2;
    cursorY += hSlot + effGap;
  }

  const headlineColor = scene.headlineColor === 'accent' ? palette.accentInk : palette.primaryInk;
  const sublineColor = scene.sublineColor === 'accent' ? palette.accentInk : palette.primaryInk;

  let activePenTip: { tipX: number; tipY: number } | null = null;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, topY + 2, w, Math.max(40, bottomLineY - topY - 4));
  ctx.clip();
  applyTransitionTransform(ctx, w, h, stageTop, stageBottom, transition, enterProgress, exitFade);

  if (scene.badgeText?.trim()) {
    const badgeY = stageTop + 14;
    ctx.save();
    ctx.font = `800 ${Math.round(Math.max(12, 15 * s))}px "Cairo", sans-serif`;
    const bw = Math.min(w * 0.65, ctx.measureText(scene.badgeText.trim()).width + 28);
    const bGrad = ctx.createLinearGradient(cx - bw / 2, badgeY, cx + bw / 2, badgeY);
    bGrad.addColorStop(0, '#1677FF');
    bGrad.addColorStop(1, '#00E6C7');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.roundRect(cx - bw / 2, badgeY, bw, 26, 7);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.badgeText.trim(), cx, badgeY + 13);
    ctx.restore();
  }

  if (yMap.logoOrIcon !== undefined) {
    let iconTip: { tipX: number; tipY: number } | null = null;
    if (scene.layout === 'logo-top-text-bottom') {
      const headlineMentionsBrand = scene.headline.toLowerCase().includes('afh');
      iconTip = drawBrandEmblemOrLogo(
        ctx,
        cx,
        yMap.logoOrIcon,
        phases.iconProgress,
        brand,
        palette,
        logoBoxSize * compress,
        !headlineMentionsBrand,
        assets.logoImg
      );
    } else if (hasCustomVideo && assets.sceneVideo) {
      iconTip = drawProgressiveVideo(
        ctx,
        assets.sceneVideo,
        cx,
        yMap.logoOrIcon,
        mainIconSize * 1.55 * compress,
        mainIconSize * 1.2 * compress,
        phases.iconProgress,
        palette.isDark
      );
    } else if (hasCustomImage && (assets.sceneImg || assets.beforeImg)) {
      if (scene.visualMode === 'animated-image' && assets.sceneImg) {
        drawKenBurnsAnimatedImage(
          ctx,
          assets.sceneImg,
          cx,
          yMap.logoOrIcon,
          mainIconSize * 1.65 * compress,
          mainIconSize * 1.3 * compress,
          phases.rawProgress
        );
      } else {
        iconTip = drawProgressiveImage(
          ctx,
          assets.sceneImg || assets.beforeImg!,
          cx,
          yMap.logoOrIcon,
          mainIconSize * 1.45 * compress,
          mainIconSize * 1.15 * compress,
          phases.iconProgress,
          palette.isDark,
          effectiveRevealMode,
          assets.beforeImg
        );
      }
    } else if (hasWhiteboardShapes && scene.whiteboardShapes) {
      const boxW = Math.min(w * 0.78, mainIconSize * 2.1 * compress);
      const boxH = mainIconSize * 1.15 * compress;
      iconTip = drawWhiteboardVectorShapes(
        ctx,
        scene.whiteboardShapes,
        { x: cx - boxW / 2, y: yMap.logoOrIcon - boxH / 2, w: boxW, h: boxH },
        phases.iconProgress
      );
    } else if (hasCustomSketch && scene.customStrokes) {
      iconTip = drawProgressiveStrokes(
        ctx,
        scene.customStrokes,
        cx,
        yMap.logoOrIcon,
        mainIconSize * 1.05 * compress,
        phases.iconProgress,
        palette
      );
    } else {
      iconTip = drawProgressiveIcon(
        ctx,
        scene.icon,
        cx,
        yMap.logoOrIcon,
        mainIconSize * compress,
        phases.iconProgress,
        palette
      );
    }

    if (phases.activeStage === 'icon' && iconTip) {
      activePenTip = iconTip;
    }
  }

  const captionStyle: CaptionStyle = brand.captionStyle || 'classic';
  const headlineHighlight =
    captionStyle === 'highlight-box'
      ? palette.isDark
        ? 'rgba(0, 229, 212, 0.18)'
        : 'rgba(0, 191, 178, 0.14)'
      : style === 'kinetic-typography'
        ? 'rgba(0, 191, 178, 0.14)'
        : undefined;

  if (yMap.headline !== undefined) {
    const lowerHead = scene.headline.trim().toLowerCase();
    const headlineDir =
      lowerHead === 'afh ai' || lowerHead === 'afh studio' ? 'ltr' : dir;
    const hTip =
      scene.wordTimings && scene.wordTimings.length > 0 && scene.visualMode === 'whiteboard'
        ? drawWordByWordProgressiveText(
            ctx,
            scene.headline,
            scene.wordTimings,
            localTimeSec,
            cx,
            yMap.headline,
            headlineFont,
            headlineColor,
            headlineDir,
            phases.headlineProgress,
            w * 0.86
          )
        : drawProgressiveTextLine(
            ctx,
            scene.headline,
            cx,
            yMap.headline,
            headlineFont,
            headlineColor,
            headlineDir,
            phases.headlineProgress,
            w * 0.86,
            headlineHighlight
          );
    if (captionStyle === 'underline-marker' && phases.headlineProgress > 0.05) {
      const markerW = Math.min(w * 0.68, Math.max(140, scene.headline.length * headlinePx * 0.44));
      drawProgressiveDivider(
        ctx,
        cx,
        yMap.headline + headlinePx * 0.62,
        markerW,
        phases.headlineProgress,
        headlineDir,
        palette,
        Math.max(3, headlinePx * 0.08)
      );
    }
    if (phases.activeStage === 'headline' && hTip) {
      activePenTip = hTip;
    }
  }

  if (yMap.subline !== undefined) {
    const sTip =
      scene.wordTimings && scene.wordTimings.length > 0 && scene.visualMode === 'whiteboard'
        ? drawWordByWordProgressiveText(
            ctx,
            scene.subline,
            scene.wordTimings,
            localTimeSec,
            cx,
            yMap.subline,
            sublineFont,
            sublineColor,
            dir,
            phases.sublineProgress,
            w * 0.84
          )
        : drawProgressiveTextLine(
            ctx,
            scene.subline,
            cx,
            yMap.subline,
            sublineFont,
            sublineColor,
            dir,
            phases.sublineProgress,
            w * 0.84,
            captionStyle === 'highlight-box'
              ? palette.isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : 'rgba(15, 43, 70, 0.06)'
              : undefined
          );
    if (phases.activeStage === 'subline' && sTip) {
      activePenTip = sTip;
    }
  }

  if (yMap.divider !== undefined) {
    const dividerW = Math.min(w * 0.52, (isPortrait ? 480 : 390) * s);
    const dTip = drawProgressiveDivider(
      ctx,
      cx,
      yMap.divider,
      dividerW,
      phases.dividerProgress,
      dir,
      palette,
      Math.max(2.4, Math.min(4.6, minDim * 0.004))
    );
    if (phases.activeStage === 'divider' && dTip) {
      activePenTip = dTip;
    }
  }

  if (yMap.bottomIcon !== undefined) {
    let iconTip: { tipX: number; tipY: number } | null = null;
    if (hasCustomVideo && assets.sceneVideo) {
      iconTip = drawProgressiveVideo(
        ctx,
        assets.sceneVideo,
        cx,
        yMap.bottomIcon,
        mainIconSize * 1.55 * compress,
        mainIconSize * 1.2 * compress,
        phases.iconProgress,
        palette.isDark
      );
    } else if (hasCustomImage && (assets.sceneImg || assets.beforeImg)) {
      if (scene.visualMode === 'animated-image' && assets.sceneImg) {
        drawKenBurnsAnimatedImage(
          ctx,
          assets.sceneImg,
          cx,
          yMap.bottomIcon,
          mainIconSize * 1.65 * compress,
          mainIconSize * 1.3 * compress,
          phases.rawProgress
        );
      } else {
        iconTip = drawProgressiveImage(
          ctx,
          assets.sceneImg || assets.beforeImg!,
          cx,
          yMap.bottomIcon,
          mainIconSize * 1.45 * compress,
          mainIconSize * 1.15 * compress,
          phases.iconProgress,
          palette.isDark,
          effectiveRevealMode,
          assets.beforeImg
        );
      }
    } else if (hasWhiteboardShapes && scene.whiteboardShapes) {
      const boxW = Math.min(w * 0.8, mainIconSize * 2.15 * compress);
      const boxH = mainIconSize * 1.25 * compress;
      iconTip = drawWhiteboardVectorShapes(
        ctx,
        scene.whiteboardShapes,
        { x: cx - boxW / 2, y: yMap.bottomIcon - boxH / 2, w: boxW, h: boxH },
        phases.iconProgress
      );
    } else if (hasCustomSketch && scene.customStrokes) {
      iconTip = drawProgressiveStrokes(
        ctx,
        scene.customStrokes,
        cx,
        yMap.bottomIcon,
        mainIconSize * 1.05 * compress,
        phases.iconProgress,
        palette
      );
    } else {
      iconTip = drawProgressiveIcon(
        ctx,
        scene.icon,
        cx,
        yMap.bottomIcon,
        mainIconSize * compress,
        phases.iconProgress,
        palette
      );
    }
    if (phases.activeStage === 'icon' && iconTip) {
      activePenTip = iconTip;
    }
  }

  if (yMap.callout !== undefined && scene.callout) {
    const cTip = drawContactCallout(
      ctx,
      scene.callout,
      cx,
      yMap.callout,
      calloutBoxW,
      calloutBoxH * compress,
      phases.calloutProgress,
      palette
    );
    if (phases.activeStage === 'callout' && cTip) {
      activePenTip = cTip;
    }
  }

  if (yMap.miniAccent !== undefined) {
    const sz = miniIconSize * compress;
    if (hasCustomSketch && scene.customStrokes) {
      drawProgressiveStrokes(ctx, scene.customStrokes, cx, yMap.miniAccent, sz * 1.1, phases.iconProgress, palette);
    } else if (hasCustomImage && (assets.sceneImg || assets.beforeImg)) {
      drawProgressiveImage(
        ctx,
        assets.sceneImg || assets.beforeImg!,
        cx,
        yMap.miniAccent,
        sz * 1.4,
        sz * 1.1,
        phases.iconProgress,
        palette.isDark,
        effectiveRevealMode,
        assets.beforeImg
      );
    } else if (scene.icon !== 'none') {
      drawProgressiveIcon(ctx, scene.icon, cx, yMap.miniAccent, sz, phases.iconProgress, palette);
    }
  }

  ctx.restore();

  if (options.showPen && brand.showPenHand !== false && enterProgress >= 0.4) {
    const restX = scene.holdAtEnd ? w + 140 : w * 0.78;
    const restY = scene.holdAtEnd ? h * 0.76 : h * 0.56;
    let penTarget: PenTarget;

    if (activePenTip) {
      const freq = scene.handAction === 'sketch-then-color' ? 32 : 24;
      const tiltWobble = Math.sin(phases.rawProgress * Math.PI * freq) * 3.5;
      penTarget = {
        x: activePenTip.tipX,
        y: activePenTip.tipY,
        angleDeg: (scene.handAction === 'sketch-then-color' ? 22 : 18) + tiltWobble,
        visible: true,
      };
    } else if (scene.handAction === 'point-and-highlight' && phases.rawProgress < 0.92) {
      const anchorX =
        yMap.callout !== undefined
          ? cx + calloutBoxW * 0.28
          : dir === 'rtl'
          ? cx - w * 0.14
          : cx + w * 0.14;
      const anchorY = (yMap.callout ?? yMap.divider ?? yMap.headline ?? h * 0.52) + 8 * s;
      const pulse = Math.sin((phases.rawProgress - 0.72) * Math.PI * 10) * 6 * s;
      penTarget = {
        x: anchorX + pulse * 0.5,
        y: anchorY + Math.abs(pulse) * 0.6,
        angleDeg: 14,
        visible: true,
      };
    } else {
      const holdRatio = clamp01((phases.rawProgress - 0.72) / 0.14);
      const ease = easeInOutCubic(holdRatio);
      const fallbackY = yMap.callout ?? yMap.divider ?? h * 0.55;
      const startX = hasCallout ? cx - calloutBoxW * 0.35 : dir === 'rtl' ? cx - w * 0.16 : cx + w * 0.16;
      penTarget = {
        x: lerp(startX, restX, ease),
        y: lerp(fallbackY, restY, ease),
        angleDeg: 18,
        visible: !(scene.holdAtEnd && ease >= 0.99),
      };
    }

    if (penTarget.visible) {
      const penScale = Math.max(0.55, Math.min(1.4, minDim / 850));
      drawPenHand(
        ctx,
        penTarget.x,
        penTarget.y,
        penTarget.angleDeg,
        brand,
        palette,
        penScale,
        assets.penImg
      );
    }
  }
}

export function renderWhiteboardFrame(
  ctx: CanvasRenderingContext2D,
  project: ProjectState,
  timeSec: number,
  assetsOrLogo?: HTMLImageElement | RendererAssets | null
): { activeSceneIndex: number; totalDurationSec: number } {
  const assets: RendererAssets =
    assetsOrLogo && 'logoImg' in assetsOrLogo
      ? assetsOrLogo
      : { logoImg: assetsOrLogo as HTMLImageElement | null | undefined };

  const { brand, scenes } = project;
  const { width: w, height: h } = getCanvasDimensions(
    brand.aspectRatio,
    brand.customWidth,
    brand.customHeight
  );
  const style: VideoStyle = brand.videoStyle || 'whiteboard';
  const palette = resolveStylePalette(brand, style);

  const { entries, totalDurationSec } = computeTimeline(scenes);
  const active = findActiveScene(entries, timeSec);
  const activeDur = active ? active.entry.endSec - active.entry.startSec : 1;
  const activePhases = active
    ? computeScenePhases(active.localTimeSec, activeDur, active.entry.scene, brand.penSpeed)
    : null;

  drawStyleBackground(ctx, w, h, brand, style, activePhases?.rawProgress ?? 0);
  const { topY, bottomLineY } = drawTopBottomFrame(ctx, w, h, brand, palette);

  if (scenes.length === 0 || !active || !activePhases) {
    const midY = (topY + bottomLineY) / 2;
    const minDim = Math.min(w, h);
    if (assets.logoImg && assets.logoImg.naturalWidth > 0 && assets.logoImg.naturalHeight > 0) {
      const maxBox = Math.round(Math.min(w * 0.36, (bottomLineY - topY) * 0.32));
      const ratio = assets.logoImg.naturalWidth / assets.logoImg.naturalHeight;
      const drawW = ratio >= 1 ? maxBox : maxBox * ratio;
      const drawH = ratio >= 1 ? maxBox / ratio : maxBox;
      ctx.drawImage(
        assets.logoImg,
        w / 2 - drawW / 2,
        midY - drawH - 22,
        drawW,
        drawH
      );
    }
    ctx.fillStyle = palette.primaryInk;
    ctx.font = `800 ${Math.round(Math.max(20, Math.min(40, minDim * 0.04)))}px "Cairo", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AFH AI — ذكاء اصطناعي', w / 2, midY + 18);

    ctx.fillStyle = palette.isDark ? '#CBD5E1' : '#64748B';
    ctx.font = `600 ${Math.round(Math.max(14, Math.min(24, minDim * 0.025)))}px "Cairo", sans-serif`;
    ctx.fillText('ابدأ المحادثة مع AFH AI أو أضف مشهداً يدوياً أو اختر قالباً جاهزاً', w / 2, midY + 62);
    return { activeSceneIndex: -1, totalDurationSec: 0 };
  }

  const { entry, localTimeSec } = active;

  // Branded AFH AI Intro & Outro full-frame rendering
  if (entry.scene.introOutroKind === 'intro' || entry.scene.visualMode === 'intro') {
    renderBrandedIntroFrame(
      ctx,
      w,
      h,
      activePhases.rawProgress,
      entry.scene.headline || project.title,
      entry.scene.subline || 'AFH AI',
      assets.logoImg
    );
    return { activeSceneIndex: entry.sceneIndex, totalDurationSec };
  }

  if (entry.scene.introOutroKind === 'outro' || entry.scene.visualMode === 'outro') {
    renderBrandedOutroFrame(ctx, w, h, activePhases.rawProgress, brand, assets.logoImg);
    return { activeSceneIndex: entry.sceneIndex, totalDurationSec };
  }

  const sceneTransition = entry.scene.transition ?? brand.defaultTransition ?? 'fade';

  // Cross-transition: animate outgoing scene cleanly underneath while incoming scene enters
  if (entry.sceneIndex > 0 && activePhases.enterProgress < 1 && sceneTransition !== 'none') {
    const prevEntry = entries[entry.sceneIndex - 1];
    const prevDur = prevEntry.endSec - prevEntry.startSec;
    if (!prevEntry.scene.introOutroKind) {
      const outgoingTransition: TransitionType =
        sceneTransition === 'wipe'
          ? 'none'
          : sceneTransition === 'zoom-in'
            ? 'zoom-out'
            : sceneTransition === 'zoom-out'
              ? 'zoom-in'
              : sceneTransition;
      renderSceneLayer(
        ctx,
        w,
        h,
        topY,
        bottomLineY,
        brand,
        style,
        palette,
        prevEntry.scene,
        prevDur * 0.88,
        prevDur,
        assets,
        {
          showPen: false,
          transitionOverride: {
            transition: outgoingTransition,
            enterProgress: 1,
            exitFade: sceneTransition === 'wipe' ? 0 : activePhases.enterProgress,
          },
        }
      );
    }
  }

  renderSceneLayer(
    ctx,
    w,
    h,
    topY,
    bottomLineY,
    brand,
    style,
    palette,
    entry.scene,
    localTimeSec,
    activeDur,
    assets,
    { showPen: true }
  );

  // Subtle non-intrusive corner watermark at 25-35% opacity with automatic dark-bg removal
  if (entry.scene.layout !== 'logo-top-text-bottom') {
    drawCornerWatermarkClean(
      ctx,
      w,
      h,
      topY,
      bottomLineY,
      assets.logoImg,
      brand.watermarkOpacity ?? 0.3,
      brand.removeDarkLogoBg !== false
    );
  }

  return {
    activeSceneIndex: entry.sceneIndex,
    totalDurationSec,
  };
}
