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
  FISH_SPECIES,
  FISHING_BOAT_LEVELS,
  FISHING_GROUNDS,
  getFishingVoyageDurationMs,
  type FishingGroundId,
  type FishRarity,
  type FishSpeciesSpec,
} from "@/lib/game-config";
import type { TownDTO } from "./types";
import { sfx } from "@/lib/sfx";

interface SwimFish {
  id: number;
  species: FishSpeciesSpec;
  x: number;
  y: number; // normalized depth 0.50..0.90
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
  color: string;
}

const RARITY_GLOW: Record<FishRarity, { fill: string; aura: string; text: string }> = {
  普通: {
    fill: "#CFFAFE",
    aura: "rgba(103, 232, 249, 0.32)",
    text: "text-cyan-100",
  },
  精品: {
    fill: "#7DD3FC",
    aura: "rgba(56, 189, 248, 0.48)",
    text: "text-sky-200",
  },
  珍稀: {
    fill: "#E9D5FF",
    aura: "rgba(192, 132, 252, 0.58)",
    text: "text-purple-200",
  },
  传说: {
    fill: "#FEF08A",
    aura: "rgba(250, 204, 21, 0.78)",
    text: "text-amber-200",
  },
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
  const [showReceipt, setShowReceipt] = useState(false);
  const [skillBonusPct, setSkillBonusPct] = useState(0);
  const [scoopedCount, setScoopedCount] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const oceanImgRef = useRef<HTMLImageElement | null>(null);
  const boatImgRef = useRef<HTMLImageElement | null>(null);
  const boatXRef = useRef(0.5); // 0.14..0.86 viewport width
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

  // Show celebratory catch receipt cleanly right after a fresh haul is claimed
  useEffect(() => {
    const claimedAt = fishing.lastCatch?.claimedAt || 0;
    if (claimedAt > lastClaimedAtRef.current) {
      lastClaimedAtRef.current = claimedAt;
      setShowReceipt(true);
      setSkillBonusPct(0);
      setScoopedCount(0);
    }
  }, [fishing.lastCatch?.claimedAt]);

  useEffect(() => {
    if (!fishing.activeVoyage) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 300);
    return () => window.clearInterval(timer);
  }, [fishing.activeVoyage]);

  // Preload AAA ocean backdrop & 3D fishing trawler PNG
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
        ? Math.max(0.56, Math.min(0.88, targetDepthFrac))
        : 0.82,
      phase: "dropping",
      caughtSpecies: [],
    };
    // Waterline splash particles
    for (let i = 0; i < 14; i++) {
      particlesRef.current.push({
        x: bx,
        y: 0.44,
        vx: (Math.random() - 0.5) * 0.008,
        vy: -0.003 - Math.random() * 0.005,
        size: 2.5 + Math.random() * 3.5,
        life: 0,
        maxLife: 26 + Math.random() * 14,
        color: "#E0F2FE",
        kind: "splash",
      });
    }
  };

  // Keyboard controls: A/D or ArrowLeft/ArrowRight to steer, Space to drop trawling net, Escape to close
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

  // Live 60fps Deep-Sea Ocean & Interactive Sonar Trawling Canvas Loop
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
      const pool = FISH_SPECIES.filter((s) => s.grounds.includes(groundId));
      const rareBoost = 1 + (boatLevelRef.current - 1) * 0.25;
      const weight = (s: FishSpeciesSpec) =>
        s.rarity === "传说"
          ? 8 * rareBoost
          : s.rarity === "珍稀"
          ? 18 * rareBoost
          : s.rarity === "精品"
          ? 34
          : 50;
      const totalW = pool.reduce((sum, s) => sum + weight(s), 0);
      let roll = Math.random() * totalW;
      let picked = pool[0] || FISH_SPECIES[0];
      for (const s of pool) {
        roll -= weight(s);
        if (roll <= 0) {
          picked = s;
          break;
        }
      }
      const dir = Math.random() < 0.5 ? 1 : -1;
      const baseSpeed =
        picked.rarity === "传说"
          ? 0.0024
          : picked.rarity === "珍稀"
          ? 0.0019
          : 0.0013;
      const depthMin =
        picked.rarity === "传说" ? 0.72 : picked.rarity === "珍稀" ? 0.64 : 0.53;
      const depthMax =
        picked.rarity === "传说" ? 0.87 : picked.rarity === "珍稀" ? 0.83 : 0.76;
      return {
        id: fishIdRef.current++,
        species: picked,
        x: randomX ? 0.1 + Math.random() * 0.8 : dir === 1 ? -0.06 : 1.06,
        y: depthMin + Math.random() * (depthMax - depthMin),
        vx: dir * (baseSpeed + Math.random() * 0.0007),
        size:
          picked.rarity === "传说"
            ? 24
            : picked.rarity === "珍稀"
            ? 19
            : picked.rarity === "精品"
            ? 15
            : 12,
        wigglePhase: Math.random() * Math.PI * 2,
        caught: false,
      };
    };

    fishRef.current = Array.from({ length: 11 }, () => spawnFish(true));

    const drawRealisticFish = (f: SwimFish, px: number, py: number) => {
      const style = RARITY_GLOW[f.species.rarity];
      const dir = f.vx >= 0 ? 1 : -1;
      const wag = Math.sin(t * 7 + f.wigglePhase) * 0.24;
      const sc = f.size;

      ctx.save();
      ctx.translate(px, py);
      ctx.scale(dir, 1);

      // Luminous underwater sonar highlight aura around rare/target fish
      const auraR = sc * (f.species.rarity === "传说" ? 2.6 : 1.9);
      const aura = ctx.createRadialGradient(0, 0, sc * 0.2, 0, 0, auraR);
      aura.addColorStop(0, style.aura);
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Sleek hydrodynamic fish body silhouette + subtle specular sheen
      ctx.fillStyle = style.fill;
      ctx.beginPath();
      ctx.moveTo(sc * 1.15, 0);
      ctx.quadraticCurveTo(sc * 0.35, -sc * 0.56, -sc * 0.75, -sc * 0.14);
      ctx.lineTo(-sc * 1.25, -sc * 0.45 + wag * sc);
      ctx.lineTo(-sc * 1.02, wag * sc * 0.4);
      ctx.lineTo(-sc * 1.25, sc * 0.45 + wag * sc);
      ctx.lineTo(-sc * 0.75, sc * 0.14);
      ctx.quadraticCurveTo(sc * 0.35, sc * 0.56, sc * 1.15, 0);
      ctx.closePath();
      ctx.fill();

      // Dorsal fin
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath();
      ctx.moveTo(sc * 0.2, -sc * 0.38);
      ctx.lineTo(-sc * 0.32, -sc * 0.72);
      ctx.lineTo(-sc * 0.42, -sc * 0.24);
      ctx.closePath();
      ctx.fill();

      // Glinting eye
      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.arc(sc * 0.62, -sc * 0.1, Math.max(1.5, sc * 0.11), 0, Math.PI * 2);
      ctx.fill();

      // Legendary / Rare target tag floating gently
      if (activeVoyageRef.current && (f.species.rarity === "传说" || f.species.rarity === "珍稀")) {
        ctx.scale(dir, 1);
        ctx.font = "800 11px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = f.species.rarity === "传说" ? "#FDE047" : "#E9D5FF";
        ctx.fillText(
          `${f.species.emoji} ${f.species.name}`,
          0,
          -sc * 1.15
        );
      }
      ctx.restore();
    };

    const render = () => {
      t += 0.016;
      const isVoyaging = Boolean(activeVoyageRef.current);

      // 1. Full-Bleed AAA Cinematic Split-View Ocean Background
      const bg = oceanImgRef.current;
      if (bg && bg.complete && bg.naturalWidth > 0) {
        const bleed = 1.04 + Math.sin(t * 0.25) * 0.008;
        const imgAspect = bg.naturalWidth / bg.naturalHeight;
        const viewAspect = w / h;
        let dw = w * bleed;
        let dh = h * bleed;
        if (viewAspect > imgAspect) dh = dw / imgAspect;
        else dw = dh * imgAspect;
        const paraX = (0.5 - boatXRef.current) * 28;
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

      // Soft cinematic atmospheric depth vignette (keeps text crisp without heavy borders!)
      const topFade = ctx.createLinearGradient(0, 0, 0, h * 0.2);
      topFade.addColorStop(0, "rgba(4, 20, 36, 0.52)");
      topFade.addColorStop(1, "rgba(4, 20, 36, 0)");
      ctx.fillStyle = topFade;
      ctx.fillRect(0, 0, w, h * 0.2);

      const botFade = ctx.createLinearGradient(0, h * 0.78, 0, h);
      botFade.addColorStop(0, "rgba(3, 15, 28, 0)");
      botFade.addColorStop(1, "rgba(3, 15, 28, 0.74)");
      ctx.fillStyle = botFade;
      ctx.fillRect(0, h * 0.78, w, h * 0.22);

      // 2. Smooth Boat Steering & Realistic Sea-Swell Pitching
      const dx = boatTargetXRef.current - boatXRef.current;
      if (Math.abs(dx) > 0.002) {
        boatFacingRef.current = dx > 0 ? 1 : -1;
        boatXRef.current += dx * 0.085;
      }
      const waterY = h * 0.435;
      const bx = boatXRef.current * w;
      const swellBob = Math.sin(t * 2.1 + boatXRef.current * 4) * 5.5;
      const swellPitch = Math.sin(t * 1.7) * 0.04 + dx * 0.32;

      // 3. Underwater Sonar Pulse Waves radiating from vessel hull while voyaging!
      if (isVoyaging) {
        for (let si = 0; si < 3; si++) {
          const p = (t * 0.45 + si * 0.33) % 1;
          const rad = 26 + p * Math.min(w, h) * 0.42;
          ctx.save();
          ctx.strokeStyle = `rgba(103, 232, 249, ${(1 - p) * 0.42})`;
          ctx.lineWidth = 2.2 - p * 1.2;
          ctx.beginPath();
          ctx.arc(bx, waterY + 14, rad, 0.14 * Math.PI, 0.86 * Math.PI);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 4. Update & Render Underwater Swimming Fish Schools!
      const desiredFish = isVoyaging ? 13 : 8;
      while (fishRef.current.length < desiredFish) {
        fishRef.current.push(spawnFish(false));
      }
      const nextFish: SwimFish[] = [];
      for (const f of fishRef.current) {
        if (f.caught) continue;
        f.x += f.vx * (isVoyaging ? 1.15 : 0.7);
        f.y += Math.sin(t * 1.8 + f.wigglePhase) * 0.00035;
        if (f.x < -0.1 || f.x > 1.1) continue;
        drawRealisticFish(f, f.x * w, f.y * h);
        nextFish.push(f);
      }
      fishRef.current = nextFish;

      // Ambient rising underwater bubbles
      if (Math.random() < 0.25) {
        particlesRef.current.push({
          x: 0.08 + Math.random() * 0.84,
          y: 0.94,
          vx: (Math.random() - 0.5) * 0.0006,
          vy: -0.0018 - Math.random() * 0.0018,
          size: 1.8 + Math.random() * 2.8,
          life: 0,
          maxLife: 110 + Math.random() * 60,
          color: "rgba(224, 242, 254, 0.5)",
          kind: "bubble",
        });
      }

      // 5. Interactive Weighted Trawling Net Physics!
      const net = netRef.current;
      if (net) {
        const netScreenX = net.x * w;
        const netScreenY = net.y * h;

        if (net.phase === "dropping") {
          net.y += 0.011;
          // Emit trailing bubble wake behind sinking net
          if (Math.random() < 0.65) {
            particlesRef.current.push({
              x: net.x + (Math.random() - 0.5) * 0.025,
              y: net.y,
              vx: (Math.random() - 0.5) * 0.001,
              vy: -0.0025,
              size: 2.2 + Math.random() * 2.5,
              life: 0,
              maxLife: 34,
              color: "rgba(186, 230, 253, 0.72)",
              kind: "bubble",
            });
          }
          // Scoop intersecting fish!
          for (const f of fishRef.current) {
            if (f.caught) continue;
            const distPx = Math.hypot((f.x - net.x) * w, (f.y - net.y) * h);
            if (distPx <= 52 + f.size) {
              f.caught = true;
              net.caughtSpecies.push(f.species);
              sfx.coin();
              const addBonus =
                f.species.rarity === "传说"
                  ? 18
                  : f.species.rarity === "珍稀"
                  ? 12
                  : f.species.rarity === "精品"
                  ? 8
                  : 5;
              setScoopedCount((c) => c + 1);
              setSkillBonusPct((prev) => Math.min(50, prev + addBonus));
              floatTextsRef.current.push({
                x: f.x * w,
                y: f.y * h - 10,
                vy: -0.9,
                life: 0,
                maxLife: 70,
                text: `${f.species.emoji} ${f.species.name} +${addBonus}%!`,
                color:
                  f.species.rarity === "传说"
                    ? "#FDE047"
                    : f.species.rarity === "珍稀"
                    ? "#E9D5FF"
                    : "#67E8F9",
              });
              for (let k = 0; k < 14; k++) {
                const ang = (Math.PI * 2 * k) / 14;
                particlesRef.current.push({
                  x: f.x,
                  y: f.y,
                  vx: Math.cos(ang) * 0.0045,
                  vy: Math.sin(ang) * 0.006,
                  size: 3.2,
                  life: 0,
                  maxLife: 32,
                  color: f.species.rarity === "传说" ? "#FDE047" : "#38BDF8",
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
                vy: -0.7,
                life: 0,
                maxLife: 54,
                text: "空网啦，瞄准鱼群再下网！",
                color: "#CBD5E1",
              });
            }
            netRef.current = null;
          }
        }

        // Draw twin steel cables + woven trawling net mesh
        ctx.save();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.78)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx - 18 * boatFacingRef.current, waterY - 12 + swellBob);
        ctx.lineTo(netScreenX - 24, netScreenY);
        ctx.moveTo(bx + 6 * boatFacingRef.current, waterY - 12 + swellBob);
        ctx.lineTo(netScreenX + 24, netScreenY);
        ctx.stroke();

        // Woven glowing trawling net bag
        const netR = net.phase === "dropping" ? 32 : 25;
        ctx.fillStyle = "rgba(14, 165, 233, 0.22)";
        ctx.strokeStyle = "#E0F2FE";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(netScreenX, netScreenY, netR, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Net diamond weave lines
        ctx.strokeStyle = "rgba(224, 242, 254, 0.55)";
        ctx.lineWidth = 1;
        for (let ni = -2; ni <= 2; ni++) {
          ctx.beginPath();
          ctx.moveTo(netScreenX + ni * 10, netScreenY);
          ctx.lineTo(netScreenX + ni * 6, netScreenY + netR * 0.85);
          ctx.stroke();
        }
        // Show caught fish glimmer inside hauling net
        if (net.caughtSpecies.length > 0) {
          ctx.font = "16px ui-sans-serif, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(
            net.caughtSpecies.map((s) => s.emoji).join(""),
            netScreenX,
            netScreenY + 18
          );
        }
        ctx.restore();
      }

      // 6. Photorealistic 3D Hero Fishing Trawler Vessel riding the ocean waves!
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

      // Soft local hull-waterline foam & wake trailing right off the trawler stern!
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

      // Wake trail foam behind hull
      for (let wi = 0; wi < 3; wi++) {
        const p = (t * 0.9 + wi * 0.33) % 1;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.52})`;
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

      // 7. Particles & Floating Catch Callouts
      const nextP: SeaParticle[] = [];
      for (const p of particlesRef.current) {
        p.life += 1;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx;
        p.y += p.vy;
        if (p.kind === "splash") p.vy += 0.00028;
        const alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, Math.max(0.8, p.size), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        nextP.push(p);
      }
      particlesRef.current = nextP;

      const nextFt: SeaFloatText[] = [];
      for (const ft of floatTextsRef.current) {
        ft.life += 1;
        if (ft.life >= ft.maxLife) continue;
        ft.y += ft.vy;
        const alpha = Math.min(1, (1 - ft.life / ft.maxLife) * 1.4);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "900 15px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(4, 22, 38, 0.85)";
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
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
      boatXRef.current = boatXRef.current + (boatTargetXRef.current - boatXRef.current) * 0.45;
      triggerNetCast(fy);
    }
  };

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#041828] select-none">
      {/* FULL-BLEED INTERACTIVE 60FPS DEEP-SEA OCEAN CANVAS */}
      <canvas
        ref={canvasRef}
        onPointerMove={handleCanvasPointerMove}
        onPointerDown={handleCanvasPointerDown}
        className={`block h-full w-full ${voy ? "cursor-crosshair" : "cursor-default"}`}
      />

      {/* TOP BORDERLESS FLOATING NAUTICAL HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between px-6 py-4">
        {/* Left: Fleet Identity & Stats (Pure Typography, Zero Borders!) */}
        <div className="pointer-events-auto space-y-1 text-white [text-shadow:0_2px_10px_rgba(3,18,32,0.85)]">
          <div className="flex items-center gap-2.5">
            <Ship className="h-5 w-5 text-cyan-300 drop-shadow" />
            <span className="text-lg font-black tracking-wide">
              晴空远洋捕鱼
            </span>
            <span className="text-xs font-extrabold text-amber-300">
              Lv.{boatSpec.level} {boatSpec.name}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3.5 text-xs font-bold text-cyan-50/90">
            <span className="font-mono text-sm font-black text-emerald-300">
              ¥{town.cash.toLocaleString()}
            </span>
            <span>倍率 ×{boatSpec.yieldMult.toFixed(2)}</span>
            <span>稀有 +{boatSpec.rareBonusPct}%</span>
            <span>累计出海 {fishing.totalTrips} 次</span>
            {freshActive && (
              <span className="flex items-center gap-1 text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                鲜鱼直供 +15% 生效中
              </span>
            )}
          </div>
        </div>

        {/* Right: Borderless Floating Controls */}
        <div className="pointer-events-auto flex items-center gap-5 text-white [text-shadow:0_2px_8px_rgba(3,18,32,0.9)]">
          {nextBoat ? (
            <button
              disabled={busy || town.cash < nextBoat.upgradeCost}
              onClick={() => {
                sfx.build();
                onUpgradeBoat();
              }}
              className="flex items-center gap-1.5 text-xs font-black text-amber-300 transition hover:scale-105 disabled:opacity-45"
            >
              <ArrowUpCircle className="h-4 w-4" />
              <span>
                升级 Lv.{nextBoat.level} · ¥{nextBoat.upgradeCost.toLocaleString()}
              </span>
            </button>
          ) : (
            <span className="flex items-center gap-1 text-xs font-black text-amber-300">
              <Sparkles className="h-4 w-4" />
              满级远洋舰队
            </span>
          )}

          <button
            onClick={() => {
              sfx.click();
              setShowEncyclopedia((v) => !v);
            }}
            className={`flex items-center gap-1.5 text-xs font-black transition hover:scale-105 ${
              showEncyclopedia ? "text-cyan-300 underline underline-offset-4" : "text-white"
            }`}
          >
            <BookOpen className="h-4 w-4 text-cyan-300" />
            <span>
              渔获图鉴 {discoveredSet.size}/{FISH_SPECIES.length}
            </span>
          </button>

          <button
            onClick={() => {
              sfx.click();
              onClose();
            }}
            className="flex items-center gap-1 text-xs font-black text-white/90 transition hover:scale-105 hover:text-white"
          >
            <X className="h-5 w-5" />
            <span>返航回岛</span>
          </button>
        </div>
      </div>

      {/* CENTER-TOP LIVE SONAR VOYAGE TELEMETRY (ONLY WHILE AT SEA) */}
      {voy && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-10 flex -translate-x-1/2 flex-col items-center gap-1.5 text-center">
          <div className="flex items-center gap-3 text-xs font-black text-white [text-shadow:0_2px_8px_rgba(3,18,32,0.9)]">
            <span className="flex items-center gap-1 text-cyan-200">
              <Compass className="h-3.5 w-3.5 animate-spin" />
              {voyGround?.name}
            </span>
            <span className="font-mono text-amber-300">
              {voyReady
                ? allowEarlyClaim && voyRemainMs > 0
                  ? "鱼舱已满 · 可提前收网！"
                  : "已抵达渔汛终点！"
                : `剩余 ${Math.ceil(voyRemainMs / 1000)}s`}
            </span>
            <span className="text-emerald-300">
              手动网获 {scoopedCount} 尾 · 收益 +{skillBonusPct}%
            </span>
          </div>
          <div className="h-1.5 w-72 overflow-hidden rounded-full bg-white/20 backdrop-blur-xs">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                voyReady
                  ? "bg-gradient-to-r from-amber-300 to-emerald-400"
                  : "bg-gradient-to-r from-cyan-300 to-sky-400"
              }`}
              style={{ width: `${voyReady ? 100 : voyPct}%` }}
            />
          </div>
          <p className="text-[11px] font-semibold text-cyan-100/90 [text-shadow:0_1px_6px_rgba(3,18,32,0.9)]">
            移动指针/拖动控船 · 点击海面或按空格精准撒网，网住深海鱼群最高额外 +50% 暴击！
          </p>
        </div>
      )}

      {/* BOTTOM BORDERLESS MARITIME HELM & FISHING GROUND SELECTOR */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-10 flex flex-col items-center gap-3 px-4">
        {voy ? (
          <div className="pointer-events-auto flex items-center gap-6">
            <button
              type="button"
              onClick={() => triggerNetCast()}
              className="group flex items-center gap-2 rounded-full bg-cyan-500/85 px-6 py-3 text-sm font-black text-white shadow-[0_8px_28px_rgba(6,182,212,0.5)] backdrop-blur-md transition hover:scale-105 hover:bg-cyan-400 active:scale-95"
            >
              <Crosshair className="h-5 w-5 transition group-hover:rotate-45" />
              <span>精准撒网（空格）</span>
            </button>

            {voyReady && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  sfx.coin();
                  onClaim(skillBonusPct);
                }}
                className="flex animate-pulse items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-7 py-3 text-sm font-black text-[#2B1702] shadow-[0_8px_32px_rgba(245,158,11,0.6)] transition hover:scale-105 active:scale-95 disabled:opacity-50"
              >
                <Fish className="h-5 w-5" />
                <span>
                  起网满载归港{skillBonusPct > 0 ? ` (+${skillBonusPct}%)` : ""}！
                </span>
              </button>
            )}
          </div>
        ) : (
          <div className="pointer-events-auto flex flex-wrap items-end justify-center gap-6 sm:gap-10">
            {FISHING_GROUNDS.map((g) => {
              const unlocked = (fishing.boatLevel || 1) >= g.minBoatLevel;
              const durSec = Math.round(
                getFishingVoyageDurationMs(g.id, fishing.boatLevel || 1) / 1000
              );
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
                    setScoopedCount(0);
                    onDispatch(g.id);
                  }}
                  className={`group flex flex-col items-center gap-1 px-3 py-2 text-center transition ${
                    canSail
                      ? "hover:-translate-y-1.5 hover:scale-105 active:scale-95"
                      : "opacity-55"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-base font-black text-white [text-shadow:0_2px_10px_rgba(3,18,32,0.95)]">
                    {unlocked ? (
                      <Anchor
                        className="h-4 w-4"
                        style={{ color: g.accentColor === "#0EA5E9" ? "#67E8F9" : g.accentColor === "#EC4899" ? "#F9A8D4" : "#FDE047" }}
                      />
                    ) : (
                      <Lock className="h-4 w-4 text-slate-300" />
                    )}
                    <span>{g.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold text-cyan-100/90 [text-shadow:0_1px_6px_rgba(3,18,32,0.95)]">
                    <span className="flex items-center gap-0.5">
                      <Clock className="h-3 w-3" />
                      {durSec}s
                    </span>
                    <span>·</span>
                    <span className="font-mono text-amber-300">
                      {unlocked ? `扬帆 ¥${g.costCash}` : `需渔船 Lv.${g.minBoatLevel}`}
                    </span>
                  </div>
                  <span className="max-w-[190px] text-[10.5px] font-medium text-white/75 [text-shadow:0_1px_5px_rgba(3,18,32,0.95)]">
                    {g.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* BORDERLESS FLOATING CATCH CELEBRATION OVERLAY */}
      {showReceipt && fishing.lastCatch && !voy && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#031424]/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg space-y-5 rounded-3xl bg-[#072038]/85 p-6 text-center text-white shadow-[0_24px_64px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="space-y-1">
              <div className="text-xs font-bold tracking-widest text-cyan-300 uppercase">
                {fishing.lastCatch.groundName} · 满载归港
              </div>
              <div className="font-mono text-3xl font-black text-amber-300">
                +¥{fishing.lastCatch.totalValue.toLocaleString()}
              </div>
              <div className="text-xs font-semibold text-emerald-300">
                口碑 +{fishing.lastCatch.repBonus} · 全岛餐饮已激活「鲜鱼直供 +15%」
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2.5">
              {fishing.lastCatch.items.map((it) => (
                <div
                  key={it.speciesId}
                  className="flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2 text-xs font-bold backdrop-blur-md"
                >
                  <span className="text-lg">{it.emoji}</span>
                  <div className="text-left">
                    <div className={RARITY_GLOW[it.rarity].text}>
                      {it.name} ×{it.count}
                    </div>
                    <div className="font-mono text-[11px] text-amber-200/90">
                      +¥{it.totalValue} · {it.rarity}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-6 pt-2">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setShowReceipt(false);
                }}
                className="rounded-full bg-cyan-500 px-6 py-2.5 text-xs font-black text-white shadow-lg transition hover:scale-105 hover:bg-cyan-400"
              >
                继续出海捕捞
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onClose();
                }}
                className="text-xs font-black text-white/80 transition hover:text-white"
              >
                满载返岛
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SLEEK TRANSLUCENT MARINE ENCYCLOPEDIA DRAWER (ZERO HEAVY BORDERS) */}
      {showEncyclopedia && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-[#031424]/55 p-4 backdrop-blur-sm"
          onClick={() => setShowEncyclopedia(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#072038]/88 p-6 text-white shadow-2xl backdrop-blur-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white">
                  群岛海洋渔获图鉴
                </h3>
                <p className="text-xs text-cyan-200/80">
                  已点亮 {discoveredSet.size} / {FISH_SPECIES.length} 种海产 · 升级渔船解锁更深海域与传说鱼王
                </p>
              </div>
              <button
                onClick={() => setShowEncyclopedia(false)}
                className="p-1 text-white/75 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {FISH_SPECIES.map((sp) => {
                const seen = discoveredSet.has(sp.id);
                return (
                  <div
                    key={sp.id}
                    className={`rounded-2xl p-3 transition ${
                      seen ? "bg-white/10" : "bg-white/4 opacity-55"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className={seen ? RARITY_GLOW[sp.rarity].text : "text-slate-400"}>
                        {seen ? `${sp.emoji} ${sp.name}` : "❔ 未知海产"}
                      </span>
                      <span className="text-[10px] text-amber-200/90">
                        {sp.rarity}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-emerald-300/90">
                      {seen ? `市价约 ¥${sp.basePrice}` : "待捕获"}
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-cyan-100/70">
                      {seen ? sp.note : "探索更高阶渔场以解锁记录"}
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
