import { ISLAND_ORDER, ISLANDS, type IslandId, type TileKind } from "./game-config";

const INK = "#3A2D22";

export interface NeighborIslandHitbox {
  islandId: IslandId;
  x: number;
  y: number;
  radius: number;
  unlocked: boolean;
  canUnlock?: boolean;
}

export interface FishingBoatHitbox {
  x: number;
  y: number;
  radius: number;
}

/**
 * Draws a grand architectural arched cross-sea stone & timber bridge connecting two full-scale islands!
 */
export function drawGrandCrossSeaBridge(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  z: number,
  isOpen: boolean,
  t: number
) {
  const midX = (x1 + x2) * 0.5;
  const midY = (y1 + y2) * 0.5 - 26 * z;

  ctx.save();
  // Water shadow cast beneath the arched sea bridge
  ctx.strokeStyle = "rgba(8, 30, 54, 0.32)";
  ctx.lineWidth = (isOpen ? 16 : 9) * z;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1 + 10 * z);
  ctx.quadraticCurveTo(midX, midY + 26 * z, x2, y2 + 10 * z);
  ctx.stroke();

  // Support stone bridge piers rising out of the sea
  const pierCount = 5;
  for (let i = 1; i < pierCount; i++) {
    const u = i / pierCount;
    const inv = 1 - u;
    const px = inv * inv * x1 + 2 * inv * u * midX + u * u * x2;
    const py = inv * inv * y1 + 2 * inv * u * midY + u * u * y2;
    // Water ripple around pier base
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = 1.3 * z;
    ctx.beginPath();
    ctx.ellipse(px, py + 14 * z, 9 * z, 3.6 * z, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = isOpen ? "#B9A589" : "rgba(185, 175, 165, 0.55)";
    ctx.fillRect(px - 3.6 * z, py + 2 * z, 7.2 * z, 12 * z);
  }

  if (isOpen) {
    // Warm sunlit limestone & timber road deck
    ctx.strokeStyle = "#8C6842";
    ctx.lineWidth = 15.5 * z;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 2 * z);
    ctx.quadraticCurveTo(midX, midY + 2 * z, x2, y2 + 2 * z);
    ctx.stroke();

    ctx.strokeStyle = "#F0DFC1";
    ctx.lineWidth = 12 * z;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();

    // Subtle cobblestone centerline
    ctx.strokeStyle = "rgba(165, 130, 88, 0.45)";
    ctx.lineWidth = 1.5 * z;
    ctx.setLineDash([5 * z, 5 * z]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Glowing harbor bridge lamps along the upper parapet
    for (let i = 1; i <= 4; i++) {
      const u = i / 5;
      const inv = 1 - u;
      const lx = inv * inv * x1 + 2 * inv * u * midX + u * u * x2;
      const ly = inv * inv * y1 + 2 * inv * u * midY + u * u * y2 - 8 * z;
      const pulse = 0.78 + 0.22 * Math.sin(t * 3.4 + i);
      ctx.fillStyle = `rgba(253, 224, 71, ${0.42 * pulse})`;
      ctx.beginPath();
      ctx.arc(lx, ly, 5.2 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFBEB";
      ctx.beginPath();
      ctx.arc(lx, ly, 2 * z, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Under-construction maritime route to an unopened island
    ctx.strokeStyle = "rgba(255, 251, 242, 0.72)";
    ctx.lineWidth = 5 * z;
    ctx.setLineDash([10 * z, 8 * z]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/**
 * Draws the atmospheric mist veil & clean floating unlock plaque over a full-scale unopened island!
 */
export function drawLockedIslandOverlay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  gridW: number,
  gridH: number,
  z: number,
  info: {
    name: string;
    subtitle: string;
    canUnlock: boolean;
    unlockCash: number;
    prereqText: string;
  },
  t: number
) {
  ctx.save();
  // Soft sea-mist exploration veil hugging the unopened plateau
  const veil = ctx.createRadialGradient(cx, cy, gridW * 0.08, cx, cy, gridW * 0.65);
  veil.addColorStop(0, "rgba(18, 34, 52, 0.36)");
  veil.addColorStop(0.7, "rgba(18, 34, 52, 0.16)");
  veil.addColorStop(1, "rgba(18, 34, 52, 0)");
  ctx.fillStyle = veil;
  ctx.beginPath();
  ctx.ellipse(cx, cy, gridW * 0.62, gridH * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = Math.sin(t * 1.8) * 2.5 * z;
  const py = cy - 10 * z + bob;
  const cardW = Math.max(226, 268 * z);
  const cardH = Math.max(84, 96 * z);

  // Refined borderless frosted-parchment nautical plaque (subtle shadow, zero harsh border)
  ctx.shadowColor = "rgba(8, 24, 42, 0.24)";
  ctx.shadowBlur = 18 * z;
  ctx.shadowOffsetY = 6 * z;
  ctx.fillStyle = info.canUnlock
    ? "rgba(255, 252, 244, 0.94)"
    : "rgba(255, 252, 246, 0.86)";
  ctx.beginPath();
  ctx.roundRect(cx - cardW / 2, py - cardH / 2, cardW, cardH, 14 * z);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Refined serif island title
  ctx.font = `700 ${Math.max(14, Math.round(16.5 * z))}px "Songti SC", "Noto Serif SC", "STSong", Georgia, serif`;
  ctx.fillStyle = info.canUnlock ? "#92400E" : "#1E293B";
  ctx.fillText(info.name, cx, py - 21 * z);

  // Hairline divider
  ctx.strokeStyle = info.canUnlock ? "rgba(180, 83, 9, 0.22)" : "rgba(71, 85, 105, 0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - cardW * 0.28, py - 7 * z);
  ctx.lineTo(cx + cardW * 0.28, py - 7 * z);
  ctx.stroke();

  // Status / requirement line (calm, grounded typography)
  ctx.font = `600 ${Math.max(10.5, Math.round(11.5 * z))}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = info.canUnlock ? "#15803D" : "#475569";
  ctx.fillText(
    info.canUnlock
      ? `可启航开辟 · 经费 ¥${info.unlockCash.toLocaleString()}`
      : `待开辟 · ${info.prereqText}`,
    cx,
    py + 9 * z
  );

  ctx.font = `500 ${Math.max(9.5, Math.round(10.5 * z))}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = "#78716C";
  ctx.fillText(info.subtitle, cx, py + 27 * z);
  ctx.restore();
}

/**
 * Draws the animated coastal fishing trawler boat in the active island's bay!
 * Sails out with wake trails during active voyages, glows with golden indicator when haul is ready.
 */
export function drawFishingBoat(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  z: number,
  status: {
    boatLevel: number;
    state: "idle" | "sailing" | "ready";
    remainSec: number;
    groundName?: string;
  },
  t: number,
  trawlerImg?: HTMLImageElement
): FishingBoatHitbox {
  const sailingShiftX = status.state === "sailing" ? -42 * z + Math.sin(t * 0.9) * 18 * z : 0;
  const sailingShiftY = status.state === "sailing" ? 26 * z + Math.cos(t * 0.7) * 8 * z : 0;
  const bob = Math.sin(t * 2.6) * 2.6 * z;
  const bx = baseX + sailingShiftX;
  const by = baseY + sailingShiftY + bob;
  const sc = 1 + (status.boatLevel - 1) * 0.06;

  ctx.save();
  // Animated ocean wake & shimmer ripples around hull
  if (status.state === "sailing") {
    for (let wi = 0; wi < 3; wi++) {
      const p = (t * 0.8 + wi * 0.33) % 1;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.65})`;
      ctx.lineWidth = (2.2 - p) * z;
      ctx.beginPath();
      ctx.ellipse(
        bx + (18 + p * 34) * z,
        by + (6 - p * 8) * z,
        (14 + p * 14) * z,
        (4.5 + p * 5.5) * z,
        -0.25,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle =
      status.state === "ready"
        ? `rgba(253, 224, 71, ${0.55 + 0.35 * Math.sin(t * 5)})`
        : "rgba(255, 255, 255, 0.52)";
    ctx.lineWidth = (status.state === "ready" ? 2.6 : 1.5) * z;
    ctx.beginPath();
    ctx.ellipse(bx, by + 10 * z, 38 * z * sc, 13 * z * sc, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Boat hull water reflection shadow
  ctx.fillStyle = "rgba(8, 30, 52, 0.28)";
  ctx.beginPath();
  ctx.ellipse(bx, by + 11 * z, 34 * z * sc, 11 * z * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  const hasImg = Boolean(
    trawlerImg && trawlerImg.complete && trawlerImg.naturalWidth > 0
  );
  let labelOffsetY = 38 * z * sc;

  if (hasImg && trawlerImg) {
    const bw = 92 * z * sc;
    const bh = bw * (trawlerImg.naturalHeight / trawlerImg.naturalWidth);
    const pitch = Math.sin(t * 2.1) * 0.04;
    ctx.save();
    ctx.translate(bx, by - bh * 0.24);
    ctx.rotate(pitch);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(trawlerImg, -bw * 0.5, -bh * 0.5, bw, bh);
    ctx.restore();
    labelOffsetY = bh * 0.78 + 8 * z;
  } else {
    // Fallback vector boat while PNG loads
    ctx.fillStyle = status.boatLevel >= 4 ? "#B45309" : "#1E3A5F";
    ctx.strokeStyle = "#FFFBEB";
    ctx.lineWidth = 1.4 * z;
    ctx.beginPath();
    ctx.moveTo(bx - 22 * z * sc, by);
    ctx.lineTo(bx + 20 * z * sc, by - 2 * z * sc);
    ctx.lineTo(bx + 14 * z * sc, by + 8.5 * z * sc);
    ctx.lineTo(bx - 16 * z * sc, by + 8.5 * z * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Refined borderless frosted maritime tag (no emoji clutter, no thick white stroke)
  const label =
    status.state === "ready"
      ? "满舱返港 · 点击收网"
      : status.state === "sailing"
      ? `远海捕捞 · ${status.remainSec}s`
      : `渔港 · ${status.boatLevel}级渔船`;
  ctx.font = `600 ${Math.max(10, Math.round(11 * z))}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  const tw = ctx.measureText(label).width + 16 * z;
  const th = 19 * z;
  const ty = by - labelOffsetY;

  ctx.shadowColor = "rgba(4, 18, 34, 0.35)";
  ctx.shadowBlur = 8 * z;
  ctx.fillStyle =
    status.state === "ready"
      ? "rgba(180, 83, 9, 0.9)"
      : "rgba(9, 32, 54, 0.76)";
  ctx.beginPath();
  ctx.roundRect(bx - tw * 0.5, ty - th * 0.5, tw, th, 9.5 * z);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = status.state === "ready" ? "#FEF3C7" : "#F0F9FF";
  ctx.fillText(label, bx, ty + 0.5);

  ctx.restore();
  return { x: bx, y: by - 12 * z, radius: Math.max(46, 56 * z) };
}

/**
 * Renders the photorealistic 3D aerial island landmass PNG anchored accurately beneath the 10x10
 * isometric town grid, enriched with subtle real-time ocean reef shimmer, breathing shoreline surf,
 * animated mountain waterfall mist, steaming natural onsen pools (sakura_onsen), and rotating
 * coastal lighthouse beam (golden_harbor)!
 */
export function drawRealisticIslandBase(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  ox: number,
  oy: number,
  gridW: number,
  gridH: number,
  z: number,
  islandId: IslandId,
  t: number
) {
  const cfg =
    islandId === "sakura_onsen"
      ? {
          widthMult: 1.6,
          centerYFrac: 0.568,
          reefColor: "rgba(125, 211, 252, 0.28)",
          wfXFrac: 0.54,
          wfTopFrac: 0.22,
          wfBotFrac: 0.34,
        }
      : islandId === "golden_harbor"
      ? {
          widthMult: 1.66,
          centerYFrac: 0.595,
          reefColor: "rgba(253, 224, 128, 0.22)",
          wfXFrac: 0.55,
          wfTopFrac: 0.23,
          wfBotFrac: 0.36,
        }
      : {
          widthMult: 1.56,
          centerYFrac: 0.605,
          reefColor: "rgba(56, 189, 248, 0.3)",
          wfXFrac: 0.538,
          wfTopFrac: 0.21,
          wfBotFrac: 0.33,
        };

  const drawW = gridW * cfg.widthMult;
  const aspect = img.naturalHeight / img.naturalWidth;
  const drawH = drawW * aspect;
  const gridCenterY = oy + gridH * 0.5;
  const drawX = ox - drawW * 0.5;
  const drawY = gridCenterY - drawH * cfg.centerYFrac;

  ctx.save();
  // 1. Soft underwater reef & lower-coastline contact shadow strictly under the waterline (never rising into the sky!)
  const reefCx = ox;
  const reefCy = drawY + drawH * 0.69;
  const reefGrad = ctx.createRadialGradient(
    reefCx,
    reefCy,
    drawW * 0.18,
    reefCx,
    reefCy,
    drawW * 0.52
  );
  reefGrad.addColorStop(0, "rgba(8, 28, 48, 0.36)");
  reefGrad.addColorStop(0.55, cfg.reefColor);
  reefGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = reefGrad;
  ctx.beginPath();
  ctx.ellipse(reefCx, reefCy, drawW * 0.51, drawH * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Photorealistic 3D Aerial Island Terrain Image!
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, drawX, drawY, drawW, drawH);

  // Subtle localized surf-foam sparkles lapping gently right along the lower sandy coves
  const covePts: [number, number][] = [
    [0.16, 0.65],
    [0.27, 0.78],
    [0.42, 0.89],
    [0.58, 0.89],
    [0.74, 0.78],
    [0.85, 0.64],
  ];
  for (let ci = 0; ci < covePts.length; ci++) {
    const [fx, fy] = covePts[ci];
    const wave = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.1 + ci * 1.15));
    const sx = drawX + drawW * fx;
    const sy = drawY + drawH * fy + Math.sin(t * 1.8 + ci) * 1.5 * z;
    ctx.strokeStyle = `rgba(255, 255, 255, ${wave * 0.42})`;
    ctx.lineWidth = 1.6 * z;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(sx, sy, (10 + wave * 5) * z, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  // 3. Subtle Live Atmospheric Motion Overlays synced to Real Terrain Features
  // 3a. Shimmering animated waterfall spray & rising mist over the real mountain waterfall!
  const wfX = drawX + drawW * cfg.wfXFrac;
  const wfTopY = drawY + drawH * cfg.wfTopFrac;
  const wfBotY = drawY + drawH * cfg.wfBotFrac;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
  ctx.lineWidth = 1.5 * z;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const p = (t * 1.4 + i * 0.33) % 1;
    const sy = wfTopY + p * (wfBotY - wfTopY - 8 * z);
    const sx = wfX + (i - 1) * 3.2 * z;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy + 9 * z);
    ctx.stroke();
  }
  for (let mi = 0; mi < 3; mi++) {
    const mp = (t * 0.65 + mi * 0.33) % 1;
    ctx.fillStyle = `rgba(240, 250, 255, ${(1 - mp) * 0.42})`;
    ctx.beginPath();
    ctx.arc(
      wfX + (mi - 1) * 6 * z + Math.sin(t * 1.6 + mi) * 3 * z,
      wfBotY - mp * 12 * z,
      (4.5 + mp * 6.5) * z,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // 3b. Sakura Onsen: delicate warm steam rising from the TWO real southern rocky hot-spring pools!
  if (islandId === "sakura_onsen") {
    const pools = [
      { x: drawX + drawW * 0.385, y: drawY + drawH * 0.805 },
      { x: drawX + drawW * 0.64, y: drawY + drawH * 0.795 },
    ];
    for (let pi = 0; pi < pools.length; pi++) {
      const pl = pools[pi];
      for (let si = 0; si < 3; si++) {
        const sp = (t * 0.38 + pi * 0.45 + si * 0.33) % 1;
        ctx.fillStyle = `rgba(255, 252, 255, ${(1 - sp) * 0.48})`;
        ctx.beginPath();
        ctx.arc(
          pl.x + Math.sin(t * 1.8 + si * 2.1 + pi) * 4.5 * z,
          pl.y - sp * 24 * z,
          (4 + sp * 6) * z,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
  }

  // 3c. Golden Harbor: live sweeping warm golden searchlight from the real eastern cliff lighthouse!
  if (islandId === "golden_harbor") {
    const lx = drawX + drawW * 0.713;
    const ly = drawY + drawH * 0.132;
    const sweepAng = Math.sin(t * 0.95) * 0.55;
    const beamLen = 130 * z;
    const bx = lx + Math.cos(sweepAng - 0.3) * beamLen;
    const by = ly + Math.sin(sweepAng - 0.3) * beamLen * 0.35;
    const bGrad = ctx.createLinearGradient(lx, ly, bx, by);
    bGrad.addColorStop(0, "rgba(254, 240, 138, 0.62)");
    bGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(bx, by - 16 * z);
    ctx.lineTo(bx, by + 16 * z);
    ctx.closePath();
    ctx.fill();

    // Glowing lantern halo atop the lighthouse
    const pulse = 0.75 + 0.25 * Math.sin(t * 4);
    ctx.fillStyle = `rgba(254, 249, 195, ${0.75 * pulse})`;
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5 * z, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws an organic curved island coastline (shallow turquoise reef, animated white surf foam,
 * golden/coral sandy beaches & rocky headlands) beneath the sculpted town plateau,
 * PLUS majestic layered mountains, cascading animated waterfall & flowing mountain stream behind the north ridge!
 */
export function drawOrganicIslandLandscape(
  ctx: CanvasRenderingContext2D,
  ox: number,
  islandTopY: number,
  islandW: number,
  islandH: number,
  earthDepth: number,
  z: number,
  islandId: IslandId,
  t: number
) {
  const hw = islandW / 2;
  const hh = islandH / 2;
  const cy = islandTopY + hh + earthDepth * 0.35;

  const pal =
    islandId === "sakura_onsen"
      ? {
          reef: "rgba(125, 211, 252, 0.32)",
          sand: "#F3DCD8",
          sandShadow: "#D4B1B5",
          mtnLight: "#8B7D9E",
          mtnDark: "#635578",
          mtnCap: "#FBCFE8",
          foliageA: "#F472B6",
          foliageB: "#F9A8D4",
          water: "#7DD3FC",
        }
      : islandId === "golden_harbor"
      ? {
          reef: "rgba(253, 224, 71, 0.24)",
          sand: "#F3D396",
          sandShadow: "#C99A58",
          mtnLight: "#C88C55",
          mtnDark: "#8F5A32",
          mtnCap: "#FDE68A",
          foliageA: "#5F8D4E",
          foliageB: "#89AD5E",
          water: "#93C5FD",
        }
      : {
          reef: "rgba(56, 189, 248, 0.32)",
          sand: "#F5E2B8",
          sandShadow: "#D1B684",
          mtnLight: "#5FA167",
          mtnDark: "#3B704A",
          mtnCap: "#A7D99A",
          foliageA: "#4E9456",
          foliageB: "#76BA6E",
          water: "#38BDF8",
        };

  // Helper to trace a smooth 72-point natural undulating coastline hugging the isometric island plateau
  const traceOrganicBlob = (scaleX: number, scaleY: number, yShift: number) => {
    const pts = 72;
    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const ang = (i / pts) * Math.PI * 2;
      // Blend diamond-friendly contour with natural organic bays, coves & headlands
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const superEllipse = Math.pow(Math.abs(ca), 1.45) + Math.pow(Math.abs(sa), 1.45);
      const baseR = Math.pow(superEllipse, -1 / 1.45);
      const cove =
        1 +
        0.055 * Math.sin(ang * 4 + 0.6) +
        0.035 * Math.cos(ang * 6 - 0.8) +
        0.02 * Math.sin(ang * 9 + 1.1);
      const rx = hw * scaleX * baseR * cove;
      const ry = hh * scaleY * baseR * cove;
      const px = ox + ca * rx;
      const py = cy + yShift + sa * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  ctx.save();
  // 1. Soft turquoise shallow lagoon reef blending seamlessly into the 3D movie ocean
  const reefGrad = ctx.createRadialGradient(ox, cy + 12 * z, hw * 0.72, ox, cy + 12 * z, hw * 1.38);
  reefGrad.addColorStop(0, pal.reef);
  reefGrad.addColorStop(0.75, pal.reef);
  reefGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  traceOrganicBlob(1.26, 1.24, 15 * z);
  ctx.fillStyle = reefGrad;
  ctx.fill();

  // 2. Animated rolling white ocean surf foam lapping gently along the organic curved coves!
  const foamPulse = Math.sin(t * 2.1) * 0.02;
  traceOrganicBlob(1.17 + foamPulse, 1.16 + foamPulse, 13 * z);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.68)";
  ctx.lineWidth = 2.8 * z;
  ctx.stroke();

  traceOrganicBlob(1.22 - foamPulse * 0.6, 1.21 - foamPulse * 0.6, 14 * z);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
  ctx.lineWidth = 1.4 * z;
  ctx.stroke();

  // 3. Organic golden sandy shoreline shelf + shaded coastal turf terrace hugging the cliffs!
  traceOrganicBlob(1.13, 1.12, 12 * z);
  ctx.fillStyle = pal.sandShadow;
  ctx.fill();

  const sandGrad = ctx.createLinearGradient(ox - hw, cy - hh, ox + hw, cy + hh);
  sandGrad.addColorStop(0, pal.sand);
  sandGrad.addColorStop(1, pal.sandShadow);
  traceOrganicBlob(1.11, 1.1, 8 * z);
  ctx.fillStyle = sandGrad;
  ctx.fill();

  // Lush mossy/coastal green terrace belt just inside the sandy beaches (so it reads as lush island earth, not bare sand!)
  traceOrganicBlob(1.06, 1.05, 4 * z);
  ctx.fillStyle = pal.foliageA;
  ctx.fill();

  // 4. Majestic Tall 3D Layered Mountain Peaks rising proudly ABOVE the North ridge!
  const drawMountainPeak = (
    px: number,
    baseY: number,
    mw: number,
    mh: number,
    hasCap: boolean
  ) => {
    // Sunlit left slope with gradient
    const lGrad = ctx.createLinearGradient(px - mw * 0.5, baseY - mh, px, baseY);
    lGrad.addColorStop(0, pal.mtnLight);
    lGrad.addColorStop(1, pal.foliageA);
    ctx.beginPath();
    ctx.moveTo(px - mw * 0.56, baseY);
    ctx.quadraticCurveTo(px - mw * 0.22, baseY - mh * 0.68, px, baseY - mh);
    ctx.lineTo(px + mw * 0.08, baseY);
    ctx.closePath();
    ctx.fillStyle = lGrad;
    ctx.fill();

    // Shaded right slope
    ctx.beginPath();
    ctx.moveTo(px, baseY - mh);
    ctx.quadraticCurveTo(px + mw * 0.28, baseY - mh * 0.62, px + mw * 0.58, baseY);
    ctx.lineTo(px + mw * 0.04, baseY);
    ctx.closePath();
    ctx.fillStyle = pal.mtnDark;
    ctx.fill();

    // Soft blossom / snow / sunlit peak crown
    if (hasCap) {
      ctx.beginPath();
      ctx.moveTo(px - mw * 0.17, baseY - mh * 0.68);
      ctx.quadraticCurveTo(px - mw * 0.05, baseY - mh * 0.9, px, baseY - mh);
      ctx.quadraticCurveTo(px + mw * 0.08, baseY - mh * 0.86, px + mw * 0.19, baseY - mh * 0.66);
      ctx.quadraticCurveTo(px, baseY - mh * 0.58, px - mw * 0.17, baseY - mh * 0.68);
      ctx.closePath();
      ctx.fillStyle = pal.mtnCap;
      ctx.fill();
    }
  };

  const northBaseY = islandTopY + 18 * z;
  drawMountainPeak(ox - hw * 0.34, northBaseY + 28 * z, hw * 0.52, 108 * z, true);
  drawMountainPeak(ox + hw * 0.34, northBaseY + 28 * z, hw * 0.54, 114 * z, true);
  drawMountainPeak(ox - hw * 0.02, northBaseY + 14 * z, hw * 0.58, 134 * z, true);

  // Golden Harbor iconic rotating coastal lighthouse atop the east cliff peak!
  if (islandId === "golden_harbor") {
    const lx = ox + hw * 0.34;
    const ly = northBaseY + 28 * z - 112 * z;
    const sweepAng = Math.sin(t * 1.1) * 0.55;
    const beamLen = 135 * z;
    const bx = lx + Math.cos(sweepAng - 0.5) * beamLen;
    const by = ly - 18 * z + Math.sin(sweepAng - 0.5) * beamLen * 0.35;
    const bGrad = ctx.createLinearGradient(lx, ly - 18 * z, bx, by);
    bGrad.addColorStop(0, "rgba(254, 240, 138, 0.6)");
    bGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 20 * z);
    ctx.lineTo(bx, by - 16 * z);
    ctx.lineTo(bx, by + 16 * z);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#FFFBEB";
    ctx.beginPath();
    ctx.moveTo(lx - 5.2 * z, ly + 4 * z);
    ctx.lineTo(lx - 3.4 * z, ly - 19 * z);
    ctx.lineTo(lx + 3.4 * z, ly - 19 * z);
    ctx.lineTo(lx + 5.2 * z, ly + 4 * z);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(lx - 4.4 * z, ly - 8.5 * z, 8.8 * z, 4.5 * z);
    ctx.fillStyle = "#FEF08A";
    ctx.beginPath();
    ctx.arc(lx, ly - 21 * z, 4 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#B91C1C";
    ctx.beginPath();
    ctx.moveTo(lx - 4.8 * z, ly - 23 * z);
    ctx.lineTo(lx, ly - 28 * z);
    ctx.lineTo(lx + 4.8 * z, ly - 23 * z);
    ctx.closePath();
    ctx.fill();
  }

  // 5. Dramatic Animated Mountain Waterfall plunging into a turquoise Mountain Lagoon!
  const wfX = ox - hw * 0.03;
  const wfTopY = northBaseY - 68 * z;
  const wfBotY = islandTopY + 3 * z;
  const wfGrad = ctx.createLinearGradient(wfX, wfTopY, wfX, wfBotY);
  wfGrad.addColorStop(0, "#F0F9FF");
  wfGrad.addColorStop(0.5, pal.water);
  wfGrad.addColorStop(1, "#BAE6FD");
  ctx.fillStyle = wfGrad;
  ctx.beginPath();
  ctx.moveTo(wfX - 5 * z, wfTopY);
  ctx.lineTo(wfX + 5 * z, wfTopY);
  ctx.lineTo(wfX + 12 * z, wfBotY);
  ctx.lineTo(wfX - 12 * z, wfBotY);
  ctx.closePath();
  ctx.fill();

  // Animated falling white water streaks inside the waterfall
  ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
  ctx.lineWidth = 1.8 * z;
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const phase = (t * 1.55 + i * 0.25) % 1;
    const sy = wfTopY + phase * (wfBotY - wfTopY - 10 * z);
    const sx = wfX + (i - 1.5) * 3.4 * z;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy + 11 * z);
    ctx.stroke();
  }

  // Shimmering waterfall plunge lagoon & gently curving mountain stream hugging the rocky coves!
  ctx.fillStyle = pal.water;
  ctx.beginPath();
  ctx.ellipse(wfX, wfBotY + 1 * z, 28 * z, 11 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let mi = 0; mi < 4; mi++) {
    const mp = (t * 0.85 + mi * 0.25) % 1;
    ctx.fillStyle = `rgba(255, 255, 255, ${(1 - mp) * 0.65})`;
    ctx.beginPath();
    ctx.arc(
      wfX + (mi - 1.5) * 6.5 * z,
      wfBotY - mp * 10 * z,
      (4.5 + mp * 5) * z,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Secondary coastal creek spilling gracefully out of the rocky west beach cove into the sea
  const creekX = ox - hw * 0.72;
  const creekY = islandTopY + hh * 0.72;
  ctx.strokeStyle = pal.water;
  ctx.lineWidth = 8.5 * z;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(creekX + 18 * z, creekY - 12 * z);
  ctx.quadraticCurveTo(creekX - 8 * z, creekY + 2 * z, creekX - 38 * z, creekY + 16 * z);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
  ctx.lineWidth = 2 * z;
  ctx.setLineDash([6 * z, 9 * z]);
  ctx.lineDashOffset = -t * 28 * z;
  ctx.beginPath();
  ctx.moveTo(creekX + 18 * z, creekY - 12 * z);
  ctx.quadraticCurveTo(creekX - 8 * z, creekY + 2 * z, creekX - 38 * z, creekY + 16 * z);
  ctx.stroke();
  ctx.setLineDash([]);

  // 6. Dense Lush Multi-Layer Coastal Forest Clusters & Boulders hugging the mountain foothills & sandy beaches!
  const grovePts: [number, number, number][] = [
    [-0.56, 0.34, 1.15],
    [-0.42, 0.2, 1.2],
    [-0.25, 0.1, 1.15],
    [0.24, 0.1, 1.15],
    [0.42, 0.2, 1.2],
    [0.57, 0.34, 1.15],
    [-0.76, 0.56, 1.05],
    [0.76, 0.56, 1.05],
    [-0.96, 0.88, 0.95],
    [0.96, 0.88, 0.95],
    [-0.84, 1.24, 0.9],
    [0.84, 1.24, 0.9],
    [-0.48, 1.62, 0.88],
    [0.48, 1.62, 0.88],
  ];
  for (let i = 0; i < grovePts.length; i++) {
    const [fx, fy, sc] = grovePts[i];
    const gx = ox + hw * fx;
    const gy = islandTopY + hh * fy;
    // Soft tree shadow
    ctx.fillStyle = "rgba(28, 52, 34, 0.22)";
    ctx.beginPath();
    ctx.ellipse(gx + 2 * z, gy + 5 * z, 14 * z * sc, 6.5 * z * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    // Layered canopy
    ctx.fillStyle = i % 2 === 0 ? pal.foliageA : pal.foliageB;
    ctx.beginPath();
    ctx.arc(gx - 7 * z * sc, gy, 9.5 * z * sc, 0, Math.PI * 2);
    ctx.arc(gx + 7 * z * sc, gy + 1 * z * sc, 9 * z * sc, 0, Math.PI * 2);
    ctx.arc(gx, gy - 6.5 * z * sc, 10.5 * z * sc, 0, Math.PI * 2);
    ctx.fill();
    // Warm sunlit crown highlight
    ctx.fillStyle = pal.mtnCap;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(gx - 2 * z * sc, gy - 9 * z * sc, 5 * z * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Warm coastal beach boulders along south sandy coves
  const rocks: [number, number][] = [
    [-0.68, 1.48],
    [0.66, 1.5],
    [-1.02, 1.06],
    [1.04, 1.02],
  ];
  for (const [rx2, ry2] of rocks) {
    const bx = ox + hw * rx2;
    const by = islandTopY + hh * ry2;
    ctx.fillStyle = "#8C857B";
    ctx.beginPath();
    ctx.ellipse(bx, by, 9 * z, 5 * z, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#B5AEA2";
    ctx.beginPath();
    ctx.ellipse(bx - 2 * z, by - 1.5 * z, 5 * z, 2.8 * z, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws the 2 visually connected neighboring islands across the turquoise/sunset strait
 * with arched cross-sea bridges & clickable travel/unlock signposts!
 */
export function drawConnectedNeighborIslands(
  ctx: CanvasRenderingContext2D,
  ox: number,
  islandTopY: number,
  islandW: number,
  islandH: number,
  z: number,
  activeIsland: IslandId,
  unlockedIds: Set<IslandId>,
  t: number,
  islandImages?: Partial<Record<IslandId, HTMLImageElement>>
): NeighborIslandHitbox[] {
  const others = ISLAND_ORDER.filter((id) => id !== activeIsland);
  const hw = islandW / 2;
  const hh = islandH / 2;
  const hitboxes: NeighborIslandHitbox[] = [];

  others.forEach((otherId, idx) => {
    const isLeft = idx === 0;
    const dir = isLeft ? -1 : 1;
    const spec = ISLANDS[otherId];
    const isUnlocked = unlockedIds.has(otherId);
    const miniImg = islandImages?.[otherId];
    const hasMiniImg = Boolean(
      miniImg && miniImg.complete && miniImg.naturalWidth > 0
    );

    // Bridge starts cleanly at our island's west/east rocky headland & arches up-bay to the neighboring island
    // Positioned cleanly in the open ocean bays away from the far-left action rail!
    const startX = ox + dir * hw * 1.12;
    const startY = islandTopY + hh * 0.76;
    const destX = ox + dir * (hw * 1.54 + 34 * z);
    const destY = islandTopY + hh * 0.34;

    ctx.save();
    // 1. Arched Cross-Sea Bridge / Timber Causeway
    const midX = (startX + destX) / 2;
    const midY = (startY + destY) / 2 - 16 * z;
    // Bridge shadow on water
    ctx.strokeStyle = "rgba(12, 34, 58, 0.28)";
    ctx.lineWidth = 7.5 * z;
    ctx.beginPath();
    ctx.moveTo(startX, startY + 5 * z);
    ctx.quadraticCurveTo(midX, midY + 13 * z, destX, destY + 5 * z);
    ctx.stroke();

    // Bridge deck (warm timber/stone if unlocked, dotted maritime route if locked!)
    ctx.strokeStyle = isUnlocked ? "#E5CFB0" : "rgba(255, 251, 242, 0.65)";
    ctx.lineWidth = isUnlocked ? 6.5 * z : 3 * z;
    if (!isUnlocked) ctx.setLineDash([6 * z, 5 * z]);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(midX, midY, destX, destY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (isUnlocked) {
      ctx.strokeStyle = "#7D5631";
      ctx.lineWidth = 1.4 * z;
      ctx.beginPath();
      ctx.moveTo(startX, startY - 3 * z);
      ctx.quadraticCurveTo(midX, midY - 3 * z, destX, destY - 3 * z);
      ctx.stroke();
    }

    // 2. Real Photorealistic Miniature 3D Neighboring Island across the strait!
    const bob = Math.sin(t * 1.2 + idx * 2) * 1.4 * z;
    const nx = destX;
    const ny = destY + bob;

    if (hasMiniImg && miniImg) {
      const miniW = 148 * z;
      const miniH = miniW * (miniImg.naturalHeight / miniImg.naturalWidth);
      // Soft underwater reef & foam shimmer beneath the distant real island
      ctx.fillStyle = "rgba(10, 34, 58, 0.24)";
      ctx.beginPath();
      ctx.ellipse(nx, ny + miniH * 0.16, miniW * 0.5, miniH * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 1.4 * z;
      ctx.beginPath();
      ctx.ellipse(nx, ny + miniH * 0.16, miniW * 0.54, miniH * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      if (!isUnlocked) {
        ctx.globalAlpha = 0.84;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(miniImg, nx - miniW * 0.5, ny - miniH * 0.52, miniW, miniH);
      ctx.restore();

      // Floating crisp borderless island signpost (clickable!)
      const tag = isUnlocked ? `${spec.name} · 登岛` : `🔒 开拓${spec.name}`;
      ctx.font = `900 ${Math.max(10, Math.round(11 * z))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = "rgba(255, 251, 242, 0.94)";
      ctx.strokeText(tag, nx, ny - miniH * 0.56);
      ctx.fillStyle = isUnlocked ? "#0369A1" : "#7C2D12";
      ctx.fillText(tag, nx, ny - miniH * 0.56);

      ctx.restore();

      hitboxes.push({
        islandId: otherId,
        x: nx,
        y: ny,
        radius: Math.max(48, 66 * z),
        unlocked: isUnlocked,
      });
      return;
    }

    const rx = 44 * z;
    const ry = 22 * z;

    // Ocean ripple ring around mini-island
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.8 * z;
    ctx.beginPath();
    ctx.ellipse(nx, ny + 6 * z, rx * 1.18, ry * 1.18, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Sandy beach & cliff base
    ctx.fillStyle = otherId === "sakura_onsen" ? "#F3DCD8" : "#F4D9A2";
    ctx.beginPath();
    ctx.ellipse(nx, ny + 4 * z, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle =
      otherId === "sakura_onsen"
        ? "#E4C5D3"
        : otherId === "golden_harbor"
        ? "#E5C68E"
        : "#7AC26E";
    ctx.beginPath();
    ctx.ellipse(nx, ny, rx * 0.9, ry * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mini mountain peak + trees on the neighboring island
    ctx.fillStyle =
      otherId === "sakura_onsen"
        ? "#8B7D9E"
        : otherId === "golden_harbor"
        ? "#C88C55"
        : "#4E8D57";
    ctx.beginPath();
    ctx.moveTo(nx - 22 * z, ny);
    ctx.lineTo(nx - 4 * z, ny - 26 * z);
    ctx.lineTo(nx + 16 * z, ny);
    ctx.closePath();
    ctx.fill();

    // Signature mini-foliage
    ctx.fillStyle =
      otherId === "sakura_onsen"
        ? "#F472B6"
        : otherId === "golden_harbor"
        ? "#F59E0B"
        : "#5DA65E";
    ctx.beginPath();
    ctx.arc(nx + 12 * z, ny - 5 * z, 7 * z, 0, Math.PI * 2);
    ctx.arc(nx - 14 * z, ny - 3 * z, 6.5 * z, 0, Math.PI * 2);
    ctx.arc(nx + 3 * z, ny - 9 * z, 6 * z, 0, Math.PI * 2);
    ctx.fill();

    // Floating crisp borderless island signpost (clickable!)
    const tag = isUnlocked ? `${spec.name} · 登岛` : `🔒 开拓${spec.name}`;
    ctx.font = `900 ${Math.max(10, Math.round(11 * z))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = "rgba(255, 251, 242, 0.94)";
    ctx.strokeText(tag, nx, ny - 34 * z);
    ctx.fillStyle = isUnlocked ? "#0369A1" : "#7C2D12";
    ctx.fillText(tag, nx, ny - 34 * z);

    ctx.restore();

    hitboxes.push({
      islandId: otherId,
      x: nx,
      y: ny - 8 * z,
      radius: Math.max(38, 48 * z),
      unlocked: isUnlocked,
    });
  });

  return hitboxes;
}

/**
 * Richly shaded 3D isometric procedural miniature buildings for Residential Villas (`villa`)
 * and Scenic Onsen Bathhouse (`onsen`), seamlessly matching our PBR sprites!
 */
export function drawProcedural3DBuilding(
  ctx: CanvasRenderingContext2D,
  kind: "villa" | "onsen",
  px: number,
  py: number,
  tileW: number,
  tileH: number,
  z: number,
  level: number,
  t: number
) {
  const hw = tileW * 0.44;
  const hh = tileH * 0.44;
  const midY = py + tileH * 0.5;
  ctx.save();

  // Garden cobblestone plinth base
  drawIsoDiamond(ctx, px, midY - hh, hw * 2, hh * 2);
  ctx.fillStyle = kind === "onsen" ? "#C5D4B8" : "#D6E3B8";
  ctx.fill();
  ctx.strokeStyle = "#8C7D6B";
  ctx.lineWidth = 1.1 * z;
  ctx.stroke();

  if (kind === "villa") {
    // Cozy Two-Story Sunlit Coastal Villa Cluster (居民区)
    const hStory = (17 + (level - 1) * 4.5) * z;
    const vx = px - 2 * z;
    const vy = midY + 4 * z;
    const vw = tileW * 0.28;
    const vh = tileH * 0.28;

    // Left sunlit cream wall
    ctx.fillStyle = "#FFF5E1";
    ctx.beginPath();
    ctx.moveTo(vx - vw, vy);
    ctx.lineTo(vx, vy + vh);
    ctx.lineTo(vx, vy + vh - hStory);
    ctx.lineTo(vx - vw, vy - hStory);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#8A6D53";
    ctx.lineWidth = 1 * z;
    ctx.stroke();

    // Right warm shaded cream wall
    ctx.fillStyle = "#EAD8BA";
    ctx.beginPath();
    ctx.moveTo(vx + vw, vy);
    ctx.lineTo(vx, vy + vh);
    ctx.lineTo(vx, vy + vh - hStory);
    ctx.lineTo(vx + vw, vy - hStory);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing cozy residential windows & balcony flower boxes
    ctx.fillStyle = "#FDE68A";
    ctx.fillRect(vx - vw * 0.65, vy - hStory * 0.62, 5.5 * z, 6.2 * z);
    ctx.fillRect(vx + vw * 0.28, vy - hStory * 0.62, 5.5 * z, 6.2 * z);
    ctx.fillStyle = "#E11D48";
    ctx.fillRect(vx - vw * 0.68, vy - hStory * 0.62 + 6 * z, 6.2 * z, 2.2 * z);
    ctx.fillRect(vx + vw * 0.25, vy - hStory * 0.62 + 6 * z, 6.2 * z, 2.2 * z);

    // Warm terracotta pitched roof
    ctx.fillStyle = "#D96548";
    ctx.beginPath();
    ctx.moveTo(vx - vw * 1.15, vy - hStory + 1 * z);
    ctx.lineTo(vx, vy + vh - hStory + 2 * z);
    ctx.lineTo(vx + vw * 1.15, vy - hStory + 1 * z);
    ctx.lineTo(vx, vy - vh * 0.6 - hStory - 11 * z);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#8F3824";
    ctx.stroke();

    // Sunlit roof highlight slope
    ctx.fillStyle = "#EA7B5E";
    ctx.beginPath();
    ctx.moveTo(vx - vw * 1.12, vy - hStory + 1 * z);
    ctx.lineTo(vx, vy + vh - hStory + 1.5 * z);
    ctx.lineTo(vx, vy - vh * 0.6 - hStory - 10.5 * z);
    ctx.closePath();
    ctx.fill();

    // Cute companion cottage & blooming yard tree on the right!
    const tx = px + tileW * 0.22;
    const ty = midY + 4 * z;
    ctx.fillStyle = "#4E9456";
    ctx.beginPath();
    ctx.arc(tx, ty - 10 * z, 6.8 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#F9A8D4";
    ctx.beginPath();
    ctx.arc(tx - 1.5 * z, ty - 12 * z, 3.2 * z, 0, Math.PI * 2);
    ctx.fill();

    // White picket garden fence along front corner
    ctx.strokeStyle = "#FFFDF9";
    ctx.lineWidth = 1.6 * z;
    ctx.beginPath();
    ctx.moveTo(px - hw * 0.75, midY + hh * 0.35);
    ctx.lineTo(px, midY + hh * 0.85);
    ctx.lineTo(px + hw * 0.72, midY + hh * 0.35);
    ctx.stroke();
  } else {
    // Scenic Japanese Hot-Spring Onsen Pavilion (景点区 · 秘境温泉馆)
    const ox2 = px - 5 * z;
    const oy2 = midY - 2 * z;
    const w2 = tileW * 0.26;
    const h2 = tileH * 0.26;
    const bh = (15 + (level - 1) * 4) * z;

    // Steaming turquoise outdoor rocky rotenburo hot-spring pool in front!
    const poolX = px + 9 * z;
    const poolY = midY + 5 * z;
    ctx.fillStyle = "#7D787E";
    ctx.beginPath();
    ctx.ellipse(poolX, poolY, 13 * z, 7.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    const pGrad = ctx.createRadialGradient(poolX, poolY, 1.5 * z, poolX, poolY, 10 * z);
    pGrad.addColorStop(0, "#E0F2FE");
    pGrad.addColorStop(1, "#0EA5E9");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(poolX, poolY, 9.8 * z, 5.2 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Traditional dark cedar timber bathhouse walls
    ctx.fillStyle = "#6B4428";
    ctx.beginPath();
    ctx.moveTo(ox2 - w2, oy2);
    ctx.lineTo(ox2, oy2 + h2);
    ctx.lineTo(ox2, oy2 + h2 - bh);
    ctx.lineTo(ox2 - w2, oy2 - bh);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#54331C";
    ctx.beginPath();
    ctx.moveTo(ox2 + w2, oy2);
    ctx.lineTo(ox2, oy2 + h2);
    ctx.lineTo(ox2, oy2 + h2 - bh);
    ctx.lineTo(ox2 + w2, oy2 - bh);
    ctx.closePath();
    ctx.fill();

    // Glowing golden shoji windows + crimson "汤" noren curtain
    ctx.fillStyle = "#FEF08A";
    ctx.fillRect(ox2 - w2 * 0.65, oy2 - bh * 0.6, 6 * z, 6.5 * z);
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(ox2 + w2 * 0.16, oy2 - bh * 0.45, 7 * z, 5.2 * z);

    // Curved Japanese dark slate tile roof (kawara)
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(ox2 - w2 * 1.25, oy2 - bh + 2 * z);
    ctx.quadraticCurveTo(ox2, oy2 + h2 - bh + 4 * z, ox2 + w2 * 1.25, oy2 - bh + 2 * z);
    ctx.lineTo(ox2, oy2 - h2 * 0.5 - bh - 11 * z);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 1.2 * z;
    ctx.beginPath();
    ctx.moveTo(ox2 - 8 * z, oy2 - h2 * 0.5 - bh - 9 * z);
    ctx.lineTo(ox2 + 8 * z, oy2 - h2 * 0.5 - bh - 9 * z);
    ctx.stroke();

    // Animated rising hot-spring steam over the outdoor bath!
    for (let si = 0; si < 3; si++) {
      const sp = (t * 0.45 + si * 0.33) % 1;
      ctx.fillStyle = `rgba(255, 252, 255, ${(1 - sp) * 0.62})`;
      ctx.beginPath();
      ctx.arc(
        poolX + Math.sin(t * 2 + si * 2) * 3.5 * z,
        poolY - 2 * z - sp * 20 * z,
        (2.8 + sp * 4.2) * z,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number
) {
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + w / 2, topY + h / 2);
  ctx.lineTo(cx, topY + h);
  ctx.lineTo(cx - w / 2, topY + h / 2);
  ctx.closePath();
}

export function drawIslandFoundation(
  ctx: CanvasRenderingContext2D,
  ox: number,
  islandTopY: number,
  islandW: number,
  islandH: number,
  earthDepth: number,
  z: number,
  islandId: IslandId,
  t: number
) {
  const hw = islandW / 2;
  const hh = islandH / 2;
  const edgeY = islandTopY + hh;
  const botY = islandTopY + islandH;

  // Island-specific cliff & rim color palette
  const cfg =
    islandId === "sakura_onsen"
      ? {
          lipL: "#6AA46B",
          lipR: "#568D58",
          rockL: "#8F6E78",
          rockR: "#72535D",
          bedL: "#6C4E58",
          bedR: "#543B44",
          archStroke: "rgba(255, 228, 236, 0.22)",
          deckFill: "#75AC74",
          deckStroke: "#538454",
          trimColor: "#C84B4B",
          rimAccent: "#FCE7F3",
        }
      : islandId === "golden_harbor"
      ? {
          lipL: "#B89B5E",
          lipR: "#9A7E45",
          rockL: "#D29357",
          rockR: "#B1733E",
          bedL: "#A46936",
          bedR: "#855228",
          archStroke: "rgba(254, 240, 199, 0.3)",
          deckFill: "#C7A66E",
          deckStroke: "#9B7B46",
          trimColor: "#E5B454",
          rimAccent: "#FEF3C7",
        }
      : {
          lipL: "#5CA859",
          lipR: "#488E47",
          rockL: "#C69E73",
          rockR: "#A67F58",
          bedL: "#9D7650",
          bedR: "#7E5D3D",
          archStroke: "rgba(255, 248, 232, 0.25)",
          deckFill: "#6EB768",
          deckStroke: "#4D8D49",
          trimColor: "#F2EBDC",
          rimAccent: "#FFFDF7",
        };

  // 1. Stratified 3D Cliff Faces with Architectural Stone Arches / Strata
  const drawCliff = (side: "left" | "right") => {
    const edgeX = side === "left" ? ox - hw : ox + hw;

    // Upper rim overhang lip
    ctx.beginPath();
    ctx.moveTo(edgeX, edgeY);
    ctx.lineTo(ox, botY);
    ctx.lineTo(ox, botY + 8 * z);
    ctx.lineTo(edgeX, edgeY + 8 * z);
    ctx.closePath();
    ctx.fillStyle = side === "left" ? cfg.lipL : cfg.lipR;
    ctx.fill();

    // Main sculpted stone/cliff wall
    ctx.beginPath();
    ctx.moveTo(edgeX, edgeY + 8 * z);
    ctx.lineTo(ox, botY + 8 * z);
    ctx.lineTo(ox, botY + earthDepth);
    ctx.lineTo(edgeX, edgeY + earthDepth);
    ctx.closePath();
    ctx.fillStyle = side === "left" ? cfg.rockL : cfg.rockR;
    ctx.fill();

    // Lower bedrock band
    ctx.beginPath();
    ctx.moveTo(edgeX, edgeY + earthDepth * 0.66);
    ctx.lineTo(ox, botY + earthDepth * 0.66);
    ctx.lineTo(ox, botY + earthDepth);
    ctx.lineTo(edgeX, edgeY + earthDepth);
    ctx.closePath();
    ctx.fillStyle = side === "left" ? cfg.bedL : cfg.bedR;
    ctx.fill();

    // Carved 3D masonry piers / seawall arches along the cliff wall
    ctx.save();
    const segments = 6;
    for (let i = 1; i < segments; i++) {
      const f = i / segments;
      const sx = edgeX + (ox - edgeX) * f;
      const sy = edgeY + (botY - edgeY) * f;

      // Subtle vertical stone pilaster rib
      ctx.strokeStyle =
        side === "left" ? "rgba(255,255,255,0.16)" : "rgba(30,20,10,0.22)";
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.moveTo(sx, sy + 8.5 * z);
      ctx.lineTo(sx, sy + earthDepth - 1.5 * z);
      ctx.stroke();

      // Golden Harbor glowing maritime archway alcoves & warm harbor string lights!
      if (islandId === "golden_harbor") {
        const ax = edgeX + (ox - edgeX) * (f - 0.5 / segments);
        const ay = edgeY + (botY - edgeY) * (f - 0.5 / segments) + 15 * z;
        ctx.fillStyle = "rgba(62, 34, 16, 0.35)";
        ctx.beginPath();
        ctx.arc(ax, ay, 4.5 * z, Math.PI, 0);
        ctx.lineTo(ax + 4.5 * z, ay + 6 * z);
        ctx.lineTo(ax - 4.5 * z, ay + 6 * z);
        ctx.closePath();
        ctx.fill();

        const glow = 0.72 + 0.28 * Math.sin(t * 3.2 + i * 1.4);
        ctx.fillStyle = `rgba(254, 240, 138, ${0.42 * glow})`;
        ctx.beginPath();
        ctx.arc(sx, sy + 7 * z, 5 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFBEB";
        ctx.beginPath();
        ctx.arc(sx, sy + 7 * z, 1.9 * z, 0, Math.PI * 2);
        ctx.fill();
      } else if (islandId === "sakura_onsen") {
        // Horizontal stone-wall mortar lines (Japanese Ishigaki feel)
        const mx = edgeX + (ox - edgeX) * (f - 0.5 / segments);
        const my = edgeY + (botY - edgeY) * (f - 0.5 / segments) + 16 * z;
        ctx.strokeStyle = cfg.archStroke;
        ctx.lineWidth = 1 * z;
        ctx.beginPath();
        ctx.moveTo(mx - 8 * z, my);
        ctx.lineTo(mx + 8 * z, my + (side === "left" ? 4.5 * z : -4.5 * z));
        ctx.stroke();
      } else {
        // Sunlit Main Island coastal arched stonework trim
        const ax = edgeX + (ox - edgeX) * (f - 0.5 / segments);
        const ay = edgeY + (botY - edgeY) * (f - 0.5 / segments) + 16 * z;
        ctx.strokeStyle = cfg.archStroke;
        ctx.lineWidth = 1.2 * z;
        ctx.beginPath();
        ctx.arc(ax, ay, 4.2 * z, Math.PI, 0);
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  drawCliff("left");
  drawCliff("right");

  // 2. Outer Sculpted Island Rim Deck with Bevelled Edge Trim
  drawIsoDiamond(ctx, ox, islandTopY, islandW, islandH);
  ctx.fillStyle = cfg.deckFill;
  ctx.fill();
  ctx.strokeStyle = cfg.deckStroke;
  ctx.lineWidth = 1.8 * z;
  ctx.stroke();

  // Inner decorative architectural parapet border along the island rim
  const innerPadW = islandW * 0.968;
  const innerPadH = islandH * 0.968;
  drawIsoDiamond(
    ctx,
    ox,
    islandTopY + (islandH - innerPadH) * 0.5,
    innerPadW,
    innerPadH
  );
  ctx.strokeStyle = cfg.trimColor;
  ctx.lineWidth = islandId === "sunlit_main" ? 2.1 * z : 1.7 * z;
  ctx.stroke();

  // 3. Signature front cliff trim posts (drawn behind/around outer rim)
  if (islandId === "sakura_onsen") {
    // Vermilion Japanese wooden railing posts along the front edges
    ctx.save();
    for (const side of ["left", "right"] as const) {
      const ex = side === "left" ? ox - hw * 0.985 : ox + hw * 0.985;
      for (let i = 1; i <= 5; i++) {
        const f = i / 6;
        const px = ex + (ox - ex) * f;
        const py = edgeY + (botY - edgeY) * f;
        ctx.fillStyle = "#B91C1C";
        ctx.fillRect(px - 1.6 * z, py - 7 * z, 3.2 * z, 7.5 * z);
        ctx.fillStyle = "#FDE047";
        ctx.fillRect(px - 1.9 * z, py - 7.8 * z, 3.8 * z, 1.5 * z);
      }
    }
    ctx.restore();
  } else if (islandId === "golden_harbor") {
    // Golden brass harbor bollards & glowing evening pier lamps on front edges
    ctx.save();
    for (const side of ["left", "right"] as const) {
      const ex = side === "left" ? ox - hw * 0.985 : ox + hw * 0.985;
      for (let i = 1; i <= 4; i++) {
        const f = i / 5;
        const px = ex + (ox - ex) * f;
        const py = edgeY + (botY - edgeY) * f;
        ctx.fillStyle = "#78350F";
        ctx.fillRect(px - 1.3 * z, py - 9 * z, 2.6 * z, 9 * z);
        const pulse = 0.78 + 0.22 * Math.sin(t * 4 + i);
        ctx.fillStyle = `rgba(253, 224, 71, ${0.48 * pulse})`;
        ctx.beginPath();
        ctx.arc(px, py - 10.5 * z, 6 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FEF9C3";
        ctx.beginPath();
        ctx.arc(px, py - 10.5 * z, 2.4 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else {
    // Sunlit Main Island whitewashed coastal stone corner piers & sunlit brass posts
    ctx.save();
    for (const side of ["left", "right"] as const) {
      const ex = side === "left" ? ox - hw * 0.985 : ox + hw * 0.985;
      for (let i = 1; i <= 4; i++) {
        const f = i / 5;
        const px = ex + (ox - ex) * f;
        const py = edgeY + (botY - edgeY) * f;
        ctx.fillStyle = "#F4EFE4";
        ctx.fillRect(px - 1.9 * z, py - 6 * z, 3.8 * z, 6.2 * z);
        ctx.fillStyle = "#D4A351";
        ctx.beginPath();
        ctx.arc(px, py - 6.8 * z, 1.9 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

/**
 * Draws bespoke 3D foreground rim landmarks ON TOP of the front island edge
 * (so hot-spring pools, vermilion torii gates, wooden harbor piers & sailboats
 * sit cleanly above the tile grid!).
 */
export function drawIslandRimLandmarks(
  ctx: CanvasRenderingContext2D,
  ox: number,
  islandTopY: number,
  islandW: number,
  islandH: number,
  z: number,
  islandId: IslandId,
  t: number
) {
  const hw = islandW / 2;
  const hh = islandH / 2;
  const botY = islandTopY + islandH;

  if (islandId === "sakura_onsen") {
    // 1. Two steaming turquoise rocky hot-spring pools nestled on the front rim ledges!
    const pools = [
      { x: ox - hw * 0.34, y: botY - hh * 0.33 },
      { x: ox + hw * 0.34, y: botY - hh * 0.33 },
    ];
    for (let pi = 0; pi < pools.length; pi++) {
      const pl = pools[pi];
      ctx.save();
      // Natural zen rock ring
      ctx.fillStyle = "#6F6A73";
      ctx.beginPath();
      ctx.ellipse(pl.x, pl.y + 1.5 * z, 19 * z, 10.5 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8C8690";
      ctx.beginPath();
      ctx.ellipse(pl.x - 1 * z, pl.y, 17.5 * z, 9.2 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      // Glowing mineral turquoise onsen water
      const wGrad = ctx.createRadialGradient(pl.x, pl.y, 2 * z, pl.x, pl.y, 14 * z);
      wGrad.addColorStop(0, "#E0F2FE");
      wGrad.addColorStop(0.55, "#7DD3FC");
      wGrad.addColorStop(1, "#0EA5E9");
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.ellipse(pl.x, pl.y, 13.5 * z, 6.8 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      // Rising warm hot-spring steam wisps
      for (let si = 0; si < 3; si++) {
        const sp = (t * 0.42 + pi * 0.37 + si * 0.33) % 1;
        ctx.fillStyle = `rgba(255, 250, 253, ${(1 - sp) * 0.58})`;
        ctx.beginPath();
        ctx.arc(
          pl.x + Math.sin(t * 2.1 + si * 2.3 + pi) * 4 * z,
          pl.y - 3 * z - sp * 22 * z,
          (3.2 + sp * 4.8) * z,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Iconic Miniature Vermilion Torii Gate (朱红鸟居) at the south tip of the island!
    const tx = ox;
    const ty = botY - 4 * z;
    ctx.save();
    // Shadow
    ctx.fillStyle = "rgba(45, 25, 35, 0.25)";
    ctx.beginPath();
    ctx.ellipse(tx, ty + 2 * z, 16 * z, 6 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    // Twin vermilion pillars
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(tx - 10 * z, ty - 22 * z, 3.4 * z, 23 * z);
    ctx.fillRect(tx + 6.6 * z, ty - 22 * z, 3.4 * z, 23 * z);
    // Lower tie beam (nuki)
    ctx.fillRect(tx - 14 * z, ty - 17 * z, 28 * z, 2.8 * z);
    // Upper curved lintel (kasagi) with dark cap
    ctx.fillStyle = "#B91C1C";
    ctx.beginPath();
    ctx.moveTo(tx - 18 * z, ty - 24 * z);
    ctx.quadraticCurveTo(tx, ty - 21 * z, tx + 18 * z, ty - 24 * z);
    ctx.lineTo(tx + 16 * z, ty - 20.5 * z);
    ctx.quadraticCurveTo(tx, ty - 18.5 * z, tx - 16 * z, ty - 20.5 * z);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2D1E22";
    ctx.beginPath();
    ctx.moveTo(tx - 18.5 * z, ty - 25.2 * z);
    ctx.quadraticCurveTo(tx, ty - 22.4 * z, tx + 18.5 * z, ty - 25.2 * z);
    ctx.lineTo(tx + 18 * z, ty - 23.6 * z);
    ctx.quadraticCurveTo(tx, ty - 21 * z, tx - 18 * z, ty - 23.6 * z);
    ctx.closePath();
    ctx.fill();
    // Golden center plaque
    ctx.fillStyle = "#FDE047";
    ctx.fillRect(tx - 2 * z, ty - 21.2 * z, 4 * z, 5 * z);
    ctx.restore();
  } else if (islandId === "golden_harbor") {
    // Sunlit Wooden Harbor Pier + Gently Bobbing Golden-Trimmed Sailboat at South-Right Edge!
    const px = ox + hw * 0.36;
    const py = botY - hh * 0.32;
    ctx.save();
    // Wooden boardwalk jetty jutting toward the sunset sea
    ctx.fillStyle = "#9A6234";
    ctx.beginPath();
    ctx.moveTo(px - 10 * z, py - 4 * z);
    ctx.lineTo(px + 12 * z, py + 7 * z);
    ctx.lineTo(px + 3 * z, py + 14 * z);
    ctx.lineTo(px - 19 * z, py + 3 * z);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#F5DEB3";
    ctx.lineWidth = 1.1 * z;
    ctx.stroke();

    // Gently bobbing white & gold miniature harbor sailboat moored beside the pier!
    const bob = Math.sin(t * 2.2) * 2.2 * z;
    const bx = px + 22 * z;
    const by = py + 15 * z + bob;
    // Water reflection ripple
    ctx.strokeStyle = "rgba(254, 243, 199, 0.55)";
    ctx.lineWidth = 1.2 * z;
    ctx.beginPath();
    ctx.ellipse(bx, by + 4 * z, 15 * z, 5 * z, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Hull
    ctx.fillStyle = "#FFFBEB";
    ctx.strokeStyle = "#B45309";
    ctx.lineWidth = 1.2 * z;
    ctx.beginPath();
    ctx.moveTo(bx - 12 * z, by);
    ctx.lineTo(bx + 12 * z, by);
    ctx.lineTo(bx + 8 * z, by + 5.5 * z);
    ctx.lineTo(bx - 8 * z, by + 5.5 * z);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Mast & warm sunlit cream-gold sail
    ctx.strokeStyle = "#78350F";
    ctx.lineWidth = 1.6 * z;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by - 21 * z);
    ctx.stroke();
    ctx.fillStyle = "#FEF3C7";
    ctx.beginPath();
    ctx.moveTo(bx + 1 * z, by - 20 * z);
    ctx.quadraticCurveTo(bx + 13 * z, by - 11 * z, bx + 10 * z, by - 2 * z);
    ctx.lineTo(bx + 1 * z, by - 2 * z);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.moveTo(bx - 1 * z, by - 16 * z);
    ctx.lineTo(bx - 8 * z, by - 3 * z);
    ctx.lineTo(bx - 1 * z, by - 3 * z);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    // Sunlit Main Island: charming coastal stone arch entrance + moored turquoise skiff at south-left!
    const px = ox - hw * 0.36;
    const py = botY - hh * 0.32;
    const bob = Math.sin(t * 2.0 + 1.2) * 2 * z;
    ctx.save();
    // Wooden seaside dock steps
    ctx.fillStyle = "#A97448";
    ctx.beginPath();
    ctx.moveTo(px + 8 * z, py - 4 * z);
    ctx.lineTo(px - 14 * z, py + 7 * z);
    ctx.lineTo(px - 5 * z, py + 13 * z);
    ctx.lineTo(px + 16 * z, py + 2 * z);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#F3E8D2";
    ctx.lineWidth = 1 * z;
    ctx.stroke();
    // Cute coastal sailboat
    const bx = px - 22 * z;
    const by = py + 14 * z + bob;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.2 * z;
    ctx.beginPath();
    ctx.ellipse(bx, by + 3.5 * z, 13 * z, 4.5 * z, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#0284C7";
    ctx.lineWidth = 1.2 * z;
    ctx.beginPath();
    ctx.moveTo(bx - 10 * z, by);
    ctx.lineTo(bx + 10 * z, by);
    ctx.lineTo(bx + 7 * z, by + 4.8 * z);
    ctx.lineTo(bx - 7 * z, by + 4.8 * z);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#E0F2FE";
    ctx.beginPath();
    ctx.moveTo(bx, by - 18 * z);
    ctx.lineTo(bx + 9 * z, by - 2 * z);
    ctx.lineTo(bx, by - 2 * z);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function drawGroundTile(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  tileW: number,
  tileH: number,
  r: number,
  c: number,
  unlocked: boolean,
  islandId: IslandId,
  hasRealisticTerrain = false,
  showGridBoost = false
) {
  const even = (r + c) % 2 === 0;
  drawIsoDiamond(ctx, cx, topY, tileW, tileH);

  // When the photorealistic 3D island terrain PNG is active, let the real grass, moss & earth shine through!
  if (hasRealisticTerrain) {
    if (!unlocked) {
      ctx.fillStyle =
        islandId === "sakura_onsen"
          ? "rgba(38, 22, 34, 0.22)"
          : islandId === "golden_harbor"
          ? "rgba(44, 28, 14, 0.22)"
          : "rgba(14, 30, 20, 0.22)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 0.7;
      ctx.stroke();
    } else {
      ctx.fillStyle = even
        ? "rgba(255, 254, 242, 0.045)"
        : "rgba(20, 38, 22, 0.03)";
      ctx.fill();
      ctx.strokeStyle = showGridBoost
        ? "rgba(255, 252, 225, 0.42)"
        : "rgba(255, 255, 255, 0.15)";
      ctx.lineWidth = showGridBoost ? 1.0 : 0.7;
      ctx.stroke();
    }
    return;
  }

  let fillA: string;
  let fillB: string;
  let strokeCol: string;

  if (islandId === "sakura_onsen") {
    if (!unlocked) {
      // Soft rose-sakura blossom grove & zen mossy stone outer wilderness!
      fillA = "#D6B7C6";
      fillB = "#CCAAB9";
      strokeCol = "rgba(255, 240, 246, 0.24)";
    } else {
      // Kyoto pale sakura-cream & serene sage-zen garden tiles!
      fillA = "#EFE0E5";
      fillB = "#E5D3D9";
      strokeCol = "rgba(255, 250, 252, 0.42)";
    }
  } else if (islandId === "golden_harbor") {
    if (!unlocked) {
      // Warm sunlit Amalfi sandstone & coastal golden terrace!
      fillA = "#CFAF7E";
      fillB = "#C4A372";
      strokeCol = "rgba(254, 243, 199, 0.22)";
    } else {
      // Sunlit Venetian honey-travertine & golden plaza marble tiles!
      fillA = "#F0DCBA";
      fillB = "#E5CEA6";
      strokeCol = "rgba(255, 249, 230, 0.42)";
    }
  } else {
    if (!unlocked) {
      fillA = "#73AE6C";
      fillB = "#6AA463";
      strokeCol = "rgba(255, 255, 255, 0.14)";
    } else {
      // Sunlit coastal emerald lawn
      fillA = "#87CB78";
      fillB = "#7BC16D";
      strokeCol = "rgba(255, 255, 255, 0.22)";
    }
  }

  ctx.fillStyle = even ? fillA : fillB;
  ctx.fill();
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Subtle 3D top-left sunlit micro-bevel + island-specific surface texture!
  if (unlocked) {
    const hw = tileW * 0.48;
    const hh = tileH * 0.48;
    ctx.beginPath();
    ctx.moveTo(cx - hw, topY + tileH * 0.5);
    ctx.lineTo(cx, topY + tileH * 0.5 - hh);
    ctx.lineTo(cx + hw, topY + tileH * 0.5);
    ctx.strokeStyle =
      islandId === "golden_harbor"
        ? "rgba(255, 251, 235, 0.42)"
        : islandId === "sakura_onsen"
        ? "rgba(255, 255, 255, 0.4)"
        : "rgba(255, 255, 255, 0.2)";
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Zen raked gravel ripples on Sakura Onsen tiles / Golden mosaic inset on Golden Harbor tiles
    if (islandId === "sakura_onsen" && (r + c) % 3 === 0) {
      ctx.strokeStyle = "rgba(196, 158, 174, 0.35)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(cx, topY + tileH * 0.5, tileW * 0.16, 0, Math.PI * 2);
      ctx.stroke();
    } else if (islandId === "golden_harbor" && (r + c) % 2 === 0) {
      drawIsoDiamond(ctx, cx, topY + tileH * 0.22, tileW * 0.56, tileH * 0.56);
      ctx.strokeStyle = "rgba(212, 160, 74, 0.26)";
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
  }
}

export function drawRoadTile(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  tileW: number,
  tileH: number,
  conn: { n: boolean; s: boolean; e: boolean; w: boolean },
  islandId: IslandId = "sunlit_main"
) {
  const hw = tileW / 2;
  const hh = tileH / 2;
  const midY = topY + hh;

  const roadPalette =
    islandId === "sakura_onsen"
      ? {
          plinth: "#D8C5AF", // Warm cedar & pale gravel edge
          curbStroke: "#B0967B",
          inner: "#9DA8B3", // Kyoto blue-slate flagstone
          gridLine: "rgba(74, 85, 98, 0.34)",
          curbHi: "#F7EBE1",
        }
      : islandId === "golden_harbor"
      ? {
          plinth: "#F4E2C3", // Sunlit cream-marble Riviera border
          curbStroke: "#CFA86E",
          inner: "#E5C392", // Warm golden terracotta mosaic promenade
          gridLine: "rgba(166, 114, 48, 0.32)",
          curbHi: "#FFF9E6",
        }
      : {
          plinth: "#EAE1CD", // Sunlit European limestone sidewalk
          curbStroke: "#C9BBA1",
          inner: "#DAD0BC", // Warm cobblestone carriageway
          gridLine: "rgba(148, 132, 108, 0.34)",
          curbHi: "#FAF5E8",
        };

  // 1. Sidewalk plinth
  drawIsoDiamond(ctx, cx, topY, tileW, tileH);
  ctx.fillStyle = roadPalette.plinth;
  ctx.fill();
  ctx.strokeStyle = roadPalette.curbStroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 2. Inner carriageway diamond
  const rw = tileW * 0.72;
  const rh = tileH * 0.72;
  drawIsoDiamond(ctx, cx, topY + (tileH - rh) / 2, rw, rh);
  ctx.fillStyle = roadPalette.inner;
  ctx.fill();

  // 3. Seamless connector arms to adjacent roads/station
  const drawArm = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x3: number,
    y3: number,
    x4: number,
    y4: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fillStyle = roadPalette.inner;
    ctx.fill();
  };

  const pN = { x: cx, y: topY + (tileH - rh) / 2 };
  const pE = { x: cx + rw / 2, y: midY };
  const pS = { x: cx, y: topY + (tileH + rh) / 2 };
  const pW = { x: cx - rw / 2, y: midY };

  if (conn.n) {
    drawArm(
      pN.x,
      pN.y,
      pW.x,
      pW.y,
      cx - hw * 0.86,
      topY + hh * 0.86,
      cx - hw * 0.14,
      topY + hh * 0.14
    );
  }
  if (conn.s) {
    drawArm(
      pE.x,
      pE.y,
      pS.x,
      pS.y,
      cx + hw * 0.14,
      topY + tileH - hh * 0.14,
      cx + hw * 0.86,
      topY + tileH - hh * 0.86
    );
  }
  if (conn.e) {
    drawArm(
      pN.x,
      pN.y,
      pE.x,
      pE.y,
      cx + hw * 0.86,
      topY + hh * 0.86,
      cx + hw * 0.14,
      topY + hh * 0.14
    );
  }
  if (conn.w) {
    drawArm(
      pW.x,
      pW.y,
      pS.x,
      pS.y,
      cx - hw * 0.14,
      topY + tileH - hh * 0.14,
      cx - hw * 0.86,
      topY + tileH - hh * 0.86
    );
  }

  // 4. Delicate isometric paver grid lines
  ctx.save();
  drawIsoDiamond(ctx, cx, topY + 2, tileW - 4, tileH - 2.3);
  ctx.clip();
  ctx.strokeStyle = roadPalette.gridLine;
  ctx.lineWidth = 0.8;
  const steps = islandId === "sakura_onsen" ? 3 : 4;
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    ctx.beginPath();
    ctx.moveTo(cx - hw * f, topY + hh * f);
    ctx.lineTo(cx + hw * (1 - f), topY + hh * (1 + f));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + hw * f, topY + hh * f);
    ctx.lineTo(cx - hw * (1 - f), topY + hh * (1 + f));
    ctx.stroke();
  }

  // Island-specific road surface embellishments
  if (islandId === "sakura_onsen") {
    // Soft fallen pink sakura petals on the Kyoto slate stones
    ctx.fillStyle = "rgba(251, 182, 206, 0.85)";
    ctx.beginPath();
    ctx.ellipse(cx - tileW * 0.14, midY - tileH * 0.08, 2.1, 1.2, 0.5, 0, Math.PI * 2);
    ctx.ellipse(cx + tileW * 0.18, midY + tileH * 0.1, 1.8, 1.0, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (islandId === "golden_harbor") {
    // Gleaming golden Riviera mosaic diamond inlay at center
    drawIsoDiamond(ctx, cx, midY - tileH * 0.11, tileW * 0.22, tileH * 0.22);
    ctx.strokeStyle = "rgba(217, 152, 42, 0.55)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // 5. Crisp curb highlights on non-connected edges
  ctx.strokeStyle = roadPalette.curbHi;
  ctx.lineWidth = 1.4;
  if (!conn.n) {
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.85, topY + hh * 0.85);
    ctx.lineTo(cx - hw * 0.15, topY + hh * 0.15);
    ctx.stroke();
  }
  if (!conn.e) {
    ctx.beginPath();
    ctx.moveTo(cx + hw * 0.15, topY + hh * 0.15);
    ctx.lineTo(cx + hw * 0.85, topY + hh * 0.85);
    ctx.stroke();
  }
}

export function drawMeadowDecor(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  tileW: number,
  tileH: number,
  seed: number,
  unlocked: boolean,
  islandId: IslandId = "sunlit_main"
) {
  const hash = ((seed * 2654435761) >>> 0) % 100;
  const midY = topY + tileH * 0.5;
  const sc = tileW / 98;

  if (!unlocked) {
    // Lush island-themed wilderness on expansion land!
    if (hash < 34) {
      const bx = cx + ((hash % 7) - 3) * 3.0 * sc;
      const by = midY + ((hash % 5) - 2) * 2.0 * sc;
      ctx.fillStyle = "rgba(38, 66, 40, 0.28)";
      ctx.beginPath();
      ctx.ellipse(bx, by + 2.2 * sc, 6.2 * sc, 3.0 * sc, 0, 0, Math.PI * 2);
      ctx.fill();

      if (islandId === "sakura_onsen") {
        // Blooming pink sakura shrub + mossy zen boulder
        const isRock = hash % 3 === 0;
        if (isRock) {
          ctx.fillStyle = "#8C888E";
          ctx.beginPath();
          ctx.ellipse(bx, by - 1 * sc, 5.2 * sc, 3.4 * sc, -0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#A9A4AA";
          ctx.beginPath();
          ctx.ellipse(bx - 1 * sc, by - 2.2 * sc, 3.0 * sc, 1.8 * sc, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "#F49EC4";
          ctx.beginPath();
          ctx.arc(bx - 2.4 * sc, by - 0.5 * sc, 3.8 * sc, 0, Math.PI * 2);
          ctx.arc(bx + 2.4 * sc, by, 3.5 * sc, 0, Math.PI * 2);
          ctx.arc(bx, by - 2.8 * sc, 4.2 * sc, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#FDE2EE";
          ctx.beginPath();
          ctx.arc(bx - 0.8 * sc, by - 3.6 * sc, 2.2 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (islandId === "golden_harbor") {
        // Sunlit Mediterranean olive/citrus bush with tiny golden oranges
        ctx.fillStyle = "#6B8E4E";
        ctx.beginPath();
        ctx.arc(bx - 2.4 * sc, by - 0.5 * sc, 3.8 * sc, 0, Math.PI * 2);
        ctx.arc(bx + 2.4 * sc, by, 3.5 * sc, 0, Math.PI * 2);
        ctx.arc(bx, by - 2.6 * sc, 4.1 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#89AE5E";
        ctx.beginPath();
        ctx.arc(bx - 0.8 * sc, by - 3.4 * sc, 2.2 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#F59E0B";
        ctx.beginPath();
        ctx.arc(bx + 1.5 * sc, by - 1.5 * sc, 1.15 * sc, 0, Math.PI * 2);
        ctx.arc(bx - 1.4 * sc, by - 0.6 * sc, 1.05 * sc, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Coastal sunlit emerald bush + tiny white flower dots
        ctx.fillStyle = "#5A9B57";
        ctx.beginPath();
        ctx.arc(bx - 2.2 * sc, by - 0.5 * sc, 3.8 * sc, 0, Math.PI * 2);
        ctx.arc(bx + 2.2 * sc, by, 3.4 * sc, 0, Math.PI * 2);
        ctx.arc(bx, by - 2.5 * sc, 4.0 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#85C576";
        ctx.beginPath();
        ctx.arc(bx - 0.8 * sc, by - 3.2 * sc, 2.2 * sc, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  // Unlocked buildable lawn: island-themed delicate micro-details!
  if (islandId === "sakura_onsen") {
    if (hash < 42) {
      // Scattered fallen sakura petals resting on Kyoto moss
      const px = cx + ((hash % 9) - 4) * 3.4 * sc;
      const py = midY + ((hash % 5) - 2) * 2.2 * sc;
      ctx.fillStyle = hash % 2 === 0 ? "rgba(251, 182, 206, 0.9)" : "rgba(253, 224, 238, 0.92)";
      ctx.beginPath();
      ctx.ellipse(px, py, 2.1 * sc, 1.2 * sc, hash, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hash > 88) {
      // Tiny glowing miniature Japanese stone lantern (石灯笼)
      const lx = cx + ((hash % 5) - 2) * 3 * sc;
      const ly = midY + 1 * sc;
      ctx.fillStyle = "#8E8B92";
      ctx.fillRect(lx - 1.5 * sc, ly - 5 * sc, 3 * sc, 5 * sc);
      ctx.fillStyle = "#FEF08A";
      ctx.fillRect(lx - 1.1 * sc, ly - 6.5 * sc, 2.2 * sc, 1.8 * sc);
      ctx.fillStyle = "#706D75";
      ctx.beginPath();
      ctx.moveTo(lx - 3.2 * sc, ly - 6.5 * sc);
      ctx.lineTo(lx, ly - 8.8 * sc);
      ctx.lineTo(lx + 3.2 * sc, ly - 6.5 * sc);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  if (islandId === "golden_harbor") {
    if (hash < 40) {
      // Golden sunlit grass & warm marigold/lavender specks
      const gx = cx + ((hash % 9) - 4) * 3.6 * sc;
      const gy = midY + ((hash % 5) - 2) * 2.3 * sc;
      ctx.fillStyle = hash % 2 === 0 ? "#FBBF24" : "#C084FC";
      ctx.beginPath();
      ctx.arc(gx, gy, 1.55 * sc, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hash > 86) {
      // Tiny warm Mediterranean stepping pebble cluster
      const sx = cx + ((hash % 7) - 3) * 3.5 * sc;
      const sy = midY + ((hash % 3) - 1) * 2.5 * sc;
      ctx.fillStyle = "rgba(244, 226, 195, 0.72)";
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2.6 * sc, 1.5 * sc, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Sunlit Main Island: crisp grass tufts & sunlit daisies
  if (hash < 45) {
    const gx = cx + ((hash % 9) - 4) * 3.6 * sc;
    const gy = midY + ((hash % 5) - 2) * 2.4 * sc;
    ctx.strokeStyle = "rgba(68, 130, 62, 0.55)";
    ctx.lineWidth = Math.max(1, 1.1 * sc);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 2 * sc, gy - 3.6 * sc);
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 1.8 * sc, gy - 3.2 * sc);
    ctx.stroke();
  }
  if (hash > 74) {
    const fx = cx + ((hash % 7) - 3) * 4 * sc;
    const fy = midY + ((hash % 3) - 1) * 3 * sc;
    ctx.fillStyle = hash % 2 === 0 ? "#FFFBEB" : "#FDE68A";
    ctx.beginPath();
    ctx.arc(fx, fy, 1.65 * sc, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPerimeterTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  variant: "oak" | "cypress" | "sakura" | "bamboo" | "citrus",
  t: number
) {
  const sway = Math.sin(t * 1.8 + x * 0.03) * 1.4 * scale;
  ctx.save();
  // Soft shadow on rim
  ctx.fillStyle = "rgba(38, 66, 40, 0.24)";
  ctx.beginPath();
  ctx.ellipse(x + 2 * scale, y + 1.5 * scale, 9 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (variant === "bamboo") {
    // Graceful swaying Kyoto emerald bamboo grove (3 stalks)
    for (const [dx, h] of [
      [-3.5, 24],
      [0.5, 29],
      [4.2, 21],
    ]) {
      ctx.strokeStyle = "#4D9A5E";
      ctx.lineWidth = 2.0 * scale;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + dx * scale, y);
      ctx.quadraticCurveTo(
        x + dx * scale + sway * 0.6,
        y - h * 0.55 * scale,
        x + dx * scale + sway * 1.2,
        y - h * scale
      );
      ctx.stroke();

      // Delicate bamboo leaf clusters
      ctx.fillStyle = "#76C47B";
      ctx.beginPath();
      ctx.ellipse(
        x + dx * scale + sway * 1.1 + 3 * scale,
        y - (h - 2) * scale,
        4.2 * scale,
        1.6 * scale,
        -0.4,
        0,
        Math.PI * 2
      );
      ctx.ellipse(
        x + dx * scale + sway * 1.1 - 3 * scale,
        y - (h - 5) * scale,
        3.8 * scale,
        1.5 * scale,
        0.5,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Trunk
  ctx.strokeStyle = "#6F4E37";
  ctx.lineWidth = 2.8 * scale;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + sway * 0.25, y - 9 * scale);
  ctx.stroke();

  if (variant === "cypress") {
    ctx.fillStyle = "#3E7B52";
    ctx.beginPath();
    ctx.moveTo(x + sway, y - 27 * scale);
    ctx.quadraticCurveTo(x + 8 * scale + sway * 0.4, y - 14 * scale, x + 5 * scale, y - 6 * scale);
    ctx.lineTo(x - 5 * scale, y - 6 * scale);
    ctx.quadraticCurveTo(x - 8 * scale + sway * 0.4, y - 14 * scale, x + sway, y - 27 * scale);
    ctx.fill();
    ctx.fillStyle = "#569A68";
    ctx.beginPath();
    ctx.ellipse(x - 1.2 * scale + sway * 0.5, y - 16 * scale, 3 * scale, 7 * scale, -0.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const baseCol =
      variant === "sakura"
        ? "#F49EC4"
        : variant === "citrus"
        ? "#5C8E47"
        : "#4E9456";
    const midCol =
      variant === "sakura"
        ? "#FBC3DC"
        : variant === "citrus"
        ? "#78AC58"
        : "#6BB56B";
    const hiCol =
      variant === "sakura"
        ? "#FFF0F6"
        : variant === "citrus"
        ? "#A3CB6E"
        : "#8ED081";

    ctx.fillStyle = baseCol;
    ctx.beginPath();
    ctx.arc(x - 4.8 * scale + sway * 0.7, y - 12 * scale, 6.4 * scale, 0, Math.PI * 2);
    ctx.arc(x + 4.8 * scale + sway * 0.7, y - 12 * scale, 6.0 * scale, 0, Math.PI * 2);
    ctx.arc(x + sway, y - 17 * scale, 7.6 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = midCol;
    ctx.beginPath();
    ctx.arc(x - 1.5 * scale + sway * 0.85, y - 16.5 * scale, 5.8 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hiCol;
    ctx.beginPath();
    ctx.arc(x - 2.6 * scale + sway * 0.9, y - 19 * scale, 3.0 * scale, 0, Math.PI * 2);
    ctx.fill();

    if (variant === "citrus") {
      // Glowing tiny golden oranges / lemons on Golden Harbor trees!
      ctx.fillStyle = "#F59E0B";
      for (const [fx, fy] of [
        [-3.5, -13],
        [3.2, -14],
        [0.5, -18.5],
        [-1.8, -11],
      ]) {
        ctx.beginPath();
        ctx.arc(x + fx * scale + sway * 0.75, y + fy * scale, 1.45 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function drawBuildingFallbackPlinth(
  ctx: CanvasRenderingContext2D,
  kind: TileKind,
  cx: number,
  topY: number,
  tileW: number,
  tileH: number
) {
  drawIsoDiamond(ctx, cx, topY + 2, tileW * 0.92, tileH * 0.92);
  ctx.fillStyle = kind === "park" ? "#CDE4C1" : "#E5DBC6";
  ctx.fill();
  ctx.strokeStyle = "#B9A88E";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

export function drawTownPerson(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shirt: string,
  hair: string,
  carryingBag: boolean,
  walkPhase: number,
  zoom: number,
  bubble?: string
) {
  const sc = Math.max(0.72, Math.min(1.35, zoom));
  const step = Math.sin(walkPhase) * 2.2 * sc;
  const bounce = Math.abs(Math.sin(walkPhase)) * -1.9 * sc;

  ctx.save();
  // Soft sunlit contact shadow
  ctx.fillStyle = "rgba(38, 30, 22, 0.3)";
  ctx.beginPath();
  ctx.ellipse(x, y + 1.5 * sc, 5.2 * sc, 2.5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.strokeStyle = "#3E4A59";
  ctx.lineWidth = 2.1 * sc;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 1.6 * sc, y - 4.5 * sc + bounce);
  ctx.lineTo(x - 2.0 * sc - step, y + 0.8 * sc);
  ctx.moveTo(x + 1.6 * sc, y - 4.5 * sc + bounce);
  ctx.lineTo(x + 2.0 * sc + step, y + 0.8 * sc);
  ctx.stroke();

  // Coat / dress
  ctx.fillStyle = shirt;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.05 * sc;
  ctx.beginPath();
  ctx.roundRect(
    x - 3.9 * sc,
    y - 12.6 * sc + bounce,
    7.8 * sc,
    8.6 * sc,
    2.8 * sc
  );
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = "#FBE0C6";
  ctx.beginPath();
  ctx.arc(x, y - 16.4 * sc + bounce, 4.1 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(x, y - 17.4 * sc + bounce, 4.0 * sc, Math.PI * 0.92, Math.PI * 2.08);
  ctx.fill();

  // Kraft paper shopping bag
  if (carryingBag) {
    ctx.fillStyle = "#D99B4E";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85 * sc;
    ctx.fillRect(x + 4.1 * sc, y - 8.8 * sc + bounce, 4.3 * sc, 5.0 * sc);
    ctx.strokeRect(x + 4.1 * sc, y - 8.8 * sc + bounce, 4.3 * sc, 5.0 * sc);
  }

  // Subtle, refined translucent warm-ivory whisper bubble (no heavy dark outline)
  if (bubble) {
    ctx.font = `500 ${Math.round(9.5 * sc)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    const tw = ctx.measureText(bubble).width + 12 * sc;
    const bh = 16 * sc;
    const by = y - 35 * sc + bounce;
    ctx.shadowColor = "rgba(24, 20, 14, 0.16)";
    ctx.shadowBlur = 6 * sc;
    ctx.shadowOffsetY = 2 * sc;
    ctx.fillStyle = "rgba(255, 252, 246, 0.9)";
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, by, tw, bh, 8 * sc);
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.fillStyle = "#3F3226";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(bubble, x, by + bh / 2 + 0.3);
  }
  ctx.restore();
}
