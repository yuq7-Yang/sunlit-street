"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Anchor,
  ArrowUpCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Crosshair,
  Fish,
  Lock,
  Ship,
  Sparkles,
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
  size: number;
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

interface SeaFloatText {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  subtext?: string;
  color: string;
}

const GRADE_ORDER: FishGrade[] = ["S", "A", "B", "C", "D"];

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
  const boatXRef = useRef(0.5);
  const boatTargetXRef = useRef(0.5);
  const boatFacingRef = useRef<1 | -1>(1);
  const fishRef = useRef<SwimFish[]>([]);
  const fishIdRef = useRef(1);
  const netRef = useRef<NetCast | null>(null);
  const particlesRef = useRef<SeaParticle[]>([]);
  const floatTextsRef = useRef<SeaFloatText[]>([]);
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
        : 0.83,
      phase: "dropping",
      caughtSpecies: [],
    };
    for (let i = 0; i < 14; i++) {
      particlesRef.current.push({
        x: bx,
        y: 0.44,
        vx: (Math.random() - 0.5) * 0.008,
        vy: -0.003 - Math.random() * 0.005,
        size: 2.2 + Math.random() * 3.2,
        life: 0,
        maxLife: 26 + Math.random() * 14,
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
      const isBottomDweller =
        picked.bodyShape === "crab" || picked.bodyShape === "shell";
      const baseSpeed = isBottomDweller
        ? 0.00055
        : picked.grade === "S"
        ? 0.0023
        : picked.grade === "A"
        ? 0.0018
        : picked.grade === "B"
        ? 0.00155
        : 0.0012;
      const depthMin = isBottomDweller
        ? 0.8
        : picked.grade === "S"
        ? 0.72
        : picked.grade === "A"
        ? 0.66
        : picked.grade === "B"
        ? 0.6
        : 0.52;
      const depthMax = isBottomDweller
        ? 0.9
        : picked.grade === "S"
        ? 0.87
        : picked.grade === "A"
        ? 0.84
        : 0.77;
      const sizeByGrade: Record<FishGrade, number> = {
        D: 12,
        C: 15,
        B: 18,
        A: 21,
        S: 27,
      };
      return {
        id: fishIdRef.current++,
        species: picked,
        x: randomX ? 0.1 + Math.random() * 0.8 : dir === 1 ? -0.08 : 1.08,
        y: depthMin + Math.random() * (depthMax - depthMin),
        vx: dir * (baseSpeed + Math.random() * 0.00045),
        size: sizeByGrade[picked.grade],
        wigglePhase: Math.random() * Math.PI * 2,
        caught: false,
      };
    };

    fishRef.current = Array.from({ length: 12 }, () => spawnFish(true));

    // Draws 8 distinct realistic marine creature silhouettes with natural ocean markings!
    const drawMarineCreature = (f: SwimFish, px: number, py: number) => {
      const sp = f.species;
      const meta = FISH_GRADE_META[sp.grade];
      const dir = f.vx >= 0 ? 1 : -1;
      const wag = Math.sin(t * 7.2 + f.wigglePhase);
      const sc = f.size;

      ctx.save();
      ctx.translate(px, py);

      // Subtle underwater shimmer aura scaled by grade
      const auraR = sc * (sp.grade === "S" ? 2.5 : sp.grade === "A" ? 2.1 : 1.65);
      const aura = ctx.createRadialGradient(0, 0, sc * 0.15, 0, 0, auraR);
      aura.addColorStop(0, meta.glow);
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.scale(dir, 1);

      if (sp.bodyShape === "slim") {
        // Sleek mackerel / sardine / saury / king mackerel
        const grad = ctx.createLinearGradient(0, -sc * 0.4, 0, sc * 0.4);
        grad.addColorStop(0, sp.accentColor);
        grad.addColorStop(0.55, sp.primaryColor);
        grad.addColorStop(1, "#F8FAFC");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sc * 1.35, 0);
        ctx.quadraticCurveTo(sc * 0.3, -sc * 0.36, -sc * 0.9, -sc * 0.1);
        ctx.lineTo(-sc * 1.4, -sc * 0.36 + wag * sc * 0.18);
        ctx.lineTo(-sc * 1.12, wag * sc * 0.08);
        ctx.lineTo(-sc * 1.4, sc * 0.36 + wag * sc * 0.18);
        ctx.lineTo(-sc * 0.9, sc * 0.1);
        ctx.quadraticCurveTo(sc * 0.3, sc * 0.36, sc * 1.35, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.arc(sc * 0.88, -sc * 0.06, Math.max(1.3, sc * 0.09), 0, Math.PI * 2);
        ctx.fill();
      } else if (sp.bodyShape === "giant") {
        // Massive Bluefin Tuna King or Sword-Billed Golden Marlin!
        const isMarlin = sp.id === "golden_marlin";
        const grad = ctx.createLinearGradient(0, -sc * 0.5, 0, sc * 0.5);
        grad.addColorStop(0, sp.accentColor);
        grad.addColorStop(0.5, sp.primaryColor);
        grad.addColorStop(1, "#FFFBEB");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(isMarlin ? sc * 1.95 : sc * 1.35, 0);
        if (isMarlin) ctx.lineTo(sc * 1.05, -sc * 0.28);
        ctx.quadraticCurveTo(sc * 0.25, -sc * 0.55, -sc * 0.95, -sc * 0.14);
        // Swept crescent sickle tail
        ctx.lineTo(-sc * 1.5, -sc * 0.65 + wag * sc * 0.22);
        ctx.quadraticCurveTo(-sc * 1.15, 0, -sc * 1.5, sc * 0.65 + wag * sc * 0.22);
        ctx.lineTo(-sc * 0.95, sc * 0.14);
        ctx.quadraticCurveTo(sc * 0.25, sc * 0.52, isMarlin ? sc * 1.05 : sc * 1.35, 0);
        ctx.closePath();
        ctx.fill();
        // High sail dorsal fin for marlin / sleek dorsal for tuna
        ctx.fillStyle = sp.accentColor;
        ctx.beginPath();
        ctx.moveTo(sc * 0.55, -sc * 0.34);
        ctx.quadraticCurveTo(sc * 0.05, -sc * (isMarlin ? 1.1 : 0.8), -sc * 0.45, -sc * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.arc(sc * 0.78, -sc * 0.1, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (sp.bodyShape === "ribbon") {
        // Undulating Silver Hairtail or Legendary Oarfish with crimson dorsal crest!
        ctx.strokeStyle = sp.primaryColor;
        ctx.lineWidth = Math.max(4, sc * 0.34);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sc * 1.1, 0);
        ctx.bezierCurveTo(
          sc * 0.3,
          wag * sc * 0.42,
          -sc * 0.5,
          -wag * sc * 0.42,
          -sc * 1.55,
          wag * sc * 0.35
        );
        ctx.stroke();
        // Flowing crimson crest on Oarfish
        ctx.strokeStyle = sp.accentColor;
        ctx.lineWidth = Math.max(1.8, sc * 0.12);
        ctx.beginPath();
        ctx.moveTo(sc * 1.0, -sc * 0.18);
        ctx.bezierCurveTo(
          sc * 0.25,
          -sc * 0.48 + wag * sc * 0.35,
          -sc * 0.45,
          -sc * 0.25 - wag * sc * 0.35,
          -sc * 1.3,
          -sc * 0.1 + wag * sc * 0.25
        );
        ctx.stroke();
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.arc(sc * 1.0, -sc * 0.04, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (sp.bodyShape === "crab") {
        // Articulated Ocean Crab / King Crab
        ctx.strokeStyle = sp.accentColor;
        ctx.lineWidth = Math.max(1.8, sc * 0.13);
        for (let li = -1; li <= 1; li++) {
          const legSwing = Math.sin(t * 6 + li) * 3;
          ctx.beginPath();
          ctx.moveTo(li * sc * 0.32, sc * 0.1);
          ctx.lineTo(li * sc * 0.65 - sc * 0.45, sc * 0.65 + legSwing);
          ctx.moveTo(li * sc * 0.32, sc * 0.1);
          ctx.lineTo(li * sc * 0.65 + sc * 0.45, sc * 0.65 - legSwing);
          ctx.stroke();
        }
        ctx.fillStyle = sp.primaryColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, sc * 0.72, sc * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        // Twin front pincers
        ctx.fillStyle = sp.accentColor;
        ctx.beginPath();
        ctx.arc(sc * 0.72, -sc * 0.28, sc * 0.24, 0, Math.PI * 2);
        ctx.arc(-sc * 0.72, -sc * 0.28, sc * 0.24, 0, Math.PI * 2);
        ctx.fill();
      } else if (sp.bodyShape === "lobster") {
        // Curved Segmented Ise Lobster / Tiger Prawn / Sakura Shrimp with long antennae!
        ctx.strokeStyle = sp.accentColor;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sc * 0.8, -sc * 0.1);
        ctx.quadraticCurveTo(sc * 1.4, -sc * 0.6, sc * 1.85, -sc * 0.35 + wag * 3);
        ctx.moveTo(sc * 0.8, 0);
        ctx.quadraticCurveTo(sc * 1.4, sc * 0.4, sc * 1.8, sc * 0.25 - wag * 3);
        ctx.stroke();
        ctx.fillStyle = sp.primaryColor;
        for (let seg = 0; seg < 4; seg++) {
          ctx.beginPath();
          ctx.ellipse(
            sc * (0.5 - seg * 0.38),
            seg * sc * 0.08 + wag * seg * 0.7,
            sc * (0.42 - seg * 0.06),
            sc * (0.28 - seg * 0.04),
            -0.12,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        // Fan tail
        ctx.fillStyle = sp.accentColor;
        ctx.beginPath();
        ctx.moveTo(-sc * 0.82, sc * 0.28);
        ctx.lineTo(-sc * 1.25, sc * 0.05 + wag * 2);
        ctx.lineTo(-sc * 1.2, sc * 0.52 + wag * 2);
        ctx.closePath();
        ctx.fill();
      } else if (sp.bodyShape === "octopus") {
        // Billowing Reef Octopus with flowing tentacles
        ctx.fillStyle = sp.primaryColor;
        ctx.beginPath();
        ctx.ellipse(sc * 0.2, -sc * 0.15, sc * 0.55, sc * 0.45, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = sp.accentColor;
        ctx.lineWidth = Math.max(2, sc * 0.14);
        ctx.lineCap = "round";
        for (let ti = 0; ti < 5; ti++) {
          const ang = -0.35 + ti * 0.24;
          ctx.beginPath();
          ctx.moveTo(-sc * 0.15, sc * 0.05);
          ctx.quadraticCurveTo(
            -sc * 0.75,
            sc * (ang + wag * 0.18),
            -sc * 1.25,
            sc * (ang * 1.5 - wag * 0.22)
          );
          ctx.stroke();
        }
        ctx.fillStyle = "#FEF08A";
        ctx.beginPath();
        ctx.arc(sc * 0.35, -sc * 0.08, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (sp.bodyShape === "shell") {
        // Reef Pearl Oyster / Black Abalone / Sea Urchin
        ctx.fillStyle = sp.primaryColor;
        ctx.beginPath();
        ctx.arc(0, 0, sc * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = sp.accentColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, sc * 0.36, 0, Math.PI * 1.4);
        ctx.stroke();
        ctx.fillStyle = "#FFFBEB";
        ctx.beginPath();
        ctx.arc(sc * 0.08, -sc * 0.06, sc * 0.16, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Classic Broad Reef Fish (Pomfret / Red Snapper / Grouper / Yellow Croaker)
        const grad = ctx.createLinearGradient(0, -sc * 0.6, 0, sc * 0.6);
        grad.addColorStop(0, sp.accentColor);
        grad.addColorStop(0.52, sp.primaryColor);
        grad.addColorStop(1, "#F8FAFC");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sc * 1.05, 0);
        ctx.quadraticCurveTo(sc * 0.25, -sc * 0.68, -sc * 0.75, -sc * 0.16);
        ctx.lineTo(-sc * 1.22, -sc * 0.46 + wag * sc * 0.22);
        ctx.lineTo(-sc * 0.96, wag * sc * 0.06);
        ctx.lineTo(-sc * 1.22, sc * 0.46 + wag * sc * 0.22);
        ctx.lineTo(-sc * 0.75, sc * 0.16);
        ctx.quadraticCurveTo(sc * 0.25, sc * 0.68, sc * 1.05, 0);
        ctx.closePath();
        ctx.fill();
        // Fin highlight
        ctx.fillStyle = sp.accentColor;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.moveTo(sc * 0.3, -sc * 0.42);
        ctx.lineTo(-sc * 0.28, -sc * 0.76);
        ctx.lineTo(-sc * 0.4, -sc * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.arc(sc * 0.58, -sc * 0.12, Math.max(1.5, sc * 0.1), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Subtle, refined Grade + Species tag on B / A / S catches during active trawl (no emojis!)
      if (
        activeVoyageRef.current &&
        (sp.grade === "S" || sp.grade === "A" || sp.grade === "B")
      ) {
        ctx.font = "700 10.5px 'PingFang SC', 'Microsoft YaHei', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle =
          sp.grade === "S"
            ? "#FDE047"
            : sp.grade === "A"
            ? "#DDD6FE"
            : "#A7F3D0";
        ctx.shadowColor = "rgba(4, 20, 36, 0.9)";
        ctx.shadowBlur = 4;
        ctx.fillText(`${sp.grade} · ${sp.name}`, 0, -sc * 1.05);
        ctx.shadowBlur = 0;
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

      // Soft atmospheric scrim at top & bottom edges for clean editorial typography legibility
      const topFade = ctx.createLinearGradient(0, 0, 0, h * 0.22);
      topFade.addColorStop(0, "rgba(4, 18, 34, 0.58)");
      topFade.addColorStop(1, "rgba(4, 18, 34, 0)");
      ctx.fillStyle = topFade;
      ctx.fillRect(0, 0, w, h * 0.22);

      const botFade = ctx.createLinearGradient(0, h * 0.74, 0, h);
      botFade.addColorStop(0, "rgba(3, 14, 26, 0)");
      botFade.addColorStop(1, "rgba(3, 14, 26, 0.78)");
      ctx.fillStyle = botFade;
      ctx.fillRect(0, h * 0.74, w, h * 0.26);

      const dx = boatTargetXRef.current - boatXRef.current;
      if (Math.abs(dx) > 0.002) {
        boatFacingRef.current = dx > 0 ? 1 : -1;
        boatXRef.current += dx * 0.085;
      }
      const waterY = h * 0.435;
      const bx = boatXRef.current * w;
      const swellBob = Math.sin(t * 2.1 + boatXRef.current * 4) * 5.2;
      const swellPitch = Math.sin(t * 1.7) * 0.036 + dx * 0.3;

      // Underwater sonar sweep arcs
      if (isVoyaging) {
        for (let si = 0; si < 3; si++) {
          const p = (t * 0.45 + si * 0.33) % 1;
          const rad = 26 + p * Math.min(w, h) * 0.42;
          ctx.save();
          ctx.strokeStyle = `rgba(125, 211, 252, ${(1 - p) * 0.36})`;
          ctx.lineWidth = 1.8 - p * 0.9;
          ctx.beginPath();
          ctx.arc(bx, waterY + 14, rad, 0.14 * Math.PI, 0.86 * Math.PI);
          ctx.stroke();
          ctx.restore();
        }
      }

      const desiredFish = isVoyaging ? 14 : 9;
      while (fishRef.current.length < desiredFish) {
        fishRef.current.push(spawnFish(false));
      }
      const nextFish: SwimFish[] = [];
      for (const f of fishRef.current) {
        if (f.caught) continue;
        f.x += f.vx * (isVoyaging ? 1.1 : 0.68);
        f.y += Math.sin(t * 1.8 + f.wigglePhase) * 0.0003;
        if (f.x < -0.12 || f.x > 1.12) continue;
        drawMarineCreature(f, f.x * w, f.y * h);
        nextFish.push(f);
      }
      fishRef.current = nextFish;

      if (Math.random() < 0.22) {
        particlesRef.current.push({
          x: 0.08 + Math.random() * 0.84,
          y: 0.94,
          vx: (Math.random() - 0.5) * 0.0006,
          vy: -0.0018 - Math.random() * 0.0016,
          size: 1.6 + Math.random() * 2.4,
          life: 0,
          maxLife: 110 + Math.random() * 60,
          color: "rgba(224, 242, 254, 0.45)",
          kind: "bubble",
        });
      }

      // Weighted trawling net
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
            if (distPx <= 52 + f.size) {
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
              floatTextsRef.current.push({
                x: f.x * w,
                y: f.y * h - 12,
                vy: -0.82,
                life: 0,
                maxLife: 76,
                text: `${f.species.grade}级 · ${f.species.name}`,
                subtext: `+${f.species.score} 分  ·  收益 +${addBonus}%`,
                color:
                  f.species.grade === "S"
                    ? "#FDE047"
                    : f.species.grade === "A"
                    ? "#DDD6FE"
                    : f.species.grade === "B"
                    ? "#6EE7B7"
                    : "#E0F2FE",
              });
              for (let k = 0; k < 14; k++) {
                const ang = (Math.PI * 2 * k) / 14;
                particlesRef.current.push({
                  x: f.x,
                  y: f.y,
                  vx: Math.cos(ang) * 0.0042,
                  vy: Math.sin(ang) * 0.0055,
                  size: 2.8,
                  life: 0,
                  maxLife: 30,
                  color: f.species.grade === "S" ? "#FDE047" : "#7DD3FC",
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
            if (net.caughtSpecies.length === 0) {
              floatTextsRef.current.push({
                x: bx,
                y: waterY - 26,
                vy: -0.65,
                life: 0,
                maxLife: 50,
                text: "此网落空",
                color: "#CBD5E1",
              });
            }
            netRef.current = null;
          }
        }

        ctx.save();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.72)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bx - 18 * boatFacingRef.current, waterY - 12 + swellBob);
        ctx.lineTo(netScreenX - 24, netScreenY);
        ctx.moveTo(bx + 6 * boatFacingRef.current, waterY - 12 + swellBob);
        ctx.lineTo(netScreenX + 24, netScreenY);
        ctx.stroke();

        const netR = net.phase === "dropping" ? 31 : 24;
        ctx.fillStyle = "rgba(14, 165, 233, 0.2)";
        ctx.strokeStyle = "rgba(224, 242, 254, 0.9)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(netScreenX, netScreenY, netR, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "rgba(224, 242, 254, 0.48)";
        ctx.lineWidth = 0.9;
        for (let ni = -2; ni <= 2; ni++) {
          ctx.beginPath();
          ctx.moveTo(netScreenX + ni * 10, netScreenY);
          ctx.lineTo(netScreenX + ni * 6, netScreenY + netR * 0.85);
          ctx.stroke();
        }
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

      // Clean refined catch callouts
      const nextFt: SeaFloatText[] = [];
      for (const ft of floatTextsRef.current) {
        ft.life += 1;
        if (ft.life >= ft.maxLife) continue;
        ft.y += ft.vy;
        const alpha = Math.min(1, (1 - ft.life / ft.maxLife) * 1.45);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = "center";
        ctx.shadowColor = "rgba(4, 18, 34, 0.92)";
        ctx.shadowBlur = 8;
        ctx.font = "800 14px 'PingFang SC', 'Microsoft YaHei', sans-serif";
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        if (ft.subtext) {
          ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
          ctx.fillStyle = "rgba(255, 251, 235, 0.92)";
          ctx.fillText(ft.subtext, ft.x, ft.y + 15);
        }
        ctx.restore();
        nextFt.push(ft);
      }
      floatTextsRef.current = nextFt;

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
  const voyGround = voy
    ? FISHING_GROUNDS.find((g) => g.id === voy.groundId)
    : null;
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
    (a, b) => GRADE_ORDER.indexOf(a.grade) - GRADE_ORDER.indexOf(b.grade) || b.score - a.score
  );

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#041828] select-none">
      <canvas
        ref={canvasRef}
        onPointerMove={handleCanvasPointerMove}
        onPointerDown={handleCanvasPointerDown}
        className={`block h-full w-full ${voy ? "cursor-crosshair" : "cursor-default"}`}
      />

      {/* TOP REFINED EDITORIAL NAUTICAL HUD (ZERO BOXES) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between px-7 py-5">
        <div className="pointer-events-auto space-y-1.5 text-white [text-shadow:0_2px_10px_rgba(3,16,30,0.85)]">
          <div className="flex items-baseline gap-3">
            <Ship className="h-4 w-4 self-center text-sky-200" />
            <h1 className="font-display text-xl font-bold tracking-wider">
              晴空渔港
            </h1>
            <span className="h-3.5 w-px bg-white/30" />
            <span className="text-xs font-medium tracking-wide text-amber-200/95">
              {boatSpec.level} 级 · {boatSpec.name}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11.5px] font-medium text-sky-100/85">
            <span className="font-mono text-sm font-semibold tabular-nums text-emerald-300">
              ¥{town.cash.toLocaleString()}
            </span>
            <span className="h-3 w-px bg-white/25" />
            <span className="font-mono tabular-nums text-amber-200">
              总积分 {(fishing.totalScore || 0).toLocaleString()}
            </span>
            <span className="h-3 w-px bg-white/25" />
            <span>产值 ×{boatSpec.yieldMult.toFixed(2)}</span>
            <span>高品率 +{boatSpec.rareBonusPct}%</span>
            {freshActive && (
              <>
                <span className="h-3 w-px bg-white/25" />
                <span className="flex items-center gap-1 text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  鲜鱼直供 +15%
                </span>
              </>
            )}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-6 text-xs font-medium tracking-wide text-white/95 [text-shadow:0_2px_8px_rgba(3,16,30,0.9)]">
          {nextBoat ? (
            <button
              disabled={busy || town.cash < nextBoat.upgradeCost}
              onClick={() => {
                sfx.build();
                onUpgradeBoat();
              }}
              className="flex items-center gap-1.5 text-amber-200 transition hover:text-amber-100 disabled:opacity-40"
            >
              <ArrowUpCircle className="h-4 w-4" />
              <span>
                改装 {nextBoat.level} 级船 · ¥{nextBoat.upgradeCost.toLocaleString()}
              </span>
            </button>
          ) : (
            <span className="flex items-center gap-1 text-amber-200">
              <Sparkles className="h-3.5 w-3.5" />
              满级舰队
            </span>
          )}

          <button
            onClick={() => {
              sfx.click();
              setShowEncyclopedia((v) => !v);
            }}
            className={`flex items-center gap-1.5 transition hover:text-sky-200 ${
              showEncyclopedia ? "text-sky-200 underline underline-offset-4" : ""
            }`}
          >
            <BookOpen className="h-4 w-4 text-sky-200" />
            <span>
              渔获录 {discoveredSet.size}/{FISH_SPECIES.length}
            </span>
          </button>

          <button
            onClick={() => {
              sfx.click();
              onClose();
            }}
            className="flex items-center gap-1 text-white/80 transition hover:text-white"
          >
            <X className="h-4 w-4" />
            <span>返岛</span>
          </button>
        </div>
      </div>

      {/* LIVE VOYAGE TELEMETRY */}
      {voy && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-10 flex -translate-x-1/2 flex-col items-center gap-1.5 text-center">
          <div className="flex items-center gap-3 text-xs font-medium tracking-wide text-white [text-shadow:0_2px_8px_rgba(3,16,30,0.9)]">
            <span className="flex items-center gap-1 text-sky-200">
              <Compass className="h-3.5 w-3.5 animate-spin" />
              {voyGround?.name}
            </span>
            <span className="h-3 w-px bg-white/30" />
            <span className="font-mono tabular-nums text-amber-200">
              {voyReady ? "可收网入港" : `${Math.ceil(voyRemainMs / 1000)}s`}
            </span>
            <span className="h-3 w-px bg-white/30" />
            <span className="font-mono tabular-nums text-emerald-300">
              网获 {scoopedCount} 尾 · {scoopedScore} 分 · +{skillBonusPct}%
            </span>
          </div>
          <div className="h-1 w-64 overflow-hidden rounded-full bg-white/20">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                voyReady
                  ? "bg-gradient-to-r from-amber-200 to-emerald-300"
                  : "bg-gradient-to-r from-sky-200 to-cyan-300"
              }`}
              style={{ width: `${voyReady ? 100 : voyPct}%` }}
            />
          </div>
          <span className="text-[10.5px] tracking-wider text-sky-100/75 [text-shadow:0_1px_6px_rgba(3,16,30,0.9)]">
            移船追群 · 点击海面或空格下网
          </span>
        </div>
      )}

      {/* BOTTOM BORDERLESS MARITIME HELM & PROBABILITY-LABELED SEA GROUNDS */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-10 flex flex-col items-center gap-3 px-4">
        {voy ? (
          <div className="pointer-events-auto flex items-center gap-6">
            <button
              type="button"
              onClick={() => triggerNetCast()}
              className="group flex items-center gap-2 rounded-full bg-sky-500/80 px-6 py-2.5 text-sm font-semibold tracking-wider text-white shadow-[0_8px_28px_rgba(14,165,233,0.45)] backdrop-blur-md transition hover:scale-105 hover:bg-sky-400 active:scale-95"
            >
              <Crosshair className="h-4 w-4 transition group-hover:rotate-45" />
              <span>下网捕捞</span>
            </button>

            {voyReady && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  sfx.coin();
                  onClaim(skillBonusPct);
                }}
                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 px-7 py-2.5 text-sm font-bold tracking-wider text-[#261603] shadow-[0_8px_30px_rgba(245,158,11,0.5)] transition hover:scale-105 active:scale-95 disabled:opacity-50"
              >
                <Fish className="h-4 w-4" />
                <span>
                  收网入港{skillBonusPct > 0 ? ` · +${skillBonusPct}%` : ""}
                </span>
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
                  className={`group flex flex-col items-center gap-1 px-2 py-1.5 text-center transition ${
                    canSail
                      ? "hover:-translate-y-1.5 hover:scale-105 active:scale-95"
                      : "opacity-50"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-display text-base font-bold tracking-wider text-white [text-shadow:0_2px_10px_rgba(3,16,30,0.95)]">
                    {unlocked ? (
                      <Anchor className="h-3.5 w-3.5" style={{ color: g.accentColor }} />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-slate-300" />
                    )}
                    <span>{g.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-medium text-sky-100/90 [text-shadow:0_1px_6px_rgba(3,16,30,0.95)]">
                    <span className="flex items-center gap-0.5 font-mono">
                      <Clock className="h-3 w-3" />
                      {durSec}s
                    </span>
                    <span className="opacity-50">·</span>
                    <span className="font-mono font-semibold text-amber-200">
                      {unlocked ? `出航 ¥${g.costCash}` : `需 ${g.minBoatLevel} 级渔船`}
                    </span>
                  </div>
                  {/* Transparent Grade Probability Readout per Ground */}
                  <div className="mt-0.5 flex flex-wrap justify-center gap-1.5 font-mono text-[10px] text-white/80 [text-shadow:0_1px_5px_rgba(3,16,30,0.95)]">
                    {odds.map((o) => (
                      <span
                        key={o.grade}
                        className={FISH_GRADE_META[o.grade].badgeText}
                      >
                        {o.grade} {o.pct}%
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* REFINED CATCH RECEIPT OVERLAY */}
      {showReceipt && fishing.lastCatch && !voy && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#031424]/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg space-y-5 rounded-3xl bg-[#071E34]/88 p-6 text-center text-white shadow-[0_24px_64px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="space-y-1">
              <div className="text-[11px] tracking-[0.22em] text-sky-200/80">
                {fishing.lastCatch.groundName} · 归港清单
              </div>
              <div className="flex items-baseline justify-center gap-4">
                <span className="font-mono text-3xl font-bold tabular-nums text-amber-200">
                  +¥{fishing.lastCatch.totalValue.toLocaleString()}
                </span>
                <span className="font-mono text-base font-semibold tabular-nums text-sky-200">
                  +{fishing.lastCatch.totalScore || 0} 分
                </span>
              </div>
              <div className="text-xs text-emerald-300/90">
                口碑 +{fishing.lastCatch.repBonus} · 全岛餐饮已获鲜鱼直供 +15%
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5">
              {fishing.lastCatch.items.map((it) => {
                const gMeta = FISH_GRADE_META[it.grade || "D"];
                return (
                  <div
                    key={it.speciesId}
                    className="flex items-center gap-2.5 rounded-2xl bg-white/8 px-3.5 py-2 text-xs backdrop-blur-md"
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-lg font-mono text-[11px] font-bold ${gMeta.badgeBg} ${gMeta.badgeText}`}
                    >
                      {it.grade || "D"}
                    </span>
                    <div className="text-left">
                      <div className="font-semibold text-white">
                        {it.name} ×{it.count}
                      </div>
                      <div className="font-mono text-[10.5px] text-amber-200/85">
                        +¥{it.totalValue} · {(it.score || 10) * it.count} 分
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-center gap-7 pt-1">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setShowReceipt(false);
                }}
                className="rounded-full bg-sky-500/90 px-6 py-2 text-xs font-semibold tracking-wider text-white transition hover:scale-105 hover:bg-sky-400"
              >
                再次出航
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onClose();
                }}
                className="text-xs font-medium tracking-wider text-white/75 transition hover:text-white"
              >
                返回岛屿
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 24-SPECIES GRADED MARINE LOG (渔获录) */}
      {showEncyclopedia && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-[#031424]/55 p-4 backdrop-blur-sm"
          onClick={() => setShowEncyclopedia(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-[#071E34]/90 p-6 text-white shadow-2xl backdrop-blur-xl"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold tracking-wider text-white">
                  群岛渔获录
                </h3>
                <p className="text-xs text-sky-200/75">
                  已收录 {discoveredSet.size} / {FISH_SPECIES.length} 种海产 · 按等级划分分值与出现概率
                </p>
              </div>
              <div className="flex items-center gap-3">
                {(["全部", "S", "A", "B", "C", "D"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setBookFilter(tab)}
                    className={`text-xs font-semibold transition ${
                      bookFilter === tab
                        ? "text-amber-200 underline underline-offset-4"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    {tab === "全部" ? "全部" : `${tab} 级`}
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

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {filteredSpecies.map((sp) => {
                const seen = discoveredSet.has(sp.id);
                const gMeta = FISH_GRADE_META[sp.grade];
                const groundLabels = sp.grounds
                  .map(
                    (gid) =>
                      FISHING_GROUNDS.find((g) => g.id === gid)?.name || gid
                  )
                  .join(" / ");
                return (
                  <div
                    key={sp.id}
                    className={`rounded-2xl p-3 transition ${
                      seen ? "bg-white/9" : "bg-white/4 opacity-60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-md font-mono text-[10px] font-bold ${gMeta.badgeBg} ${gMeta.badgeText}`}
                        >
                          {sp.grade}
                        </span>
                        <span className={seen ? "text-white" : "text-slate-400"}>
                          {seen ? sp.name : "未收录鱼种"}
                        </span>
                      </div>
                      <span className="font-mono text-[10.5px] text-amber-200">
                        {sp.score} 分
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[10.5px] text-sky-200/80">
                      <span>{seen ? `市价 ¥${sp.basePrice}` : `${gMeta.label}级`}</span>
                      <span className="truncate pl-2 text-[10px] text-white/55">
                        {groundLabels}
                      </span>
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-sky-100/65">
                      {seen ? sp.note : "前往对应海域捕捞以解锁记录。"}
                    </p>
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
