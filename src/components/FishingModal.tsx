"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpCircle,
  BookOpen,
  Clock,
  Coins,
  Crosshair,
  Fish,
  Lock,
  Ship,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import {
  FISH_GRADE_META,
  FISH_SPECIES,
  FISHING_BOAT_LEVELS,
  FISHING_GROUNDS,
  getFishingGroundGradeOdds,
  getFishingVoyageDurationMs,
  pickWeightedFish,
  type FishGrade,
  type FishingGroundId,
  type FishSpeciesSpec,
} from "@/lib/game-config";
import type { TownDTO } from "./types";
import { sfx } from "@/lib/sfx";

interface SwimFish {
  id: number;
  species: FishSpeciesSpec;
  x: number;
  y: number;
  vx: number;
  widthPx: number;
  wigglePhase: number;
  caught: boolean;
}

interface NetCast {
  x: number;
  y: number;
  targetY: number;
  phase: "dropping" | "reeling";
  caughtSpecies: FishSpeciesSpec[];
}

interface SeaParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: "bubble" | "splash" | "spark";
}

interface SeaFloatPop {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  grade: FishGrade;
  score: number;
  color: string;
}

const GRADE_ORDER: FishGrade[] = ["S", "A", "B", "C", "D"];
const GRADE_BAR_COLOR: Record<FishGrade, string> = {
  D: "#94A3B8",
  C: "#38BDF8",
  B: "#34D399",
  A: "#C084FC",
  S: "#FACC15",
};

