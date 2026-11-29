/**
 * Generator script for After Commerce Mascot GIFs:
 * 1. mascot-processing.gif (Payment Receiving / Verification / Loading)
 * 2. mascot-success.gif (Payment Completed / Enrollment Confirmed / Success)
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const FFMPEG = '/opt/homebrew/bin/ffmpeg';
const ROOT_DIR = path.resolve(__dirname, '..');
const MASCOT_PATH = path.join(ROOT_DIR, 'src/assets/images/mascot-atlas.png');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const IMAGES_DIR = path.join(ROOT_DIR, 'src/assets/images');

// 1. Extract raw RGBA of the mascot PNG
const tempRaw = '/tmp/mascot_raw_temp.rgba';
execSync(`"${FFMPEG}" -y -i "${MASCOT_PATH}" -f rawvideo -pix_fmt rgba "${tempRaw}"`, { stdio: 'ignore' });
const mascotRaw = fs.readFileSync(tempRaw);
const mascotW = 180;
const mascotH = 120;

// Dimensions & Framerate
const W = 260;
const H = 260;
const FPS = 25;
const DURATION = 1.6;
const TOTAL_FRAMES = Math.round(FPS * DURATION); // 40 frames

class SoftwareCanvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = Buffer.alloc(width * height * 4);
  }

  clear() {
    this.data.fill(0);
  }

  setPixel(x, y, r, g, b, a) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height || a <= 0) return;
    const idx = (Math.floor(y) * this.width + Math.floor(x)) * 4;
    const sa = a / 255;
    const da = this.data[idx + 3] / 255;
    const outA = sa + da * (1 - sa);

    if (outA > 0) {
      this.data[idx] = Math.round((r * sa + this.data[idx] * da * (1 - sa)) / outA);
      this.data[idx + 1] = Math.round((g * sa + this.data[idx + 1] * da * (1 - sa)) / outA);
      this.data[idx + 2] = Math.round((b * sa + this.data[idx + 2] * da * (1 - sa)) / outA);
      this.data[idx + 3] = Math.round(outA * 255);
    }
  }

  drawFilledCircle(cx, cy, r, [red, green, blue, alpha]) {
    const minX = Math.max(0, Math.floor(cx - r - 1));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + r + 1));
    const minY = Math.max(0, Math.floor(cy - r - 1));
    const maxY = Math.min(this.height - 1, Math.ceil(cy + r + 1));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dist = Math.hypot(x - cx, y - cy);
        if (dist <= r - 0.5) {
          this.setPixel(x, y, red, green, blue, alpha);
        } else if (dist <= r + 0.5) {
          const edgeAlpha = Math.round(alpha * (r + 0.5 - dist));
          this.setPixel(x, y, red, green, blue, edgeAlpha);
        }
      }
    }
  }

  drawCircleStroke(cx, cy, r, strokeWidth, [red, green, blue, alpha]) {
    const minX = Math.max(0, Math.floor(cx - r - strokeWidth - 1));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + r + strokeWidth + 1));
    const minY = Math.max(0, Math.floor(cy - r - strokeWidth - 1));
    const maxY = Math.min(this.height - 1, Math.ceil(cy + r + strokeWidth + 1));
    const half = strokeWidth / 2;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dist = Math.hypot(x - cx, y - cy);
        const diff = Math.abs(dist - r);
        if (diff <= half - 0.5) {
          this.setPixel(x, y, red, green, blue, alpha);
        } else if (diff <= half + 0.5) {
          const edgeAlpha = Math.round(alpha * (half + 0.5 - diff));
          this.setPixel(x, y, red, green, blue, edgeAlpha);
        }
      }
    }
  }

  drawDashedCircle(cx, cy, r, strokeWidth, rotationRad, dashCount, [red, green, blue, alpha]) {
    const step = (Math.PI * 2) / dashCount;
    for (let i = 0; i < dashCount; i++) {
      const startAngle = rotationRad + i * step;
      const arcLength = step * 0.55; // dash is 55% of the segment
      const samples = 35;
      for (let s = 0; s <= samples; s++) {
        const angle = startAngle + (arcLength * s) / samples;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        this.drawFilledCircle(px, py, strokeWidth / 2, [red, green, blue, alpha]);
      }
    }
  }

  drawCheckmark(cx, cy, size, [red, green, blue, alpha]) {
    // 3 points for checkmark
    const p1 = { x: cx - size * 0.45, y: cy + size * 0.05 };
    const p2 = { x: cx - size * 0.1, y: cy + size * 0.4 };
    const p3 = { x: cx + size * 0.5, y: cy - size * 0.4 };

    const drawLine = (ptA, ptB, w) => {
      const dist = Math.hypot(ptB.x - ptA.x, ptB.y - ptA.y);
      const steps = Math.ceil(dist * 2);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = ptA.x + (ptB.x - ptA.x) * t;
        const y = ptA.y + (ptB.y - ptA.y) * t;
        this.drawFilledCircle(x, y, w / 2, [red, green, blue, alpha]);
      }
    };

    drawLine(p1, p2, 6);
    drawLine(p2, p3, 6);
  }

  drawStar(cx, cy, r, [red, green, blue, alpha]) {
    const points = 4;
    for (let i = 0; i < points * 2; i++) {
      const angle = (i * Math.PI) / points;
      const radius = i % 2 === 0 ? r : r * 0.3;
      const px = cx + Math.cos(angle) * radius;
      const py = cy + Math.sin(angle) * radius;
      this.drawFilledCircle(px, py, 2, [red, green, blue, alpha]);
    }
    this.drawFilledCircle(cx, cy, r * 0.35, [red, green, blue, alpha]);
  }

  blitImage(srcBuf, sW, sH, dstX, dstY, scale, angleRad = 0, opacity = 1) {
    const halfSW = sW / 2;
    const halfSH = sH / 2;
    const cosA = Math.cos(-angleRad);
    const sinA = Math.sin(-angleRad);
    const invScale = 1 / scale;

    const scaledW = sW * scale;
    const scaledH = sH * scale;
    const rad = Math.hypot(scaledW, scaledH) / 2;

    const minX = Math.max(0, Math.floor(dstX - rad));
    const maxX = Math.min(this.width - 1, Math.ceil(dstX + rad));
    const minY = Math.max(0, Math.floor(dstY - rad));
    const maxY = Math.min(this.height - 1, Math.ceil(dstY + rad));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - dstX;
        const dy = y - dstY;

        // Rotate and scale back into source image coordinates
        const rx = (dx * cosA - dy * sinA) * invScale + halfSW;
        const ry = (dx * sinA + dy * cosA) * invScale + halfSH;

        const srcX = Math.floor(rx);
        const srcY = Math.floor(ry);

        if (srcX >= 0 && srcX < sW - 1 && srcY >= 0 && srcY < sH - 1) {
          // Bilinear sampling
          const fx = rx - srcX;
          const fy = ry - srcY;

          const i00 = (srcY * sW + srcX) * 4;
          const i10 = (srcY * sW + (srcX + 1)) * 4;
          const i01 = ((srcY + 1) * sW + srcX) * 4;
          const i11 = ((srcY + 1) * sW + (srcX + 1)) * 4;

          const interp = (ch) => {
            const top = srcBuf[i00 + ch] * (1 - fx) + srcBuf[i10 + ch] * fx;
            const btm = srcBuf[i01 + ch] * (1 - fx) + srcBuf[i11 + ch] * fx;
            return top * (1 - fy) + btm * fy;
          };

          const a = interp(3) * opacity;
          if (a > 1) {
            this.setPixel(x, y, interp(0), interp(1), interp(2), a);
          }
        }
      }
    }
  }

  toPamBuffer() {
    const header = `P7\nWIDTH ${this.width}\nHEIGHT ${this.height}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`;
    return Buffer.concat([Buffer.from(header), this.data]);
  }
}

// ══════════════════════════════════════════════════════════════════
// 1. GENERATE mascot-processing.gif (Payment Receiving / Verifying)
// ══════════════════════════════════════════════════════════════════
console.log('Rendering mascot-processing frames...');
const processingFramesDir = '/tmp/proc_frames';
fs.mkdirSync(processingFramesDir, { recursive: true });

const canvas = new SoftwareCanvas(W, H);

for (let f = 0; f < TOTAL_FRAMES; f++) {
  const t = f / TOTAL_FRAMES; // 0 to 1
  canvas.clear();

  // Subtle circular soft-light backdrop
  canvas.drawFilledCircle(W / 2, H / 2, 114, [248, 250, 252, 235]);
  canvas.drawCircleStroke(W / 2, H / 2, 114, 2, [226, 232, 240, 200]);

  // Expanding Pulse Wave 1
  const wave1T = (t + 0.0) % 1.0;
  const wave1R = 60 + wave1T * 55;
  const wave1A = Math.round(180 * (1 - wave1T));
  canvas.drawCircleStroke(W / 2, H / 2, wave1R, 3, [37, 99, 235, wave1A]);

  // Expanding Pulse Wave 2 (offset)
  const wave2T = (t + 0.5) % 1.0;
  const wave2R = 60 + wave2T * 55;
  const wave2A = Math.round(180 * (1 - wave2T));
  canvas.drawCircleStroke(W / 2, H / 2, wave2R, 2.5, [14, 165, 233, wave2A]);

  // Rotating Cyan Dashed Orbital Ring
  const rotationAngle = t * Math.PI * 2;
  canvas.drawDashedCircle(W / 2, H / 2, 98, 3.5, rotationAngle, 14, [2, 132, 199, 210]);
  canvas.drawDashedCircle(W / 2, H / 2, 108, 1.5, -rotationAngle * 0.7, 24, [148, 163, 184, 160]);

  // 3D Elliptical Orbit for Golden Rupee Currency Token
  // When sin(orbitAngle) < 0, token is in back (render before mascot)
  const orbitAngle = t * Math.PI * 2;
  const orbitX = W / 2 + Math.cos(orbitAngle) * 78;
  const orbitY = H / 2 + 10 + Math.sin(orbitAngle) * 28;
  const isTokenBehind = Math.sin(orbitAngle) < 0;

  const renderCurrencyToken = () => {
    // Golden coin with shadow and rupee symbol center
    canvas.drawFilledCircle(orbitX, orbitY + 2, 13, [0, 0, 0, 45]); // shadow
    canvas.drawFilledCircle(orbitX, orbitY, 12, [245, 158, 11, 255]); // gold outer
    canvas.drawCircleStroke(orbitX, orbitY, 12, 2, [251, 191, 36, 255]); // rim
    canvas.drawFilledCircle(orbitX, orbitY, 9, [252, 211, 77, 255]); // gold inner
    // Rupee tick bar
    canvas.drawFilledCircle(orbitX - 2, orbitY - 3, 2, [180, 83, 9, 255]);
    canvas.drawFilledCircle(orbitX + 2, orbitY - 3, 2, [180, 83, 9, 255]);
    canvas.drawFilledCircle(orbitX, orbitY + 2, 2.5, [180, 83, 9, 255]);
  };

  if (isTokenBehind) {
    renderCurrencyToken();
  }

  // Floating mascot with harmonic bob and slight tilt
  const mascotBobY = H / 2 - 6 + Math.sin(t * Math.PI * 2) * 6;
  const mascotTilt = Math.sin(t * Math.PI * 2) * 0.04;
  canvas.blitImage(mascotRaw, mascotW, mascotH, W / 2, mascotBobY, 0.95, mascotTilt, 1);

  if (!isTokenBehind) {
    renderCurrencyToken();
  }

  // Twinkling corner sparkles
  const sp1Alpha = Math.round(180 + Math.sin(t * Math.PI * 2 * 2) * 75);
  canvas.drawStar(48, 52, 6, [245, 158, 11, sp1Alpha]);
  canvas.drawStar(212, 62, 5, [14, 165, 233, sp1Alpha]);
  canvas.drawStar(218, 198, 5.5, [16, 185, 129, sp1Alpha]);

  fs.writeFileSync(path.join(processingFramesDir, `frame_${String(f).padStart(3, '0')}.pam`), canvas.toPamBuffer());
}

// Compile with FFmpeg into high quality optimized GIF
const outProc1 = path.join(PUBLIC_DIR, 'mascot-processing.gif');
const outProc2 = path.join(IMAGES_DIR, 'mascot-processing.gif');

execSync(`"${FFMPEG}" -y -framerate ${FPS} -i "${processingFramesDir}/frame_%03d.pam" -filter_complex "[0:v]split[s0][s1];[s0]palettegen=reserve_transparent=1[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3" "${outProc1}"`, { stdio: 'inherit' });
fs.copyFileSync(outProc1, outProc2);
console.log(`✓ Generated ${outProc1}`);

// ══════════════════════════════════════════════════════════════════
// 2. GENERATE mascot-success.gif (Payment Completed / Success)
// ══════════════════════════════════════════════════════════════════
console.log('Rendering mascot-success frames...');
const successFramesDir = '/tmp/succ_frames';
fs.mkdirSync(successFramesDir, { recursive: true });

for (let f = 0; f < TOTAL_FRAMES; f++) {
  const t = f / TOTAL_FRAMES; // 0 to 1
  canvas.clear();

  // Subtle circular emerald soft-light backdrop
  canvas.drawFilledCircle(W / 2, H / 2, 114, [240, 253, 244, 240]);
  canvas.drawCircleStroke(W / 2, H / 2, 114, 2, [187, 247, 208, 220]);

  // Expanding Emerald Victory Pulse Rings
  const ring1T = (t + 0.0) % 1.0;
  const ring1R = 65 + ring1T * 50;
  const ring1A = Math.round(180 * (1 - ring1T));
  canvas.drawCircleStroke(W / 2, H / 2, ring1R, 3, [16, 185, 129, ring1A]);

  const ring2T = (t + 0.5) % 1.0;
  const ring2R = 65 + ring2T * 50;
  const ring2A = Math.round(180 * (1 - ring2T));
  canvas.drawCircleStroke(W / 2, H / 2, ring2R, 2.5, [5, 150, 105, ring2A]);

  // Celebration Confetti Particles bursting outwards
  const confettiCount = 12;
  const colors = [
    [16, 185, 129, 240], // emerald
    [245, 158, 11, 240], // amber
    [37, 99, 235, 230],  // blue
    [249, 115, 22, 230], // orange
  ];

  for (let c = 0; c < confettiCount; c++) {
    const angle = (c * Math.PI * 2) / confettiCount + t * 0.5;
    const progressDist = 88 + ((c * 7 + t * 45) % 35);
    const cx = W / 2 + Math.cos(angle) * progressDist;
    const cy = H / 2 + Math.sin(angle) * progressDist;
    const color = colors[c % colors.length];
    if (c % 2 === 0) {
      canvas.drawStar(cx, cy, 5.5, color);
    } else {
      canvas.drawFilledCircle(cx, cy, 3, color);
    }
  }

  // Mascot Happy Jump/Bounce
  const bounceY = H / 2 - 14 - Math.abs(Math.sin(t * Math.PI * 2)) * 12;
  const bounceTilt = Math.sin(t * Math.PI * 2) * 0.05;
  canvas.blitImage(mascotRaw, mascotW, mascotH, W / 2, bounceY, 0.95, bounceTilt, 1);

  // Floating Emerald Victory Shield Checkmark Badge (Bottom Right of Mascot)
  const badgeX = W / 2 + 48;
  const badgeY = H / 2 + 44;
  const badgePulse = 1 + Math.sin(t * Math.PI * 2) * 0.06;
  const badgeR = 24 * badgePulse;

  // Badge Drop Shadow & Rings
  canvas.drawFilledCircle(badgeX, badgeY + 4, badgeR + 2, [0, 0, 0, 35]);
  canvas.drawFilledCircle(badgeX, badgeY, badgeR, [16, 185, 129, 255]); // emerald body
  canvas.drawCircleStroke(badgeX, badgeY, badgeR, 3, [255, 255, 255, 255]); // white rim
  canvas.drawCircleStroke(badgeX, badgeY, badgeR + 3, 1.5, [110, 231, 183, 200]); // outer aura
  canvas.drawCheckmark(badgeX - 1, badgeY - 1, 24 * badgePulse, [255, 255, 255, 255]);

  fs.writeFileSync(path.join(successFramesDir, `frame_${String(f).padStart(3, '0')}.pam`), canvas.toPamBuffer());
}

const outSucc1 = path.join(PUBLIC_DIR, 'mascot-success.gif');
const outSucc2 = path.join(IMAGES_DIR, 'mascot-success.gif');

execSync(`"${FFMPEG}" -y -framerate ${FPS} -i "${successFramesDir}/frame_%03d.pam" -filter_complex "[0:v]split[s0][s1];[s0]palettegen=reserve_transparent=1[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3" "${outSucc1}"`, { stdio: 'inherit' });
fs.copyFileSync(outSucc1, outSucc2);
console.log(`✓ Generated ${outSucc1}`);

console.log('ALL MASCOT GIFS GENERATED AND OPTIMIZED SUCCESSFULLY!');
