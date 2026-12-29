import type { IslandId, TileKind } from "./game-config";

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
  islandId: IslandId
) {
  const even = (r + c) % 2 === 0;
  drawIsoDiamond(ctx, cx, topY, tileW, tileH);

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
