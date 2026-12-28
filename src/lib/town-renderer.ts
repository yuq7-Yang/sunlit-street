import type { TileKind } from "./game-config";

const INK = "#3A2D22";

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

export function drawRoadTile(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  tileW: number,
  tileH: number,
  conn: { n: boolean; s: boolean; e: boolean; w: boolean }
) {
  const hw = tileW / 2;
  const hh = tileH / 2;
  const midY = topY + hh;

  // 1. Warm limestone sidewalk plinth (matches the 3D buildings' stone bases)
  drawIsoDiamond(ctx, cx, topY, tileW, tileH);
  ctx.fillStyle = "#E7DEC8";
  ctx.fill();

  // Subtle recessed stone curb border
  ctx.strokeStyle = "#C9BBA1";
  ctx.lineWidth = 1;
  ctx.stroke();

  // 2. Inner cobblestone carriageway diamond
  const rw = tileW * 0.72;
  const rh = tileH * 0.72;
  drawIsoDiamond(ctx, cx, topY + (tileH - rh) / 2, rw, rh);
  ctx.fillStyle = "#D8CCB6";
  ctx.fill();

  // 3. Seamless cobblestone connector arms to adjacent roads/station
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
    ctx.fillStyle = "#D8CCB6";
    ctx.fill();
  };

  // Isometric corners of inner diamond
  const pN = { x: cx, y: topY + (tileH - rh) / 2 };
  const pE = { x: cx + rw / 2, y: midY };
  const pS = { x: cx, y: topY + (tileH + rh) / 2 };
  const pW = { x: cx - rw / 2, y: midY };

  // Outer edge midpoints for N(row-1), S(row+1), E(col+1), W(col-1)
  // Row-1 is top-left edge (between N and W)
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
  // Row+1 is bottom-right edge (between S and E)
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
  // Col+1 is top-right edge (between N and E)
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
  // Col-1 is bottom-left edge (between W and S)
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

  // 4. Delicate isometric cobblestone paver grid lines
  ctx.save();
  drawIsoDiamond(ctx, cx, topY + 2, tileW - 4, tileH - 2.3);
  ctx.clip();
  ctx.strokeStyle = "rgba(155, 138, 114, 0.34)";
  ctx.lineWidth = 0.8;
  const steps = 4;
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    // Lines parallel to NE-SW axis
    ctx.beginPath();
    ctx.moveTo(cx - hw * f, topY + hh * f);
    ctx.lineTo(cx + hw * (1 - f), topY + hh * (1 + f));
    ctx.stroke();
    // Lines parallel to NW-SE axis
    ctx.beginPath();
    ctx.moveTo(cx + hw * f, topY + hh * f);
    ctx.lineTo(cx - hw * (1 - f), topY + hh * (1 + f));
    ctx.stroke();
  }
  ctx.restore();

  // 5. Crisp warm curb highlights on non-connected edges
  ctx.strokeStyle = "#F5EFE1";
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
  unlocked: boolean
) {
  const hash = ((seed * 2654435761) >>> 0) % 100;
  const midY = topY + tileH * 0.5;
  const sc = tileW / 98;

  if (!unlocked) {
    // Soft sun-dappled meadow bush or wildflower cluster on expansion land
    if (hash < 24) {
      const bx = cx + ((hash % 7) - 3) * 3.2 * sc;
      const by = midY + ((hash % 5) - 2) * 2.1 * sc;
      ctx.fillStyle = "rgba(67, 118, 63, 0.35)";
      ctx.beginPath();
      ctx.ellipse(bx, by + 2 * sc, 5.5 * sc, 2.8 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6DA663";
      ctx.beginPath();
      ctx.arc(bx - 2.2 * sc, by - 0.5 * sc, 3.6 * sc, 0, Math.PI * 2);
      ctx.arc(bx + 2.2 * sc, by, 3.2 * sc, 0, Math.PI * 2);
      ctx.arc(bx, by - 2.4 * sc, 3.8 * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8BC37A";
      ctx.beginPath();
      ctx.arc(bx - 0.8 * sc, by - 3.2 * sc, 2.1 * sc, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Unlocked buildable lawn: delicate grass tufts & tiny daisies
  if (hash < 45) {
    const gx = cx + ((hash % 9) - 4) * 3.6 * sc;
    const gy = midY + ((hash % 5) - 2) * 2.4 * sc;
    ctx.strokeStyle = "rgba(74, 134, 67, 0.52)";
    ctx.lineWidth = Math.max(1, 1.1 * sc);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 2 * sc, gy - 3.6 * sc);
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 1.8 * sc, gy - 3.2 * sc);
    ctx.stroke();
  }
  if (hash > 76) {
    const fx = cx + ((hash % 7) - 3) * 4 * sc;
    const fy = midY + ((hash % 3) - 1) * 3 * sc;
    ctx.fillStyle = hash % 2 === 0 ? "#FFFBEB" : "#FDE68A";
    ctx.beginPath();
    ctx.arc(fx, fy, 1.6 * sc, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPerimeterTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  variant: "oak" | "cypress" | "sakura",
  t: number
) {
  const sway = Math.sin(t * 1.8 + x * 0.03) * 1.4 * scale;
  ctx.save();
  // Soft shadow on rim
  ctx.fillStyle = "rgba(38, 66, 40, 0.24)";
  ctx.beginPath();
  ctx.ellipse(x + 2 * scale, y + 1.5 * scale, 9 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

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
    const baseCol = variant === "sakura" ? "#F49EC4" : "#4E9456";
    const midCol = variant === "sakura" ? "#FBC3DC" : "#6BB56B";
    const hiCol = variant === "sakura" ? "#FFF0F6" : "#8ED081";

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

  // Subtle warm paper speech bubble
  if (bubble) {
    ctx.font = `700 ${Math.round(9.5 * sc)}px ui-sans-serif, system-ui, sans-serif`;
    const tw = ctx.measureText(bubble).width + 10 * sc;
    const bh = 14.5 * sc;
    ctx.fillStyle = "rgba(255, 251, 242, 0.96)";
    ctx.strokeStyle = "#8A7155";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, y - 35 * sc + bounce, tw, bh, 7 * sc);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#3A2D22";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(bubble, x, y - 35 * sc + bh / 2 + bounce);
  }
  ctx.restore();
}
