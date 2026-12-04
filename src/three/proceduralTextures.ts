import * as THREE from 'three';
import type {PolynomialCoeffs} from '../shared/protocol.ts';
import {formatPolynomial} from '../math/polynomials.ts';

const badgeCache = new Map<string, THREE.CanvasTexture>();
let sharedRoughnessMap: THREE.CanvasTexture | null = null;
let sharedShadowTexture: THREE.CanvasTexture | null = null;

export function getSharedRoughnessTexture(): THREE.CanvasTexture {
  if (sharedRoughnessMap) return sharedRoughnessMap;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle machined micro-grain
  for (let y = 0; y < 256; y += 2) {
    const shade = 118 + Math.floor(Math.sin(y * 0.45) * 10 + Math.random() * 14);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  sharedRoughnessMap = tex;
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTexture) return sharedShadowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.20)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedShadowTexture = tex;
  return tex;
}

export function getFaceBadgeTexture(
  label: string,
  accentHex: number,
  sign: 1 | -1,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const key = `lego_${label}_${accentHex}_${sign}`;
  const cached = badgeCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);
  const color = new THREE.Color(accentHex);
  const bg = sign > 0 ? 'rgba(15, 23, 42, 0.90)' : 'rgba(159, 18, 57, 0.72)';

  ctx.fillStyle = bg;
  ctx.fillRect(10, 10, 236, 236);

  ctx.lineWidth = 10;
  ctx.strokeStyle = sign > 0 ? `#${color.getHexString()}` : '#fda4af';
  ctx.strokeRect(15, 15, 226, 226);

  ctx.fillStyle = '#ffffff';
  const fontSize = label.length <= 3 ? 96 : label.length <= 5 ? 72 : 52;
  ctx.font = `700 ${fontSize}px "Google Sans", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 114);

  // Polarity micro-tag
  ctx.fillStyle = sign > 0 ? '#6ee7b7' : '#ffe4e6';
  ctx.font = '700 28px "Google Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(sign > 0 ? 'POS' : 'NEG', 128, 200);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  badgeCache.set(key, tex);
  return tex;
}

export function createPedestalGridTexture(
  accentHex: number,
  title: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const accent = `#${new THREE.Color(accentHex).getHexString()}`;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 512);

  // Radial subtle glow
  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 250);
  grad.addColorStop(0, `${accent}33`);
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle coordinate grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1.5;
  for (let i = 32; i < 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 16);
    ctx.lineTo(i, 496);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16, i);
    ctx.lineTo(496, i);
    ctx.stroke();
  }

  // Outer linear perimeter frame
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, 484, 484);

  if (title) {
    ctx.fillStyle = 'rgba(241, 245, 249, 0.90)';
    ctx.font = '700 28px "Google Sans", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 256, 470);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function drawPolynomial2DGraph(
  canvas: HTMLCanvasElement,
  coeffs: PolynomialCoeffs,
  texture: THREE.CanvasTexture,
  tilesTitle = '2D Algebra Tiles'
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 0, w, h);

  // Split view: Left 62% = Cartesian Graph P(x), Right 38% = 2D Algebra Tiles
  const graphW = Math.floor(w * 0.62);
  const cx = graphW / 2;
  const cy = h / 2 + 12;
  const scaleX = graphW / 8; // x in [-4, 4]
  const scaleY = (h - 70) / 12; // y in [-6, 6]

  // Grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let gx = -4; gx <= 4; gx++) {
    const px = cx + gx * scaleX;
    ctx.beginPath();
    ctx.moveTo(px, 24);
    ctx.lineTo(px, h - 24);
    ctx.stroke();
  }
  for (let gy = -6; gy <= 6; gy++) {
    const py = cy - gy * scaleY;
    ctx.beginPath();
    ctx.moveTo(20, py);
    ctx.lineTo(graphW - 14, py);
    ctx.stroke();
  }

  // Axes
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(20, cy);
  ctx.lineTo(graphW - 14, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, 24);
  ctx.lineTo(cx, h - 24);
  ctx.stroke();

  // Plot polynomial curve
  const evalP = (x: number) =>
    coeffs.x3 * x * x * x + coeffs.x2 * x * x + coeffs.x1 * x + coeffs.c0;

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  let started = false;
  for (let px = 22; px <= graphW - 16; px += 2) {
    const x = (px - cx) / scaleX;
    const y = evalP(x);
    const py = cy - y * scaleY;
    if (py >= 10 && py <= h - 10) {
      if (!started) {
        ctx.moveTo(px, py);
        started = true;
      } else {
        ctx.lineTo(px, py);
      }
    } else {
      started = false;
    }
  }
  ctx.stroke();

  // Highlight y-intercept (0, c0)
  const iy = cy - coeffs.c0 * scaleY;
  if (iy >= 24 && iy <= h - 24) {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx, iy, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Equation header in graph
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px "Google Sans", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`P(x) = ${formatPolynomial(coeffs)}`, 24, 34);

  // Divider line
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(graphW, 20);
  ctx.lineTo(graphW, h - 20);
  ctx.stroke();

  // Right side: 2D Algebra Tiles preview
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '700 18px "Google Sans", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(tilesTitle, graphW + (w - graphW) / 2, 34);

  let tileX = graphW + 24;
  let tileY = 58;
  const maxRight = w - 18;

  const drawTileGroup = (
    count: number,
    tw: number,
    th: number,
    color: string,
    negColor: string,
    label: string
  ) => {
    const absCount = Math.min(Math.abs(count), 4);
    const isNeg = count < 0;
    const fill = isNeg ? negColor : color;
    for (let i = 0; i < absCount; i++) {
      if (tileX + tw > maxRight) {
        tileX = graphW + 24;
        tileY += 68;
      }
      if (tileY + th > h - 18) return;

      ctx.save();
      ctx.globalAlpha = isNeg ? 0.62 : 1;
      ctx.fillStyle = fill;
      ctx.fillRect(tileX, tileY, tw, th);
      ctx.strokeStyle = isNeg ? '#fecdd3' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tileX, tileY, tw, th);
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 16px "Google Sans", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isNeg ? `-${label}` : label, tileX + tw / 2, tileY + th / 2);
      tileX += tw + 10;
    }
  };

  drawTileGroup(coeffs.x3, 62, 62, '#6366f1', '#e11d48', 'x³');
  drawTileGroup(coeffs.x2, 54, 54, '#2563eb', '#f43f5e', 'x²');
  drawTileGroup(coeffs.x1, 26, 54, '#10b981', '#fb7185', 'x');
  drawTileGroup(coeffs.c0, 28, 28, '#f59e0b', '#f472b6', '1');

  texture.needsUpdate = true;
}