export function FishingModal({
  town,
  busy = false,
  onDispatch,
  onClaim,
  onUpgradeBoat,
  onClose,
}: {
  town: TownDTO;
  busy?: boolean;
  onDispatch: (groundId: FishingGroundId) => void;
  onClaim: (skillBonusPct: number) => void;
  onUpgradeBoat: () => void;
  onClose: () => void;
}) {
  const fishing = town.fishing;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showEncyclopedia, setShowEncyclopedia] = useState(false);
  const [bookFilter, setBookFilter] = useState<"全部" | FishGrade>("全部");
  const [showReceipt, setShowReceipt] = useState(false);
  const [skillBonusPct, setSkillBonusPct] = useState(0);
  const [scoopedScore, setScoopedScore] = useState(0);
  const [scoopedCount, setScoopedCount] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const oceanImgRef = useRef<HTMLImageElement | null>(null);
  const boatImgRef = useRef<HTMLImageElement | null>(null);
  const fishImgsRef = useRef<Record<string, HTMLImageElement>>({});
  const boatXRef = useRef(0.5);
  const boatTargetXRef = useRef(0.5);
  const boatFacingRef = useRef<1 | -1>(1);
  const fishRef = useRef<SwimFish[]>([]);
  const fishIdRef = useRef(1);
  const netRef = useRef<NetCast | null>(null);
  const particlesRef = useRef<SeaParticle[]>([]);
  const popsRef = useRef<SeaFloatPop[]>([]);
  const lastClaimedAtRef = useRef<number>(fishing.lastCatch?.claimedAt || 0);
  const activeVoyageRef = useRef(fishing.activeVoyage);
  const boatLevelRef = useRef(fishing.boatLevel || 1);

  useEffect(() => {
    activeVoyageRef.current = fishing.activeVoyage;
    boatLevelRef.current = fishing.boatLevel || 1;
  }, [fishing.activeVoyage, fishing.boatLevel]);

  useEffect(() => {
    const claimedAt = fishing.lastCatch?.claimedAt || 0;
    if (claimedAt > lastClaimedAtRef.current) {
      lastClaimedAtRef.current = claimedAt;
      setShowReceipt(true);
      setSkillBonusPct(0);
      setScoopedScore(0);
      setScoopedCount(0);
    }
  }, [fishing.lastCatch?.claimedAt]);

  useEffect(() => {
    if (!fishing.activeVoyage) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 300);
    return () => window.clearInterval(timer);
  }, [fishing.activeVoyage]);

  // Preload AAA ocean backdrop, 3D fishing trawler, and ALL 24 real marine specimen PNGs!
  useEffect(() => {
    const bg = new Image();
    bg.src = "./town/fishing-ocean-scene.jpg";
    bg.onload = () => {
      oceanImgRef.current = bg;
    };
    const boat = new Image();
    boat.src = "./town/fishing-trawler.png";
    boat.onload = () => {
      boatImgRef.current = boat;
    };
    for (const sp of FISH_SPECIES) {
      const im = new Image();
      im.src = `./town/fish/${sp.id}.png`;
      im.onload = () => {
        fishImgsRef.current[sp.id] = im;
      };
    }
  }, []);

  const triggerNetCast = (targetDepthFrac?: number) => {
    if (!activeVoyageRef.current || netRef.current) return;
    sfx.click();
    const bx = boatXRef.current;
    netRef.current = {
      x: bx,
      y: 0.44,
      targetY: targetDepthFrac
        ? Math.max(0.56, Math.min(0.89, targetDepthFrac))
        : 0.84,
      phase: "dropping",
      caughtSpecies: [],
    };
    for (let i = 0; i < 14; i++) {
      particlesRef.current.push({
        x: bx,
        y: 0.44,
        vx: (Math.random() - 0.5) * 0.008,
        vy: -0.003 - Math.random() * 0.005,
        size: 2.2 + Math.random() * 3.0,
        life: 0,
        maxLife: 24 + Math.random() * 14,
        color: "#E0F2FE",
        kind: "splash",
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (!activeVoyageRef.current) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        boatTargetXRef.current = Math.max(0.14, boatTargetXRef.current - 0.09);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        boatTargetXRef.current = Math.min(0.86, boatTargetXRef.current + 0.09);
      } else if (e.key === " ") {
        e.preventDefault();
        triggerNetCast();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let rafId = 0;
    let t = 0;

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const spawnFish = (randomX = false): SwimFish => {
      const groundId = activeVoyageRef.current?.groundId || "nearshore";
      const picked = pickWeightedFish(groundId, boatLevelRef.current);
      const dir = Math.random() < 0.5 ? 1 : -1;
      const isBottom =
        picked.bodyShape === "crab" || picked.bodyShape === "shell";
      const baseSpeed = isBottom
        ? 0.00045
        : picked.grade === "S"
        ? 0.0021
        : picked.grade === "A"
        ? 0.0016
        : picked.grade === "B"
        ? 0.00135
        : 0.00105;
      const depthMin = isBottom
        ? 0.78
        : picked.grade === "S"
        ? 0.68
        : picked.grade === "A"
        ? 0.62
        : picked.grade === "B"
        ? 0.56
        : 0.5;
      const depthMax = isBottom
        ? 0.89
        : picked.grade === "S"
        ? 0.86
        : picked.grade === "A"
        ? 0.83
        : 0.77;
      const widthByGrade: Record<FishGrade, number> = {
        D: 64,
        C: 78,
        B: 92,
        A: 108,
        S: 146,
      };
      return {
        id: fishIdRef.current++,
        species: picked,
        x: randomX ? 0.08 + Math.random() * 0.84 : dir === 1 ? -0.1 : 1.1,
        y: depthMin + Math.random() * (depthMax - depthMin),
        vx: dir * (baseSpeed + Math.random() * 0.0004),
        widthPx: widthByGrade[picked.grade],
        wigglePhase: Math.random() * Math.PI * 2,
        caught: false,
      };
    };

    fishRef.current = Array.from({ length: 12 }, () => spawnFish(true));

    // Render REAL photorealistic marine specimen PNG swimming naturally through underwater light!
    const drawRealFishSprite = (f: SwimFish, px: number, py: number) => {
      const sp = f.species;
      const img = fishImgsRef.current[sp.id];
      const dir = f.vx >= 0 ? 1 : -1;
      const sway = Math.sin(t * 4.5 + f.wigglePhase);
      const tilt = sway * 0.055;
      const stretchX = 1 + sway * 0.028;

      ctx.save();
      ctx.translate(px, py);

      // Pure visual rarity shimmer ONLY on A & S treasures (zero floating text clutter!)
      if (sp.grade === "S" || sp.grade === "A") {
        const meta = FISH_GRADE_META[sp.grade];
        const rad = f.widthPx * (sp.grade === "S" ? 0.66 : 0.56);
        const aura = ctx.createRadialGradient(0, 0, rad * 0.12, 0, 0, rad);
        aura.addColorStop(0, meta.glow);
        aura.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      if (img && img.complete && img.naturalWidth > 0) {
        const maxW = f.widthPx;
        const maxH = f.widthPx * 0.56;
        const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const depthAlpha = Math.max(0.76, Math.min(0.96, 1.05 - (f.y - 0.5) * 0.45));
        ctx.save();
        ctx.globalAlpha = depthAlpha;
        ctx.rotate(tilt);
        ctx.scale(dir * stretchX, 1);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();
      }

      ctx.restore();
    };

    const render = () => {
      t += 0.016;
      const isVoyaging = Boolean(activeVoyageRef.current);

      const bg = oceanImgRef.current;
      if (bg && bg.complete && bg.naturalWidth > 0) {
        const bleed = 1.04 + Math.sin(t * 0.25) * 0.008;
        const imgAspect = bg.naturalWidth / bg.naturalHeight;
        const viewAspect = w / h;
        let dw = w * bleed;
        let dh = h * bleed;
        if (viewAspect > imgAspect) dh = dw / imgAspect;
        else dw = dh * imgAspect;
        const paraX = (0.5 - boatXRef.current) * 26;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bg, (w - dw) * 0.5 + paraX, (h - dh) * 0.5, dw, dh);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#38BDF8");
        g.addColorStop(0.42, "#0E7490");
        g.addColorStop(1, "#041C32");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      // Soft atmospheric scrim for icon legibility
      const topFade = ctx.createLinearGradient(0, 0, 0, h * 0.16);
      topFade.addColorStop(0, "rgba(4, 18, 34, 0.52)");
      topFade.addColorStop(1, "rgba(4, 18, 34, 0)");
      ctx.fillStyle = topFade;
      ctx.fillRect(0, 0, w, h * 0.16);

      const botFade = ctx.createLinearGradient(0, h * 0.72, 0, h);
      botFade.addColorStop(0, "rgba(3, 14, 26, 0)");
      botFade.addColorStop(1, "rgba(3, 14, 26, 0.8)");
      ctx.fillStyle = botFade;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      const dx = boatTargetXRef.current - boatXRef.current;
      if (Math.abs(dx) > 0.002) {
        boatFacingRef.current = dx > 0 ? 1 : -1;
        boatXRef.current += dx * 0.085;
      }
      const waterY = h * 0.435;
      const bx = boatXRef.current * w;
      const swellBob = Math.sin(t * 2.1 + boatXRef.current * 4) * 5.2;
      const swellPitch = Math.sin(t * 1.7) * 0.036 + dx * 0.3;

      if (isVoyaging) {
        for (let si = 0; si < 3; si++) {
          const p = (t * 0.45 + si * 0.33) % 1;
          const rad = 26 + p * Math.min(w, h) * 0.42;
          ctx.save();
          ctx.strokeStyle = `rgba(125, 211, 252, ${(1 - p) * 0.32})`;
          ctx.lineWidth = 1.6 - p * 0.8;
          ctx.beginPath();
          ctx.arc(bx, waterY + 14, rad, 0.14 * Math.PI, 0.86 * Math.PI);
          ctx.stroke();
          ctx.restore();
        }
      }

      const desiredFish = isVoyaging ? 13 : 9;
      while (fishRef.current.length < desiredFish) {
        fishRef.current.push(spawnFish(false));
      }
      const nextFish: SwimFish[] = [];
      for (const f of fishRef.current) {
        if (f.caught) continue;
        f.x += f.vx * (isVoyaging ? 1.12 : 0.65);
        f.y += Math.sin(t * 1.6 + f.wigglePhase) * 0.00028;
        if (f.x < -0.14 || f.x > 1.14) continue;
        drawRealFishSprite(f, f.x * w, f.y * h);
        nextFish.push(f);
      }
      fishRef.current = nextFish;

      if (Math.random() < 0.22) {
        particlesRef.current.push({
          x: 0.08 + Math.random() * 0.84,
          y: 0.94,
          vx: (Math.random() - 0.5) * 0.0005,
          vy: -0.0018 - Math.random() * 0.0016,
          size: 1.6 + Math.random() * 2.4,
          life: 0,
          maxLife: 110 + Math.random() * 60,
          color: "rgba(224, 242, 254, 0.42)",
          kind: "bubble",
        });
      }

      // Weighted trawling net hauling REAL fish sprites!
      const net = netRef.current;
      if (net) {
        const netScreenX = net.x * w;
        const netScreenY = net.y * h;

        if (net.phase === "dropping") {
          net.y += 0.011;
          if (Math.random() < 0.6) {
            particlesRef.current.push({
              x: net.x + (Math.random() - 0.5) * 0.025,
              y: net.y,
              vx: (Math.random() - 0.5) * 0.001,
              vy: -0.0024,
              size: 2.0 + Math.random() * 2.2,
              life: 0,
              maxLife: 34,
              color: "rgba(186, 230, 253, 0.68)",
              kind: "bubble",
            });
          }
          for (const f of fishRef.current) {
            if (f.caught) continue;
            const distPx = Math.hypot((f.x - net.x) * w, (f.y - net.y) * h);
            if (distPx <= 48 + f.widthPx * 0.34) {
              f.caught = true;
              net.caughtSpecies.push(f.species);
              sfx.coin();
              const addBonus =
                f.species.grade === "S"
                  ? 20
                  : f.species.grade === "A"
                  ? 14
                  : f.species.grade === "B"
                  ? 10
                  : f.species.grade === "C"
                  ? 7
                  : 4;
              setScoopedCount((c) => c + 1);
              setScoopedScore((sc) => sc + f.species.score);
              setSkillBonusPct((prev) => Math.min(50, prev + addBonus));
              popsRef.current.push({
                x: f.x * w,
                y: f.y * h - 10,
                vy: -0.85,
                life: 0,
                maxLife: 68,
                grade: f.species.grade,
                score: f.species.score,
                color: GRADE_BAR_COLOR[f.species.grade],
              });
              for (let k = 0; k < 14; k++) {
                const ang = (Math.PI * 2 * k) / 14;
                particlesRef.current.push({
                  x: f.x,
                  y: f.y,
                  vx: Math.cos(ang) * 0.0042,
                  vy: Math.sin(ang) * 0.0055,
                  size: 2.6,
                  life: 0,
                  maxLife: 30,
                  color: GRADE_BAR_COLOR[f.species.grade],
                  kind: "spark",
                });
              }
            }
          }
          if (net.y >= net.targetY || net.caughtSpecies.length >= 3) {
            net.phase = "reeling";
          }
        } else {
          net.y -= 0.014;
          net.x += (boatXRef.current - net.x) * 0.14;
          if (net.y <= 0.44) {
            netRef.current = null;
          }
        }

        ctx.save();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.72)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bx - 18 * boatFacingRef.current, waterY - 12 + swellBob);
        ctx.lineTo(netScreenX - 28, netScreenY);
        ctx.moveTo(bx + 6 * boatFacingRef.current, waterY - 12 + swellBob);
        ctx.lineTo(netScreenX + 28, netScreenY);
        ctx.stroke();

        const netR = net.phase === "dropping" ? 36 : 28;
        ctx.fillStyle = "rgba(14, 165, 233, 0.18)";
        ctx.strokeStyle = "rgba(224, 242, 254, 0.9)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(netScreenX, netScreenY, netR, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Draw mini REAL fish photos inside the net while reeling up!
        net.caughtSpecies.forEach((csp, ci) => {
          const cim = fishImgsRef.current[csp.id];
          if (cim && cim.complete && cim.naturalWidth > 0) {
            const cw = 42;
            const ch = cw * (cim.naturalHeight / cim.naturalWidth);
            ctx.drawImage(
              cim,
              netScreenX - cw * 0.5 + (ci - (net.caughtSpecies.length - 1) * 0.5) * 14,
              netScreenY + 4,
              cw,
              ch
            );
          }
        });
        ctx.restore();
      }

      // Hero 3D Fishing Trawler riding the photographic waves
      const boatImg = boatImgRef.current;
      const boatW = Math.min(256, Math.max(170, w * 0.195));
      if (boatImg && boatImg.complete && boatImg.naturalWidth > 0) {
        const boatH = boatW * (boatImg.naturalHeight / boatImg.naturalWidth);
        ctx.save();
        ctx.translate(bx, waterY + swellBob - boatH * 0.2);
        ctx.rotate(swellPitch);
        ctx.scale(boatFacingRef.current, 1);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(boatImg, -boatW * 0.5, -boatH * 0.5, boatW, boatH);
        ctx.restore();
      }

      // Local hull foam & stern wake
      ctx.save();
      const hullFoam = ctx.createRadialGradient(
        bx,
        waterY + 12 + swellBob * 0.6,
        12,
        bx,
        waterY + 12 + swellBob * 0.6,
        boatW * 0.56
      );
      hullFoam.addColorStop(0, "rgba(224, 247, 255, 0.34)");
      hullFoam.addColorStop(0.6, "rgba(186, 230, 253, 0.14)");
      hullFoam.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = hullFoam;
      ctx.beginPath();
      ctx.ellipse(bx, waterY + 12 + swellBob * 0.6, boatW * 0.54, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let wi = 0; wi < 3; wi++) {
        const p = (t * 0.9 + wi * 0.33) % 1;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.5})`;
        ctx.lineWidth = 2.0 - p;
        ctx.beginPath();
        ctx.ellipse(
          bx - boatFacingRef.current * (42 + p * 68),
          waterY + 11 + swellBob * 0.4,
          18 + p * 26,
          3.8 + p * 2.8,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
      ctx.restore();

      // Particles
      const nextP: SeaParticle[] = [];
      for (const p of particlesRef.current) {
        p.life += 1;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx;
        p.y += p.vy;
        if (p.kind === "splash") p.vy += 0.00028;
        ctx.save();
        ctx.globalAlpha = 1 - p.life / p.maxLife;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, Math.max(0.8, p.size), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        nextP.push(p);
      }
      particlesRef.current = nextP;

      // Minimal crisp score-pop on catch (grade pill + +score only)
      const nextPops: SeaFloatPop[] = [];
      for (const fp of popsRef.current) {
        fp.life += 1;
        if (fp.life >= fp.maxLife) continue;
        fp.y += fp.vy;
        const alpha = Math.min(1, (1 - fp.life / fp.maxLife) * 1.4);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = "center";
        ctx.shadowColor = "rgba(4, 18, 34, 0.9)";
        ctx.shadowBlur = 8;
        ctx.font = "800 15px ui-monospace, SFMono-Regular, monospace";
        ctx.fillStyle = fp.color;
        ctx.fillText(`${fp.grade}  +${fp.score}`, fp.x, fp.y);
        ctx.restore();
        nextPops.push(fp);
      }
      popsRef.current = nextPops;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const boatIdx = Math.max(
    0,
    Math.min(FISHING_BOAT_LEVELS.length - 1, (fishing.boatLevel || 1) - 1)
  );
  const boatSpec = FISHING_BOAT_LEVELS[boatIdx];
  const nextBoat =
    boatIdx + 1 < FISHING_BOAT_LEVELS.length
      ? FISHING_BOAT_LEVELS[boatIdx + 1]
      : null;

  const voy = fishing.activeVoyage;
  const voyRemainMs = voy ? Math.max(0, voy.endsAt - nowMs) : 0;
  const voyTotalMs = voy ? Math.max(1000, voy.endsAt - voy.startedAt) : 1000;
  const voyPct = voy
    ? Math.min(100, Math.round(((voyTotalMs - voyRemainMs) / voyTotalMs) * 100))
    : 0;
  const allowEarlyClaim = Boolean(
    voy && skillBonusPct >= 30 && nowMs - voy.startedAt >= 5000
  );
  const voyReady = Boolean(voy && (voyRemainMs <= 0 || allowEarlyClaim));
  const freshActive = fishing.freshSupplyUntilDay >= town.day;
  const discoveredSet = new Set(fishing.discoveredSpecies || []);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!voy) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / Math.max(1, rect.width);
    boatTargetXRef.current = Math.max(0.14, Math.min(0.86, fx));
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!voy || showEncyclopedia || showReceipt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const fy = (e.clientY - rect.top) / Math.max(1, rect.height);
    boatTargetXRef.current = Math.max(0.14, Math.min(0.86, fx));
    if (fy >= 0.4) {
      boatXRef.current =
        boatXRef.current + (boatTargetXRef.current - boatXRef.current) * 0.45;
      triggerNetCast(fy);
    }
  };

  const filteredSpecies = FISH_SPECIES.filter(
    (s) => bookFilter === "全部" || s.grade === bookFilter
  ).sort(
    (a, b) =>
      GRADE_ORDER.indexOf(a.grade) - GRADE_ORDER.indexOf(b.grade) ||
      b.score - a.score
  );

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#041828] select-none">
      <canvas
        ref={canvasRef}
        onPointerMove={handleCanvasPointerMove}
        onPointerDown={handleCanvasPointerDown}
        className={`block h-full w-full ${voy ? "cursor-crosshair" : "cursor-default"}`}
      />

      {/* TOP ICON-FIRST MINIMALIST BAR (ZERO VERBOSE TEXT!) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-center justify-between px-6 py-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-4 text-xs font-semibold text-white [text-shadow:0_2px_8px_rgba(3,16,30,0.85)]">
          <span className="flex items-center gap-1.5 text-amber-200" title={boatSpec.name}>
            <Ship className="h-4 w-4 text-sky-200" />
            <span className="font-mono">Lv.{boatSpec.level}</span>
          </span>
          <span className="h-3 w-px bg-white/25" />
          <span className="flex items-center gap-1 font-mono text-sm text-emerald-300">
            <Coins className="h-3.5 w-3.5" />
            {town.cash.toLocaleString()}
          </span>
          <span className="h-3 w-px bg-white/25" />
          <span className="flex items-center gap-1 font-mono text-amber-200" title="渔获总积分">
            <Trophy className="h-3.5 w-3.5" />
            {(fishing.totalScore || 0).toLocaleString()}
          </span>
          <span className="hidden items-center gap-1 font-mono text-sky-200 sm:flex" title="产值倍率">
            <Sparkles className="h-3.5 w-3.5" />
            ×{boatSpec.yieldMult.toFixed(1)}
          </span>
          {freshActive && (
            <span className="flex items-center gap-1 font-mono text-emerald-300" title="全岛餐饮鲜鱼直供 +15%">
              <Fish className="h-3.5 w-3.5" />
              +15%
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-5 text-xs font-semibold text-white [text-shadow:0_2px_8px_rgba(3,16,30,0.9)]">
          {nextBoat && (
            <button
              disabled={busy || town.cash < nextBoat.upgradeCost}
              onClick={() => {
                sfx.build();
                onUpgradeBoat();
              }}
              title={`改装至 Lv.${nextBoat.level} ${nextBoat.name}`}
              className="flex items-center gap-1 font-mono text-amber-200 transition hover:scale-105 disabled:opacity-40"
            >
              <ArrowUpCircle className="h-4 w-4" />
              <span>Lv.{nextBoat.level}</span>
              <span className="opacity-80">¥{nextBoat.upgradeCost.toLocaleString()}</span>
            </button>
          )}

          <button
            onClick={() => {
              sfx.click();
              setShowEncyclopedia((v) => !v);
            }}
            title="群岛渔获图鉴"
            className={`flex items-center gap-1.5 font-mono transition hover:scale-105 ${
              showEncyclopedia ? "text-sky-200" : "text-white"
            }`}
          >
            <BookOpen className="h-4 w-4 text-sky-200" />
            <span>
              {discoveredSet.size}/{FISH_SPECIES.length}
            </span>
          </button>

          <button
            onClick={() => {
              sfx.click();
              onClose();
            }}
            title="返回岛屿"
            className="p-1 text-white/85 transition hover:scale-110 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* COMPACT VISUAL VOYAGE GAUGE (ONLY WHILE SAILING) */}
      {voy && (
        <div className="pointer-events-none fixed left-1/2 top-14 z-10 flex -translate-x-1/2 flex-col items-center gap-1.5">
          <div className="flex items-center gap-4 font-mono text-xs font-bold text-white [text-shadow:0_2px_8px_rgba(3,16,30,0.9)]">
            <span className="flex items-center gap-1 text-amber-200">
              <Clock className="h-3.5 w-3.5" />
              {voyReady ? "0s" : `${Math.ceil(voyRemainMs / 1000)}s`}
            </span>
            <span className="flex items-center gap-1 text-sky-200">
              <Fish className="h-3.5 w-3.5" />×{scoopedCount}
            </span>
            <span className="flex items-center gap-1 text-emerald-300">
              <Trophy className="h-3.5 w-3.5" />
              {scoopedScore}
            </span>
            {skillBonusPct > 0 && (
              <span className="text-amber-300">+{skillBonusPct}%</span>
            )}
          </div>
          <div className="h-1.5 w-56 overflow-hidden rounded-full bg-white/20">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                voyReady
                  ? "bg-gradient-to-r from-amber-300 to-emerald-400"
                  : "bg-gradient-to-r from-sky-300 to-cyan-300"
              }`}
              style={{ width: `${voyReady ? 100 : voyPct}%` }}
            />
          </div>
        </div>
      )}

      {/* BOTTOM VISUAL-FIRST SEA GROUND PICKER (REAL FISH THUMBNAILS + COLOR ODDS BAR!) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-10 flex flex-col items-center px-4">
        {voy ? (
          <div className="pointer-events-auto flex items-center gap-6">
            <button
              type="button"
              onClick={() => triggerNetCast()}
              title="下网捕捞（空格）"
              className="group flex items-center gap-2 rounded-full bg-sky-500/85 px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_28px_rgba(14,165,233,0.45)] backdrop-blur-md transition hover:scale-105 active:scale-95"
            >
              <Crosshair className="h-5 w-5 transition group-hover:rotate-45" />
              <span>下网</span>
            </button>

            {voyReady && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  sfx.coin();
                  onClaim(skillBonusPct);
                }}
                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 px-6 py-2.5 text-sm font-bold text-[#261603] shadow-[0_8px_30px_rgba(245,158,11,0.55)] transition hover:scale-105 active:scale-95 disabled:opacity-50"
              >
                <Fish className="h-5 w-5" />
                <span>收网</span>
              </button>
            )}
          </div>
        ) : (
          <div className="pointer-events-auto flex flex-wrap items-end justify-center gap-8 sm:gap-12">
            {FISHING_GROUNDS.map((g) => {
              const unlocked = (fishing.boatLevel || 1) >= g.minBoatLevel;
              const durSec = Math.round(
                getFishingVoyageDurationMs(g.id, fishing.boatLevel || 1) / 1000
              );
              const odds = getFishingGroundGradeOdds(g.id, fishing.boatLevel || 1);
              const canSail = unlocked && !busy && town.cash >= g.costCash;
              return (
                <button
                  key={g.id}
                  type="button"
                  disabled={!canSail}
                  onClick={() => {
                    sfx.cycle();
                    setShowReceipt(false);
                    setSkillBonusPct(0);
                    setScoopedScore(0);
                    setScoopedCount(0);
                    onDispatch(g.id);
                  }}
                  title={odds.map((o) => `${o.grade}:${o.pct}%`).join(" ")}
                  className={`group flex flex-col items-center gap-1.5 px-2 py-1 transition ${
                    canSail
                      ? "hover:-translate-y-1.5 hover:scale-105 active:scale-95"
                      : "opacity-50"
                  }`}
                >
                  {/* 3 REAL Marine Specimen Thumbnails showing what lives in this sea! */}
                  <div className="flex items-center justify-center gap-1.5">
                    {g.previewSpecies.map((sid) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={sid}
                        src={`./town/fish/${sid}.png`}
                        alt=""
                        draggable={false}
                        className={`h-8 w-12 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.55)] transition group-hover:scale-110 ${
                          unlocked ? "" : "brightness-50 grayscale"
                        }`}
                      />
                    ))}
                  </div>

                  {/* Minimal Ground Name + Time/Cost */}
                  <div className="flex items-center gap-2 text-xs font-bold text-white [text-shadow:0_2px_8px_rgba(3,16,30,0.95)]">
                    {!unlocked && <Lock className="h-3.5 w-3.5 text-slate-300" />}
                    <span className="font-display text-sm tracking-wider">
                      {g.name}
                    </span>
                    <span className="font-mono text-[11px] text-sky-200">
                      {durSec}s
                    </span>
                    <span className="font-mono text-[11px] text-amber-200">
                      {unlocked ? `¥${g.costCash}` : `Lv.${g.minBoatLevel}`}
                    </span>
                  </div>

                  {/* Sleek 5-Color Visual Grade Probability Bar (D/C/B/A/S) */}
                  <div className="flex h-1.5 w-40 overflow-hidden rounded-full bg-white/15">
                    {odds.map((o) => (
                      <div
                        key={o.grade}
                        style={{
                          width: `${o.pct}%`,
                          backgroundColor: GRADE_BAR_COLOR[o.grade],
                        }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* IMAGE-FIRST CATCH RECEIPT */}
      {showReceipt && fishing.lastCatch && !voy && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#031424]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl space-y-5 rounded-3xl bg-[#071E34]/90 p-6 text-center text-white shadow-2xl backdrop-blur-xl">
            <div className="flex items-baseline justify-center gap-5">
              <span className="flex items-center gap-1.5 font-mono text-3xl font-bold text-amber-200">
                <Coins className="h-6 w-6" />+
                {fishing.lastCatch.totalValue.toLocaleString()}
              </span>
              <span className="flex items-center gap-1 font-mono text-lg font-semibold text-sky-200">
                <Trophy className="h-4 w-4" />+{fishing.lastCatch.totalScore || 0}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {fishing.lastCatch.items.map((it) => {
                const gMeta = FISH_GRADE_META[it.grade || "D"];
                return (
                  <div
                    key={it.speciesId}
                    className="relative flex flex-col items-center rounded-2xl bg-white/8 p-3"
                  >
                    <span
                      className={`absolute left-2.5 top-2 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${gMeta.badgeBg} ${gMeta.badgeText}`}
                    >
                      {it.grade || "D"}
                    </span>
                    <span className="absolute right-2.5 top-2 font-mono text-[11px] font-bold text-white/80">
                      ×{it.count}
                    </span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`./town/fish/${it.speciesId}.png`}
                      alt={it.name}
                      className="my-2 h-14 w-28 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
                    />
                    <div className="text-xs font-semibold text-white">
                      {it.name}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-amber-200">
                      ¥{it.totalValue} · {(it.score || 10) * it.count}分
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-center gap-6 pt-1">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setShowReceipt(false);
                }}
                className="rounded-full bg-sky-500/90 px-6 py-2 text-xs font-bold text-white transition hover:scale-105"
              >
                继续
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onClose();
                }}
                className="text-xs font-semibold text-white/75 transition hover:text-white"
              >
                返岛
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 24-SPECIES REAL SPECIMEN GALLERY (PURE VISUAL CARDS, ZERO TEXT WALLS!) */}
      {showEncyclopedia && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-[#031424]/60 p-4 backdrop-blur-sm"
          onClick={() => setShowEncyclopedia(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[84vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-[#071E34]/92 p-6 text-white shadow-2xl backdrop-blur-xl"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-3">
                <h3 className="font-display text-lg font-bold tracking-wider">
                  渔获图鉴
                </h3>
                <span className="font-mono text-xs text-sky-200">
                  {discoveredSet.size} / {FISH_SPECIES.length}
                </span>
              </div>
              <div className="flex items-center gap-3.5">
                {(["全部", "S", "A", "B", "C", "D"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setBookFilter(tab)}
                    className={`font-mono text-xs font-bold transition ${
                      bookFilter === tab
                        ? "text-amber-200 underline underline-offset-4"
                        : "text-white/55 hover:text-white"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
                <button
                  onClick={() => setShowEncyclopedia(false)}
                  className="ml-2 p-1 text-white/70 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {filteredSpecies.map((sp) => {
                const seen = discoveredSet.has(sp.id);
                const gMeta = FISH_GRADE_META[sp.grade];
                return (
                  <div
                    key={sp.id}
                    className={`relative flex flex-col items-center rounded-2xl p-3 transition ${
                      seen ? "bg-white/9" : "bg-white/4"
                    }`}
                  >
                    <span
                      className={`absolute left-2.5 top-2 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${gMeta.badgeBg} ${gMeta.badgeText}`}
                    >
                      {sp.grade}
                    </span>
                    <span className="absolute right-2.5 top-2 font-mono text-[10.5px] text-amber-200/90">
                      {sp.score}分
                    </span>
                    {/* Real Marine Specimen Photo (dark mystery silhouette until discovered!) */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`./town/fish/${sp.id}.png`}
                      alt={seen ? sp.name : "?"}
                      draggable={false}
                      className={`my-3 h-14 w-32 object-contain transition ${
                        seen
                          ? "drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
                          : "brightness-0 opacity-25"
                      }`}
                    />
                    <div
                      className={`text-xs font-semibold ${
                        seen ? "text-white" : "text-white/35"
                      }`}
                    >
                      {seen ? sp.name : "???"}
                    </div>
                    <div className="mt-0.5 font-mono text-[10.5px] text-sky-200/80">
                      {seen ? `¥${sp.basePrice}` : gMeta.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
