"use client";

import React, { useEffect, useRef } from "react";
import {
  FISHING_GROUNDS,
  GRID_SIZE,
  ISLAND_CLEAR_REQUIREMENTS,
  ISLAND_ORDER,
  ISLANDS,
  isCellUnlocked,
  LAND_TIERS,
  TILES,
  TOWN_THEMES,
  type IslandId,
  type TileKind,
  type TownThemeId,
} from "@/lib/game-config";
import {
  drawBuildingFallbackPlinth,
  drawFishingBoat,
  drawGrandCrossSeaBridge,
  drawGroundTile,
  drawIslandFoundation,
  drawIslandRimLandmarks,
  drawIsoDiamond,
  drawLockedIslandOverlay,
  drawMeadowDecor,
  drawOrganicIslandLandscape,
  drawPerimeterTree,
  drawRealisticIslandBase,
  drawRoadTile,
  drawTownPerson,
  type FishingBoatHitbox,
  type NeighborIslandHitbox,
} from "@/lib/town-renderer";
import type { TownDTO } from "./types";

export interface TownFxEvent {
  id: number;
  cellIndex: number;
  text: string;
  color: string;
  burst?: boolean;
}

export interface InteractEntityEvent {
  kind: "vip" | "tourist" | "balloon" | "bottle";
  cashDelta: number;
  repDelta: number;
  creditDelta: number;
  label: string;
}

interface Pedestrian {
  path: number[];
  stepIdx: number;
  t: number;
  speed: number;
  shirt: string;
  hair: string;
  carryingBag: boolean;
  isVip?: boolean;
  vipCooldown?: number;
  bubble?: string;
  bubbleTimer: number;
  offsetX: number;
  offsetY: number;
  lastX: number;
  lastY: number;
}

interface MapCollectible {
  id: number;
  kind: "balloon" | "bottle";
  x: number;
  y: number;
  vx: number;
  bobPhase: number;
  color: string;
}

interface FloatingCoin {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  size: number;
}

const SPRITE_KINDS: Exclude<TileKind, "road">[] = [
  "station",
  "villa",
  "cafe",
  "bakery",
  "ramen",
  "bookstore",
  "park",
  "boutique",
  "cinema",
  "onsen",
  "ferris",
  "monument",
];

// Scale factor relative to tileW so each 512x512 cobblestone base locks flush to the diamond tile
const SPRITE_SCALE: Record<Exclude<TileKind, "road">, number> = {
  station: 1.07,
  villa: 1.08,
  cafe: 1.07,
  bakery: 1.07,
  ramen: 1.07,
  bookstore: 1.07,
  park: 1.07,
  boutique: 1.07,
  cinema: 1.07,
  onsen: 1.09,
  ferris: 1.18,
  monument: 1.09,
};

// Warm handcrafted pedestrian wardrobe (no harsh neon colors)
const SHIRTS = [
  "#C9624B",
  "#4B779E",
  "#5F8D6B",
  "#D99B38",
  "#B56586",
  "#7B6D96",
  "#508E91",
  "#C77D4E",
];
const HAIRS = ["#2F2620", "#593E2B", "#825432", "#262C36", "#9E6A3B"];

// Grounded, calm, authentic everyday visitor whispers per building
const SHOP_BUBBLES: Record<TileKind, string[]> = {
  villa: ["推窗就能看海", "邻里间挺安静", "早安，海风真好", "花台开得不错"],
  cafe: ["手冲香气很醇", "靠窗位挺清净", "来杯冰海盐拿铁", "坐下歇一会儿"],
  bakery: ["刚出炉的麦香", "可颂外皮真酥", "买条法棍带走", "黄油味道很正"],
  ramen: ["高汤鲜得很透", "加颗溏心蛋吧", "热汤下肚真暖", "面条火候刚好"],
  bookstore: ["挑本画册回去", "书店里很安静", "翻会儿游记", "明信片挺别致"],
  park: ["微风吹着舒服", "喷泉边挺凉快", "停下来看会儿花", "光线照得真柔"],
  boutique: ["这件亚麻挺衬", "橱窗陈列讲究", "挑顶草帽戴上", "手工织品细致"],
  cinema: ["正好赶上开场", "买份焦糖爆米花", "怀旧影厅氛围好", "看完顺路逛逛"],
  onsen: ["泡完浑身轻松", "山泉热气暖人", "泉水挺滑润", "庭院清幽雅致"],
  ferris: ["能看见远方邻岛", "高处海风清凉", "全岛风景尽收", "光线洒在海面上"],
  monument: ["整点钟声浑厚", "在这拍张留影", "地标气派得很"],
  station: ["刚下班车过来", "慢慢沿街走走", "听朋友推荐来的"],
  road: ["石板路走着舒坦", "海浪声很治愈", "街景错落有致", "慢步逛逛挺好"],
};

const CROWDED_BUBBLES = ["前面排了会儿队", "店里客人不少", "稍等片刻吧"];
const PREMIUM_BUBBLES = ["价位偏高一些", "品质倒是不错", "偶尔犒劳自己"];

let lastPickedBubble = "";
function pickVariedBubble(pool: string[]): string {
  if (pool.length <= 1) return pool[0] || "好逛!";
  for (let tries = 0; tries < 4; tries++) {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick !== lastPickedBubble) {
      lastPickedBubble = pick;
      return pick;
    }
  }
  return pool[0];
}

const BASE_TILE_W = 98;
const ISO_RATIO = 0.577; // Exact 30-degree isometric ratio matching 3D dioramas
const BASE_GRID_W = BASE_TILE_W * GRID_SIZE;
const BASE_GRID_H = BASE_GRID_W * ISO_RATIO;

// Full-scale connected archipelago world anchor coordinates (in zoom=1 pixels)
const ISLAND_WORLD_ANCHOR: Record<IslandId, { x: number; y: number }> = {
  sunlit_main: { x: 0, y: 0 },
  sakura_onsen: { x: BASE_GRID_W * 1.66, y: -BASE_GRID_H * 0.12 },
  golden_harbor: { x: BASE_GRID_W * 3.32, y: BASE_GRID_H * 0.04 },
};

function getNearestIslandToCam(camX: number, camY: number): IslandId {
  let best: IslandId = "sunlit_main";
  let bestDist = Infinity;
  for (const id of ISLAND_ORDER) {
    const a = ISLAND_WORLD_ANCHOR[id];
    const d = Math.hypot(camX - a.x, camY - a.y);
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best;
}

function findRoadPath(
  startCell: number,
  targetCell: number,
  roadSet: Set<number>
): number[] {
  if (startCell === targetCell) return [startCell];
  const queue: number[][] = [[startCell]];
  const visited = new Set<number>([startCell]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const cur = path[path.length - 1];
    const r = Math.floor(cur / GRID_SIZE);
    const c = cur % GRID_SIZE;
    const nbs = [
      r > 0 ? (r - 1) * GRID_SIZE + c : -1,
      r < GRID_SIZE - 1 ? (r + 1) * GRID_SIZE + c : -1,
      c > 0 ? r * GRID_SIZE + (c - 1) : -1,
      c < GRID_SIZE - 1 ? r * GRID_SIZE + (c + 1) : -1,
    ];
    for (const nb of nbs) {
      if (nb < 0 || visited.has(nb)) continue;
      if (nb === targetCell) return [...path, nb];
      if (roadSet.has(nb)) {
        visited.add(nb);
        queue.push([...path, nb]);
      }
    }
  }
  return [startCell];
}

export function SunlitTownCanvas({
  town,
  theme,
  selectedCell,
  armedKind,
  movingFromCell = null,
  zoom,
  simSpeed,
  fxBatch,
  liveShopEarned = {},
  rushWaveTick = 0,
  onSelectCell,
  onPlaceArmed,
  onCancelArmed,
  onMoveCell,
  onCancelMove,
  onShopSale,
  onInteractEntity,
  onSelectNeighborIsland,
  onOpenFishing,
  onRequestExpand,
  onZoomChange,
  onMapInteract,
  showShopHud = true,
}: {
  town: TownDTO;
  theme: TownThemeId;
  selectedCell: number | null;
  armedKind: TileKind | null;
  movingFromCell?: number | null;
  zoom: number;
  simSpeed: 0 | 1 | 2;
  fxBatch: TownFxEvent[];
  liveShopEarned?: Record<number, number>;
  rushWaveTick?: number;
  onSelectCell: (cellIndex: number | null) => void;
  onPlaceArmed: (cellIndex: number) => void;
  onCancelArmed: () => void;
  onMoveCell?: (fromIndex: number, toIndex: number) => void;
  onCancelMove?: () => void;
  onShopSale?: (cellIndex: number, amount: number) => void;
  onInteractEntity?: (ev: InteractEntityEvent) => void;
  onSelectNeighborIsland?: (
    islandId: IslandId,
    unlocked: boolean,
    canUnlock?: boolean
  ) => void;
  onOpenFishing?: () => void;
  onRequestExpand: () => void;
  onZoomChange: (nextZoom: number) => void;
  onMapInteract?: () => void;
  showShopHud?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spritesRef = useRef<Partial<Record<TileKind, HTMLImageElement>>>({});
  const bgImagesRef = useRef<Partial<Record<TownThemeId, HTMLImageElement>>>({});
  const islandImagesRef = useRef<Partial<Record<IslandId, HTMLImageElement>>>({});
  const trawlerImgRef = useRef<HTMLImageElement | null>(null);
  const neighborHitboxesRef = useRef<NeighborIslandHitbox[]>([]);
  const fishingHitboxRef = useRef<FishingBoatHitbox | null>(null);
  const hoveredRef = useRef<number | null>(null);
  const mousePosRef = useRef({ x: -999, y: -999 });
  const initialAnchor =
    ISLAND_WORLD_ANCHOR[town.activeIsland || "sunlit_main"] || { x: 0, y: 0 };
  const camRef = useRef({ x: initialAnchor.x, y: initialAnchor.y - 12 });
  const camTargetRef = useRef<{ x: number; y: number } | null>(null);
  const bgWeightsRef = useRef<Record<TownThemeId, number>>({
    daylight: (town.activeIsland || "sunlit_main") === "sunlit_main" ? 1 : 0,
    sakura: town.activeIsland === "sakura_onsen" ? 1 : 0,
    sunset: town.activeIsland === "golden_harbor" ? 1 : 0,
  });
  const dragRef = useRef({
    down: false,
    moved: false,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
  });
  const walkersRef = useRef<Pedestrian[]>([]);
  const collectiblesRef = useRef<MapCollectible[]>([]);
  const collectibleSeqRef = useRef(1);
  const balloonSpawnedDayRef = useRef<number>(0);
  const hypeFramesRef = useRef(0);
  const lastRushTickRef = useRef(rushWaveTick);
  const coinsRef = useRef<FloatingCoin[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const petalsRef = useRef<Petal[]>([]);
  const lastFxIdRef = useRef(0);
  const prevLevelsRef = useRef<Record<number, number>>({});
  const popAnimRef = useRef<Record<number, number>>({});

  const propsRef = useRef({
    town,
    theme,
    selectedCell,
    armedKind,
    movingFromCell,
    zoom,
    simSpeed,
    liveShopEarned,
    onSelectCell,
    onPlaceArmed,
    onCancelArmed,
    onMoveCell,
    onCancelMove,
    onShopSale,
    onInteractEntity,
    onSelectNeighborIsland,
    onOpenFishing,
    onRequestExpand,
    onZoomChange,
    onMapInteract,
    showShopHud,
  });
  useEffect(() => {
    propsRef.current = {
      town,
      theme,
      selectedCell,
      armedKind,
      movingFromCell,
      zoom,
      simSpeed,
      liveShopEarned,
      onSelectCell,
      onPlaceArmed,
      onCancelArmed,
      onMoveCell,
      onCancelMove,
      onShopSale,
      onInteractEntity,
      onSelectNeighborIsland,
      onOpenFishing,
      onRequestExpand,
      onZoomChange,
      onMapInteract,
      showShopHud,
    };
  });

  // Load last daily gift-balloon day from localStorage so balloons strictly spawn once per game day
  useEffect(() => {
    try {
      const saved = Number(
        localStorage.getItem(`sunlit_balloon_day_v1::${town.id}`) || 0
      );
      if (Number.isFinite(saved) && saved > 0) {
        balloonSpawnedDayRef.current = saved;
      }
    } catch {
      // ignore storage errors
    }
  }, [town.id]);

  // Reset pedestrians when switching to a different island so they spawn on its roads
  // Reset pedestrians & smoothly glide camera only if far from newly active island
  useEffect(() => {
    walkersRef.current = [];
    const anchor =
      ISLAND_WORLD_ANCHOR[town.activeIsland || "sunlit_main"] || { x: 0, y: 0 };
    if (Math.hypot(camRef.current.x - anchor.x, camRef.current.y - anchor.y) > BASE_GRID_W * 0.72) {
      camTargetRef.current = { x: anchor.x, y: anchor.y - 12 };
    }
  }, [town.activeIsland]);

  // Trigger shopping rush wave when player rings the street bell!
  useEffect(() => {
    if (rushWaveTick <= lastRushTickRef.current) return;
    lastRushTickRef.current = rushWaveTick;
    hypeFramesRef.current = Math.max(hypeFramesRef.current, 660);
    const rushPhrases = ["听见街铃声了", "去前头瞧瞧", "正好逛逛小店", "街上热闹起来了"];
    for (let i = 0; i < walkersRef.current.length; i++) {
      if (i % 4 === 0) {
        walkersRef.current[i].bubble =
          rushPhrases[i % rushPhrases.length];
        walkersRef.current[i].bubbleTimer = 85;
      }
    }
  }, [rushWaveTick]);

  // Preload all 9 ornate 3D building PNG sprites + 3 cinematic 3D film island backdrops once
  useEffect(() => {
    const map: Partial<Record<TileKind, HTMLImageElement>> = {};
    for (const kind of SPRITE_KINDS) {
      const img = new Image();
      img.src = `./town/town-${kind}.png`;
      img.onload = () => {
        map[kind] = img;
        spritesRef.current = { ...spritesRef.current, [kind]: img };
      };
    }

    const bgSources: Record<TownThemeId, string> = {
      daylight: "./town/bg-sunlit_main.jpg",
      sakura: "./town/bg-sakura_onsen.jpg",
      sunset: "./town/bg-golden_harbor.jpg",
    };
    (Object.keys(bgSources) as TownThemeId[]).forEach((tid) => {
      const bg = new Image();
      bg.src = bgSources[tid];
      bg.onload = () => {
        bgImagesRef.current = { ...bgImagesRef.current, [tid]: bg };
      };
    });

    // Preload all 3 photorealistic 3D aerial island terrain landmasses + 3D fishing trawler
    const islandIds: IslandId[] = ["sunlit_main", "sakura_onsen", "golden_harbor"];
    islandIds.forEach((iid) => {
      const im = new Image();
      im.src = `./town/island-base-${iid}.png`;
      im.onload = () => {
        islandImagesRef.current = { ...islandImagesRef.current, [iid]: im };
      };
    });
    const trawler = new Image();
    trawler.src = "./town/fishing-trawler.png";
    trawler.onload = () => {
      trawlerImgRef.current = trawler;
    };
  }, []);

  // Detect building upgrades / new builds to trigger a juicy spring-bounce animation!
  useEffect(() => {
    const prev = prevLevelsRef.current;
    const next: Record<number, number> = {};
    for (const c of town.grid) {
      if (c.kind && c.level > 0) {
        next[c.cellIndex] = c.level;
        if (prev[c.cellIndex] !== undefined && c.level > prev[c.cellIndex]) {
          popAnimRef.current[c.cellIndex] = 1.0;
        }
      }
    }
    prevLevelsRef.current = next;
  }, [town.grid]);

  // Process incoming FX coin pops & confetti bursts
  useEffect(() => {
    if (!fxBatch || fxBatch.length === 0) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const curZoom = propsRef.current.zoom;
    const tileW = BASE_TILE_W * curZoom;
    const tileH = tileW * ISO_RATIO;
    const actAnchor =
      ISLAND_WORLD_ANCHOR[propsRef.current.town.activeIsland || "sunlit_main"] || {
        x: 0,
        y: 0,
      };
    const ox = w * 0.5 + (actAnchor.x - camRef.current.x) * curZoom;
    const oy =
      h * 0.5 -
      tileH * (GRID_SIZE / 2) +
      (actAnchor.y - camRef.current.y) * curZoom;

    for (const fx of fxBatch) {
      if (fx.id <= lastFxIdRef.current) continue;
      lastFxIdRef.current = fx.id;

      let sx = w * 0.5;
      let sy = h * 0.45;
      if (fx.cellIndex >= 0 && fx.cellIndex < GRID_SIZE * GRID_SIZE) {
        const r = Math.floor(fx.cellIndex / GRID_SIZE);
        const c = fx.cellIndex % GRID_SIZE;
        sx = ox + (c - r) * (tileW / 2);
        sy = oy + (c + r) * (tileH / 2) - 18 * curZoom;
      }

      coinsRef.current.push({
        x: sx,
        y: sy - 14,
        vy: -0.75,
        life: 0,
        maxLife: 86,
        text: fx.text,
        color: fx.color,
      });

      if (fx.burst) {
        for (let i = 0; i < 14; i++) {
          const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.25;
          const spd = 1.3 + Math.random() * 2.3;
          sparksRef.current.push({
            x: sx,
            y: sy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.6 - 1.6,
            life: 0,
            maxLife: 34 + Math.random() * 16,
            size: 2.8 + Math.random() * 2.2,
            color: i % 2 === 0 ? fx.color : "#FDE68A",
          });
        }
      }
    }
  }, [fxBatch]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

    const clouds = Array.from({ length: 6 }, (_, i) => ({
      x: (i * 290) % (width + 320),
      y: 46 + (i % 3) * 54,
      scale: 0.72 + (i % 3) * 0.26,
      speed: 0.14 + (i % 3) * 0.06,
    }));

    // Soft floating sakura petals for ambient life
    petalsRef.current = Array.from({ length: 18 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 0.35 + Math.random() * 0.45,
      vy: 0.25 + Math.random() * 0.35,
      rot: Math.random() * Math.PI * 2,
      size: 2.4 + Math.random() * 1.8,
    }));

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const getIslandLayout = (islandId: IslandId) => {
      const z = propsRef.current.zoom;
      const tileW = BASE_TILE_W * z;
      const tileH = tileW * ISO_RATIO;
      const anchor = ISLAND_WORLD_ANCHOR[islandId] || { x: 0, y: 0 };
      const ox = width * 0.5 + (anchor.x - camRef.current.x) * z;
      const oy =
        height * 0.5 -
        tileH * (GRID_SIZE / 2) +
        (anchor.y - camRef.current.y) * z;
      return { tileW, tileH, ox, oy, z };
    };

    const getLayout = () =>
      getIslandLayout(propsRef.current.town.activeIsland || "sunlit_main");

    const isoToScreen = (
      r: number,
      c: number,
      ox: number,
      oy: number,
      tileW: number,
      tileH: number
    ) => ({
      x: ox + (c - r) * (tileW / 2),
      y: oy + (c + r) * (tileH / 2),
    });

    const screenToCell = (
      mx: number,
      my: number,
      ox: number,
      oy: number,
      tileW: number,
      tileH: number
    ): number | null => {
      const dx = mx - ox;
      const dy = my - oy;
      const col = Math.floor(dx / tileW + dy / tileH);
      const row = Math.floor(dy / tileH - dx / tileW);
      if (row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE) {
        return row * GRID_SIZE + col;
      }
      return null;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      camTargetRef.current = null;
      dragRef.current = {
        down: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        origPanX: camRef.current.x,
        origPanY: camRef.current.y,
      };
    };

    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      mousePosRef.current = { x: mx, y: my };

      if (dragRef.current.down) {
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
          if (!dragRef.current.moved) {
            propsRef.current.onMapInteract?.();
          }
          dragRef.current.moved = true;
          const z = propsRef.current.zoom;
          camRef.current = {
            x: Math.max(
              -520,
              Math.min(BASE_GRID_W * 3.32 + 520, dragRef.current.origPanX - dx / z)
            ),
            y: Math.max(-440, Math.min(440, dragRef.current.origPanY - dy / z)),
          };
          canvas.style.cursor = "grabbing";
          return;
        }
      }

      const { tileW, tileH, ox, oy } = getLayout();
      const hit = screenToCell(mx, my, ox, oy, tileW, tileH);
      hoveredRef.current = hit;
      canvas.style.cursor =
        hit !== null
          ? propsRef.current.armedKind
            ? "crosshair"
            : "pointer"
          : "grab";
    };

    const tryInteractAt = (mx: number, my: number): boolean => {
      const { armedKind: armed, movingFromCell: movingFrom, town: curTown } = propsRef.current;
      if (armed || movingFrom !== null) return false;

      // 0a. Check Live Fishing Boat on the ocean!
      const fHit = fishingHitboxRef.current;
      if (fHit && Math.hypot(mx - fHit.x, my - fHit.y) <= fHit.radius) {
        propsRef.current.onOpenFishing?.();
        return true;
      }

      // 0b. Check Clickable Full-Scale Connected Neighboring Islands across the cross-sea bridges!
      for (const nb of neighborHitboxesRef.current) {
        if (Math.hypot(mx - nb.x, my - nb.y) <= nb.radius) {
          if (nb.unlocked) {
            const anchor = ISLAND_WORLD_ANCHOR[nb.islandId];
            camTargetRef.current = { x: anchor.x, y: anchor.y - 12 };
          }
          propsRef.current.onSelectNeighborIsland?.(
            nb.islandId,
            nb.unlocked,
            nb.canUnlock
          );
          return true;
        }
      }

      // 1. Check Sky Hot-Air Balloons & Sea Drift Bottles first!
      for (let i = collectiblesRef.current.length - 1; i >= 0; i--) {
        const col = collectiblesRef.current[i];
        const hitR = col.kind === "balloon" ? 30 : 24;
        if (Math.hypot(mx - col.x, my - col.y) <= hitR) {
          collectiblesRef.current.splice(i, 1);
          const isBalloon = col.kind === "balloon";
          const cashBonus = isBalloon
            ? 260 + Math.floor(Math.random() * 180)
            : 180 + Math.floor(Math.random() * 140);
          const creditBonus = isBalloon ? 1 : 0;
          const repBonus = isBalloon ? 0 : 1;
          const bottleNotes = [
            "「远方岛民寄语：祝贵街生意兴隆！」",
            "「海风捎来好评：咖啡香飘到海上了！」",
            "「漂流瓶藏宝图：附赠一袋金币！」",
          ];
          const note = bottleNotes[Math.floor(Math.random() * bottleNotes.length)];

          coinsRef.current.push({
            x: col.x,
            y: col.y - 12,
            vy: -0.8,
            life: 0,
            maxLife: 88,
            text: isBalloon ? `+¥${cashBonus} +1券!` : `+¥${cashBonus} 口碑+1`,
            color: isBalloon ? "#FDE047" : "#67E8F9",
          });
          for (let s = 0; s < 18; s++) {
            const ang = (Math.PI * 2 * s) / 18;
            sparksRef.current.push({
              x: col.x,
              y: col.y,
              vx: Math.cos(ang) * (1.8 + Math.random() * 2.2),
              vy: Math.sin(ang) * (1.8 + Math.random() * 2.2) - 1,
              life: 0,
              maxLife: 40,
              size: 3.4,
              color: isBalloon ? (s % 2 === 0 ? "#F43F5E" : "#FDE047") : "#38BDF8",
            });
          }
          propsRef.current.onInteractEntity?.({
            kind: col.kind,
            cashDelta: cashBonus,
            repDelta: repBonus,
            creditDelta: creditBonus,
            label: isBalloon
              ? `戳破晴空热气球礼盒，收获 +¥${cashBonus} 与 +1 免费庆典券！`
              : `拾取海面漂流瓶 ${note} +¥${cashBonus}、口碑 +1`,
          });
          return true;
        }
      }

      // 2. Check Golden-Crown VIP Bloggers!
      for (const wk of walkersRef.current) {
        if (!wk.isVip || (wk.vipCooldown ?? 0) > 0) continue;
        if (Math.hypot(mx - wk.lastX, my - (wk.lastY - 12)) <= 24) {
          wk.vipCooldown = 480;
          wk.isVip = false;
          wk.bubble = "五星好评必冲!!";
          wk.bubbleTimer = 110;
          hypeFramesRef.current = Math.max(hypeFramesRef.current, 900); // 15s VIP hype!
          const vipTip =
            curTown.activeIsland === "sakura_onsen"
              ? 520 + Math.floor(Math.random() * 180)
              : 380 + Math.floor(Math.random() * 160);
          coinsRef.current.push({
            x: wk.lastX,
            y: wk.lastY - 26,
            vy: -0.78,
            life: 0,
            maxLife: 92,
            text: `VIP打赏 +¥${vipTip}!`,
            color: "#FDE047",
          });
          for (let s = 0; s < 22; s++) {
            const ang = (Math.PI * 2 * s) / 22;
            sparksRef.current.push({
              x: wk.lastX,
              y: wk.lastY - 10,
              vx: Math.cos(ang) * (2.0 + Math.random() * 2.4),
              vy: Math.sin(ang) * (1.8 + Math.random() * 2) - 1.5,
              life: 0,
              maxLife: 44,
              size: 3.5,
              color: s % 2 === 0 ? "#FDE047" : "#FB7185",
            });
          }
          propsRef.current.onInteractEntity?.({
            kind: "vip",
            cashDelta: vipTip,
            repDelta: 2,
            creditDelta: 0,
            label: `接待金冠 VIP 探店博主，收获打赏 +¥${vipTip}、口碑 +2，全街进入 15 秒打卡热潮！`,
          });
          return true;
        }
      }

      // 3. Check Regular Strolling Tourists (only if not clicking directly on a building!)
      const { tileW, tileH, ox, oy } = getLayout();
      const hitTile = screenToCell(mx, my, ox, oy, tileW, tileH);
      const hitCellKind = hitTile !== null ? curTown.grid[hitTile]?.kind : null;
      if (!hitCellKind || hitCellKind === "road") {
        for (const wk of walkersRef.current) {
          if (Math.hypot(mx - wk.lastX, my - (wk.lastY - 8)) <= 16) {
            const tip = curTown.activeIsland === "sakura_onsen" ? 50 : 28;
            const greetings = [
              "掌柜你好呀~",
              "这街超好逛!",
              curTown.motto ? `「${curTown.motto.slice(0, 10)}」` : "五星好评!",
              "下次还来玩!",
            ];
            wk.bubble = greetings[Math.floor(Math.random() * greetings.length)];
            wk.bubbleTimer = 85;
            coinsRef.current.push({
              x: wk.lastX,
              y: wk.lastY - 20,
              vy: -0.7,
              life: 0,
              maxLife: 68,
              text: `♥ +¥${tip}`,
              color: "#F9A8D4",
            });
            propsRef.current.onInteractEntity?.({
              kind: "tourist",
              cashDelta: tip,
              repDelta: 0,
              creditDelta: 0,
              label: `与游客互动打招呼，收到开心小费 +¥${tip}`,
            });
            return true;
          }
        }
      }

      return false;
    };

    const syncFocusedIslandAfterPan = () => {
      const nearest = getNearestIslandToCam(camRef.current.x, camRef.current.y);
      const curTown = propsRef.current.town;
      if (nearest !== curTown.activeIsland) {
        const isl = curTown.islands.find((i) => i.id === nearest);
        if (isl?.unlocked) {
          propsRef.current.onSelectNeighborIsland?.(nearest, true, false);
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (!dragRef.current.down) return;
      const wasDragged = dragRef.current.moved;
      dragRef.current.down = false;
      if (wasDragged) {
        syncFocusedIslandAfterPan();
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (tryInteractAt(mx, my)) return;

      const { tileW, tileH, ox, oy } = getLayout();
      const hit = screenToCell(mx, my, ox, oy, tileW, tileH);
      const {
        town: curTown,
        armedKind: armed,
        movingFromCell: movingFrom,
      } = propsRef.current;

      if (hit === null) {
        if (movingFrom !== null) propsRef.current.onCancelMove?.();
        else if (armed) propsRef.current.onCancelArmed();
        else propsRef.current.onSelectCell(null);
        return;
      }

      if (!isCellUnlocked(hit, curTown.landTier)) {
        propsRef.current.onRequestExpand();
        return;
      }

      if (movingFrom !== null) {
        if (hit === movingFrom) propsRef.current.onCancelMove?.();
        else propsRef.current.onMoveCell?.(movingFrom, hit);
        return;
      }

      const cell = curTown.analysis.cells[hit];
      if (armed && !cell?.kind) {
        propsRef.current.onPlaceArmed(hit);
      } else {
        propsRef.current.onSelectCell(hit);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      propsRef.current.onMapInteract?.();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      const next = Math.max(
        0.65,
        Math.min(1.65, Number((propsRef.current.zoom + delta).toFixed(2)))
      );
      propsRef.current.onZoomChange(next);
    };

    const onContextMenu = (e: MouseEvent) => {
      if (propsRef.current.movingFromCell !== null) {
        e.preventDefault();
        propsRef.current.onCancelMove?.();
      } else if (propsRef.current.armedKind) {
        e.preventDefault();
        propsRef.current.onCancelArmed();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        camTargetRef.current = null;
        const touch = e.touches[0];
        dragRef.current = {
          down: true,
          moved: false,
          startX: touch.clientX,
          startY: touch.clientY,
          origPanX: camRef.current.x,
          origPanY: camRef.current.y,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1 && dragRef.current.down) {
        const touch = e.touches[0];
        const dx = touch.clientX - dragRef.current.startX;
        const dy = touch.clientY - dragRef.current.startY;
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
          e.preventDefault();
          if (!dragRef.current.moved) {
            propsRef.current.onMapInteract?.();
          }
          dragRef.current.moved = true;
          const z = propsRef.current.zoom;
          camRef.current = {
            x: Math.max(
              -520,
              Math.min(BASE_GRID_W * 3.32 + 520, dragRef.current.origPanX - dx / z)
            ),
            y: Math.max(-440, Math.min(440, dragRef.current.origPanY - dy / z)),
          };
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      const wasDragged = dragRef.current.moved;
      dragRef.current.down = false;
      if (wasDragged) {
        syncFocusedIslandAfterPan();
        return;
      }
      if (e.changedTouches.length === 0) return;
      const touch = e.changedTouches[0];
      const rect = canvas.getBoundingClientRect();
      const mx = touch.clientX - rect.left;
      const my = touch.clientY - rect.top;
      if (tryInteractAt(mx, my)) return;
      const { tileW, tileH, ox, oy } = getLayout();
      const hit = screenToCell(mx, my, ox, oy, tileW, tileH);
      const {
        town: curTown,
        armedKind: armed,
        movingFromCell: movingFrom,
      } = propsRef.current;

      if (hit === null) {
        if (movingFrom !== null) propsRef.current.onCancelMove?.();
        else if (armed) propsRef.current.onCancelArmed();
        else propsRef.current.onSelectCell(null);
        return;
      }
      if (!isCellUnlocked(hit, curTown.landTier)) {
        propsRef.current.onRequestExpand();
        return;
      }
      if (movingFrom !== null) {
        if (hit === movingFrom) propsRef.current.onCancelMove?.();
        else propsRef.current.onMoveCell?.(movingFrom, hit);
        return;
      }
      const cell = curTown.analysis.cells[hit];
      if (armed && !cell?.kind) {
        propsRef.current.onPlaceArmed(hit);
      } else {
        propsRef.current.onSelectCell(hit);
      }
    };

    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("touchstart", onTouchStart, { passive: true });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", onTouchEnd);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("contextmenu", onContextMenu);

    let t = 0;

    const spawnWalker = (
      roadSet: Set<number>,
      stationIdx: number,
      roadNodes: number[],
      initialSpread = false
    ): Pedestrian => {
      const start =
        initialSpread && roadNodes.length > 0
          ? roadNodes[Math.floor(Math.random() * roadNodes.length)]
          : stationIdx;
      const dest =
        roadNodes[Math.floor(Math.random() * roadNodes.length)] ?? stationIdx;
      const path = findRoadPath(start, dest, roadSet);
      const starterBubbles = [
        "今天海风很轻",
        "去前面小巷看看",
        "咖啡馆飘出香气",
        "石板街走着舒服",
      ];
      const hasVipAlready = walkersRef.current.some((w) => w.isVip);
      const makeVip = !hasVipAlready && Math.random() < 0.16;
      const giveInitialBubble = makeVip || (initialSpread && Math.random() < 0.18);
      return {
        path: path.length > 1 ? path : [start, dest],
        stepIdx: 0,
        t: Math.random(),
        speed: 0.011 + Math.random() * 0.009,
        shirt: makeVip ? "#D97706" : SHIRTS[Math.floor(Math.random() * SHIRTS.length)],
        hair: HAIRS[Math.floor(Math.random() * HAIRS.length)],
        carryingBag: initialSpread ? Math.random() < 0.35 : false,
        isVip: makeVip,
        vipCooldown: 0,
        bubble: makeVip
          ? "专栏评鉴师到访"
          : giveInitialBubble
          ? pickVariedBubble(starterBubbles)
          : undefined,
        bubbleTimer: makeVip ? 130 : giveInitialBubble ? 80 + Math.floor(Math.random() * 55) : 0,
        offsetX: (Math.random() - 0.5) * 24,
        offsetY: (Math.random() - 0.5) * 14,
        lastX: -999,
        lastY: -999,
      };
    };

    const draw3DSpriteAt = (
      kind: Exclude<TileKind, "road">,
      px: number,
      py: number,
      tileW: number,
      tileH: number,
      z: number,
      level: number,
      alpha = 1,
      cellIndex = -1,
      buildingIslandId?: IslandId
    ) => {
      const sprite = spritesRef.current[kind];
      const bIsland: IslandId =
        buildingIslandId || propsRef.current.town.activeIsland || "sunlit_main";
      ctx.save();
      ctx.globalAlpha = alpha;

      // Spring-pop bounce on upgrade!
      let popScale = 1;
      let popLift = 0;
      if (cellIndex >= 0 && popAnimRef.current[cellIndex] > 0) {
        const p = popAnimRef.current[cellIndex];
        popAnimRef.current[cellIndex] = Math.max(0, p - 0.035);
        popScale = 1 + Math.sin(p * Math.PI) * 0.14;
        popLift = Math.sin(p * Math.PI) * 9 * z;
      }

      const isUpgraded2 = alpha === 1 && level === 2;
      const isUpgraded3 = alpha === 1 && level >= 3;
      const terraceLift = isUpgraded3 ? 7.5 * z : isUpgraded2 ? 4 * z : 0;
      const tierScale = isUpgraded3 ? 1.13 : isUpgraded2 ? 1.06 : 1.0;

      // Ground contact shadow right under the cobblestone plinth
      ctx.fillStyle = isUpgraded3
        ? "rgba(42, 46, 28, 0.28)"
        : "rgba(38, 56, 36, 0.22)";
      drawIsoDiamond(
        ctx,
        px + 3 * z,
        py + 4 * z,
        tileW * (isUpgraded3 ? 1.03 : 0.96),
        tileH * (isUpgraded3 ? 1.03 : 0.96)
      );
      ctx.fill();

      // Lv.2 & Lv.3 Architectural Raised Terrace Pedestals (visible structural upgrade!)
      if (isUpgraded2 || isUpgraded3) {
        const hw = tileW * (isUpgraded3 ? 0.51 : 0.485);
        const hh = tileH * (isUpgraded3 ? 0.51 : 0.485);
        const topY = py + tileH * 0.5 - hh;
        const midY = py + tileH * 0.5;
        const botY = py + tileH * 0.5 + hh;

        // Left stone/marble riser face
        ctx.beginPath();
        ctx.moveTo(px - hw, midY - terraceLift);
        ctx.lineTo(px, botY - terraceLift);
        ctx.lineTo(px, botY + 2 * z);
        ctx.lineTo(px - hw, midY + 2 * z);
        ctx.closePath();
        ctx.fillStyle = isUpgraded3 ? "#EAE0CC" : "#D4C6AE";
        ctx.fill();
        ctx.strokeStyle = isUpgraded3 ? "#C49732" : "#9E8A6E";
        ctx.lineWidth = isUpgraded3 ? 1.4 * z : 1.0 * z;
        ctx.stroke();

        // Right stone/marble riser face
        ctx.beginPath();
        ctx.moveTo(px + hw, midY - terraceLift);
        ctx.lineTo(px, botY - terraceLift);
        ctx.lineTo(px, botY + 2 * z);
        ctx.lineTo(px + hw, midY + 2 * z);
        ctx.closePath();
        ctx.fillStyle = isUpgraded3 ? "#D5C7AE" : "#BFB095";
        ctx.fill();
        ctx.stroke();

        // Lv.3 Golden royal trim band & sunlit aura around the terrace!
        if (isUpgraded3) {
          ctx.beginPath();
          ctx.moveTo(px - hw, midY - terraceLift * 0.45);
          ctx.lineTo(px, botY - terraceLift * 0.45);
          ctx.lineTo(px + hw, midY - terraceLift * 0.45);
          ctx.strokeStyle = "#F5BE42";
          ctx.lineWidth = 2.1 * z;
          ctx.stroke();

          // Warm golden flagship floor glow
          const glow = ctx.createRadialGradient(
            px,
            midY - terraceLift,
            tileW * 0.1,
            px,
            midY - terraceLift,
            tileW * 0.58
          );
          glow.addColorStop(0, "rgba(253, 224, 71, 0.24)");
          glow.addColorStop(1, "rgba(253, 224, 71, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.ellipse(px, midY - terraceLift, tileW * 0.58, tileH * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Top terrace deck
        drawIsoDiamond(ctx, px, topY - terraceLift, hw * 2, hh * 2);
        ctx.fillStyle = isUpgraded3 ? "#FBF6EA" : "#EDE4D3";
        ctx.fill();
        ctx.strokeStyle = isUpgraded3 ? "#D4A439" : "#B8A88E";
        ctx.lineWidth = 1.1 * z;
        ctx.stroke();
      }

      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        const size = tileW * (SPRITE_SCALE[kind] ?? 1.07) * tierScale * popScale;
        const drawX = px - size / 2;
        const drawY =
          py + tileH + 3.5 * z - terraceLift - popLift - size * 0.985;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        // Lv.3 Cinema dual golden premiere searchlights behind roofline!
        if (isUpgraded3 && kind === "cinema") {
          ctx.save();
          const sweepA = Math.sin(t * 1.6) * 0.28;
          const sweepB = -Math.sin(t * 1.6 + 0.9) * 0.28;
          for (const [bx, ang] of [
            [px - size * 0.18, -0.35 + sweepA],
            [px + size * 0.18, 0.35 + sweepB],
          ]) {
            const by = drawY + size * 0.24;
            const beamLen = size * 0.72;
            const tipX = bx + Math.sin(ang) * beamLen;
            const tipY = by - Math.cos(ang) * beamLen;
            const bGrad = ctx.createLinearGradient(bx, by, tipX, tipY);
            bGrad.addColorStop(0, "rgba(254, 240, 138, 0.45)");
            bGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
            ctx.fillStyle = bGrad;
            ctx.beginPath();
            ctx.moveTo(bx - 3 * z, by);
            ctx.lineTo(bx + 3 * z, by);
            ctx.lineTo(tipX + 18 * z, tipY);
            ctx.lineTo(tipX - 18 * z, tipY);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        ctx.drawImage(sprite, drawX, drawY, size, size);

        // Island-Specific Architectural Characteristics on EVERY Building!
        if (alpha === 1) {
          if (bIsland === "sakura_onsen") {
            // Kyoto Sakura Onsen Style: glowing crimson paper lanterns (提灯) + drifting pink sakura petals around eaves!
            const glowPulse = 0.8 + 0.2 * Math.sin(t * 3.6 + px * 0.04);
            const lPts = [
              [px - tileW * 0.34, py + tileH * 0.42 - terraceLift],
              [px + tileW * 0.34, py + tileH * 0.42 - terraceLift],
            ];
            for (const [lx, ly] of lPts) {
              ctx.fillStyle = `rgba(251, 113, 133, ${0.32 * glowPulse})`;
              ctx.beginPath();
              ctx.arc(lx, ly - 5 * z, 6.2 * z, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#DC2626";
              ctx.beginPath();
              ctx.ellipse(lx, ly - 5 * z, 2.5 * z, 3.3 * z, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#FEF08A";
              ctx.beginPath();
              ctx.arc(lx, ly - 5 * z, 1.2 * z, 0, Math.PI * 2);
              ctx.fill();
            }
            // Delicate sakura petal drifting off the roofline
            const rawPet = (t * 0.42 + Math.abs(px) * 0.017) % 1;
            const pPhase = rawPet < 0 ? rawPet + 1 : rawPet;
            const petX = px + Math.sin(t * 2.1 + px) * size * 0.24;
            const petY = drawY + size * (0.28 + pPhase * 0.44);
            ctx.fillStyle = `rgba(251, 182, 206, ${Math.max(0, Math.sin(pPhase * Math.PI) * 0.88)})`;
            ctx.beginPath();
            ctx.ellipse(petX, petY, Math.max(0.5, 2.8 * z), Math.max(0.5, 1.5 * z), t + px, 0, Math.PI * 2);
            ctx.fill();
          } else if (bIsland === "golden_harbor") {
            // Golden Harbor Style: warm Mediterranean golden-hour rim shimmer + glowing brass port sconces!
            const sPulse = 0.78 + 0.22 * Math.sin(t * 3.8 + px * 0.03);
            const goldWash = ctx.createRadialGradient(
              px,
              drawY + size * 0.42,
              size * 0.06,
              px,
              drawY + size * 0.42,
              size * 0.48
            );
            goldWash.addColorStop(0, "rgba(254, 215, 102, 0.16)");
            goldWash.addColorStop(1, "rgba(254, 215, 102, 0)");
            ctx.fillStyle = goldWash;
            ctx.beginPath();
            ctx.arc(px, drawY + size * 0.42, size * 0.48, 0, Math.PI * 2);
            ctx.fill();

            const sPts = [
              [px - tileW * 0.36, py + tileH * 0.48 - terraceLift],
              [px + tileW * 0.36, py + tileH * 0.48 - terraceLift],
            ];
            for (const [sx, sy] of sPts) {
              ctx.fillStyle = `rgba(251, 191, 36, ${0.44 * sPulse})`;
              ctx.beginPath();
              ctx.arc(sx, sy - 6 * z, 5.5 * z, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#FFFBEB";
              ctx.beginPath();
              ctx.arc(sx, sy - 6 * z, 2.0 * z, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // Sunlit Main Island Style: crisp Mediterranean coastal azure-and-white awning trim & sea-breeze pennant dot!
            const cPts = [
              [px - tileW * 0.34, py + tileH * 0.56 - terraceLift],
              [px + tileW * 0.34, py + tileH * 0.56 - terraceLift],
            ];
            for (const [cx2, cy2] of cPts) {
              ctx.fillStyle = "#0EA5E9";
              ctx.beginPath();
              ctx.arc(cx2, cy2 - 2.5 * z, 2.2 * z, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#F0F9FF";
              ctx.beginPath();
              ctx.arc(cx2 - 0.5 * z, cy2 - 3 * z, 1.0 * z, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Subtle animated life & Lv.2 / Lv.3 Architectural Adornments on top of the 3D miniature!
        if (alpha === 1) {
          // Rising warm culinary / hot-spring steam (richer & double-plume at Lv.2/Lv.3!)
          if (
            kind === "cafe" ||
            kind === "bakery" ||
            kind === "ramen" ||
            kind === "onsen"
          ) {
            const plumes = level >= 2 || kind === "onsen" ? 2 : 1;
            for (let pi = 0; pi < plumes; pi++) {
              const rawPuff = (t * 0.55 + Math.abs(px) * 0.01 + pi * 0.48) % 1;
              const puff = rawPuff < 0 ? rawPuff + 1 : rawPuff;
              const stX =
                kind === "bakery"
                  ? px + size * 0.24
                  : kind === "onsen"
                  ? px + size * (0.14 + pi * 0.08)
                  : kind === "ramen"
                  ? px - size * 0.07
                  : px;
              const stY =
                kind === "onsen"
                  ? drawY + size * 0.62
                  : kind === "bakery"
                  ? drawY + size * 0.11
                  : drawY + size * 0.09;
              ctx.fillStyle =
                isUpgraded3
                  ? `rgba(255, 248, 220, ${(1 - puff) * 0.62})`
                  : `rgba(255, 252, 245, ${(1 - puff) * 0.52})`;
              ctx.beginPath();
              ctx.arc(
                stX + Math.sin(t * 2.2 + puff * 4 + pi) * 3.5 * z,
                stY - puff * 20 * z,
                Math.max(0.5, (2.6 + puff * 4.2) * z),
                0,
                Math.PI * 2
              );
              ctx.fill();
            }
          }

          // Lv.2 & Lv.3 Warm Glowing Brass Corner Lanterns on front terrace corners
          if (isUpgraded2 || isUpgraded3) {
            const lampPulse = 0.78 + 0.22 * Math.sin(t * 4 + px * 0.05);
            const corners = [
              [px - tileW * 0.41, py + tileH * 0.52 - terraceLift],
              [px + tileW * 0.41, py + tileH * 0.52 - terraceLift],
              [px, py + tileH * 0.94 - terraceLift],
            ];
            for (const [lx, ly] of corners) {
              // Tiny dark brass post
              ctx.strokeStyle = "#5C4329";
              ctx.lineWidth = 1.6 * z;
              ctx.beginPath();
              ctx.moveTo(lx, ly);
              ctx.lineTo(lx, ly - 7 * z);
              ctx.stroke();
              // Warm lantern halo
              ctx.fillStyle = `rgba(253, 224, 71, ${0.42 * lampPulse})`;
              ctx.beginPath();
              ctx.arc(lx, ly - 8 * z, 5.2 * z, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#FFF7CC";
              ctx.beginPath();
              ctx.arc(lx, ly - 8 * z, 2.0 * z, 0, Math.PI * 2);
              ctx.fill();
            }

            // Festive swaying pennant bunting along the upper eaves (Lv.2 coral-cream / Lv.3 royal gold-crimson!)
            const yEave = drawY + size * 0.42;
            const leftX = px - size * 0.26;
            const rightX = px + size * 0.26;
            const sag = 7 * z + Math.sin(t * 3 + px) * 1.1 * z;
            ctx.strokeStyle = isUpgraded3 ? "#D97706" : "#8A6342";
            ctx.lineWidth = 1.1 * z;
            ctx.beginPath();
            ctx.moveTo(leftX, yEave);
            ctx.quadraticCurveTo(px, yEave + sag, rightX, yEave);
            ctx.stroke();

            const flagColors = isUpgraded3
              ? ["#DC2626", "#F59E0B", "#FFFBEB", "#F59E0B", "#DC2626"]
              : ["#E06D53", "#FBBF24", "#FFFDF7", "#38BDF8", "#E06D53"];
            for (let fi = 0; fi < 5; fi++) {
              const u = (fi + 1) / 6;
              const fx = leftX + (rightX - leftX) * u;
              const fy = yEave + 4 * u * (1 - u) * sag;
              ctx.fillStyle = flagColors[fi];
              ctx.beginPath();
              ctx.moveTo(fx - 2.6 * z, fy);
              ctx.lineTo(fx + 2.6 * z, fy);
              ctx.lineTo(fx, fy + 5.2 * z);
              ctx.closePath();
              ctx.fill();
            }
          }

          // Lv.3 Flagship Rooftop Pennant Flags & Floating Golden Prestige Sparkles!
          if (isUpgraded3) {
            // Fluttering golden-crimson flagship spire pennant at rooftop apex
            const poleX =
              kind === "boutique" || kind === "bookstore"
                ? px
                : px + size * 0.16;
            const poleBaseY = drawY + size * 0.17;
            const wave = Math.sin(t * 5.2 + px) * 2.2 * z;
            ctx.strokeStyle = "#B45309";
            ctx.lineWidth = 1.8 * z;
            ctx.beginPath();
            ctx.moveTo(poleX, poleBaseY);
            ctx.lineTo(poleX, poleBaseY - 15 * z);
            ctx.stroke();

            ctx.fillStyle =
              kind === "bookstore"
                ? "#0D9488"
                : kind === "cafe"
                ? "#D97706"
                : "#DC2626";
            ctx.beginPath();
            ctx.moveTo(poleX, poleBaseY - 15 * z);
            ctx.lineTo(poleX + 13 * z, poleBaseY - 12 * z + wave);
            ctx.lineTo(poleX, poleBaseY - 8.5 * z);
            ctx.closePath();
            ctx.fill();

            // 3 Gentle rising golden sparkle motes around Lv.3 flagship
            for (let si = 0; si < 3; si++) {
              const rawSp = (t * 0.45 + si * 0.33 + Math.abs(px) * 0.01) % 1;
              const spPhase = rawSp < 0 ? rawSp + 1 : rawSp;
              const sx = px + Math.sin(si * 2.2 + t * 1.4) * size * 0.3;
              const sy = drawY + size * (0.65 - spPhase * 0.5);
              const sa = Math.sin(spPhase * Math.PI) * 0.9;
              ctx.fillStyle = `rgba(253, 224, 71, ${sa})`;
              const sr = 2.6 * z;
              ctx.beginPath();
              ctx.moveTo(sx, sy - sr);
              ctx.lineTo(sx + sr * 0.45, sy - sr * 0.45);
              ctx.lineTo(sx + sr, sy);
              ctx.lineTo(sx + sr * 0.45, sy + sr * 0.45);
              ctx.lineTo(sx, sy + sr);
              ctx.lineTo(sx - sr * 0.45, sy + sr * 0.45);
              ctx.lineTo(sx - sr, sy);
              ctx.lineTo(sx - sr * 0.45, sy - sr * 0.45);
              ctx.closePath();
              ctx.fill();
            }
          }

          // Crisp prestige star badge for upgraded Lv.2 / Lv.3 buildings
          if (level >= 2) {
            const stars = isUpgraded3 ? "★★★" : "★★";
            const badgeY = drawY + size * 0.08;
            ctx.font = `800 ${Math.round(9.5 * z)}px ui-sans-serif, system-ui, sans-serif`;
            const bw = ctx.measureText(stars).width + 12 * z;
            const bh = 15 * z;
            ctx.fillStyle = isUpgraded3
              ? "rgba(120, 53, 15, 0.92)"
              : "rgba(58, 45, 34, 0.84)";
            ctx.strokeStyle = isUpgraded3 ? "#FCD34D" : "rgba(252, 211, 77, 0.55)";
            ctx.lineWidth = isUpgraded3 ? 1.4 * z : 0.9 * z;
            ctx.beginPath();
            ctx.roundRect(px - bw / 2, badgeY - bh / 2, bw, bh, 7.5 * z);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#FDE047";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(stars, px, badgeY + 0.5);
          }
        }
      } else {
        drawBuildingFallbackPlinth(ctx, kind, px, py, tileW, tileH);
      }
      ctx.restore();
    };

    const render = () => {
      const speedMult = propsRef.current.simSpeed;
      t += 0.016 * (speedMult === 0 ? 0.25 : speedMult);
      const {
        town: curTown,
        selectedCell: selCell,
        armedKind: armed,
      } = propsRef.current;

      // Smooth camera glide when clicking a neighbor island or unlocking a new island
      if (camTargetRef.current && !dragRef.current.down) {
        const dx = camTargetRef.current.x - camRef.current.x;
        const dy = camTargetRef.current.y - camRef.current.y;
        if (Math.hypot(dx, dy) < 2) {
          camRef.current = { ...camTargetRef.current };
          camTargetRef.current = null;
        } else {
          camRef.current = {
            x: camRef.current.x + dx * 0.11,
            y: camRef.current.y + dy * 0.11,
          };
        }
      }

      // Dynamic Sky/Ocean Theme based on WHICH full-scale island the player panned over!
      const focusedIslandId = getNearestIslandToCam(camRef.current.x, camRef.current.y);
      const targetTheme: TownThemeId = ISLANDS[focusedIslandId].defaultTheme;
      const palette = TOWN_THEMES[targetTheme] || TOWN_THEMES.daylight;

      (["daylight", "sakura", "sunset"] as TownThemeId[]).forEach((tid) => {
        const goal = tid === targetTheme ? 1 : 0;
        bgWeightsRef.current[tid] += (goal - bgWeightsRef.current[tid]) * 0.055;
      });

      // 1. 3D Animated Film Panoramic Island Backdrops with Smooth Crossfade & Parallax!
      const drawBackdropImage = (img: HTMLImageElement, alpha: number) => {
        const bleed = 1.07 + Math.sin(t * 0.22) * 0.012;
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const viewAspect = width / height;
        let drawW = width * bleed;
        let drawH = height * bleed;
        if (viewAspect > imgAspect) {
          drawH = drawW / imgAspect;
        } else {
          drawW = drawH * imgAspect;
        }
        const paraX = Math.max(-34, Math.min(34, -(camRef.current.x - ISLAND_WORLD_ANCHOR[focusedIslandId].x) * 0.035));
        const paraY = Math.max(-22, Math.min(22, -camRef.current.y * 0.04));
        const bx = (width - drawW) / 2 + paraX;
        const by = (height - drawH) / 2 + paraY;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, bx, by, drawW, drawH);
        ctx.restore();
      };

      const primaryBg = bgImagesRef.current[targetTheme] || bgImagesRef.current.daylight;
      if (primaryBg && primaryBg.complete && primaryBg.naturalWidth > 0) {
        // Draw base layer solidly first, then crossfade any outgoing/incoming island atmosphere
        drawBackdropImage(primaryBg, 1);
        (["daylight", "sakura", "sunset"] as TownThemeId[]).forEach((tid) => {
          if (tid === targetTheme) return;
          const w = bgWeightsRef.current[tid];
          const im = bgImagesRef.current[tid];
          if (w > 0.02 && im && im.complete && im.naturalWidth > 0) {
            drawBackdropImage(im, w);
          }
        });

        // Volumetric breathing diagonal cinema god-rays across upper sky
        ctx.save();
        const rayAlpha = 0.08 + 0.04 * Math.sin(t * 0.7);
        const rayColor =
          targetTheme === "sunset"
            ? `rgba(255, 224, 150, ${rayAlpha * 1.35})`
            : targetTheme === "sakura"
            ? `rgba(255, 228, 240, ${rayAlpha * 1.2})`
            : `rgba(255, 252, 232, ${rayAlpha * 1.25})`;
        for (let ri = 0; ri < 3; ri++) {
          const rx = width * (0.14 + ri * 0.24) + Math.sin(t * 0.28 + ri) * 26;
          const rGrad = ctx.createLinearGradient(rx, 0, rx + width * 0.22, height * 0.65);
          rGrad.addColorStop(0, rayColor);
          rGrad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = rGrad;
          ctx.beginPath();
          ctx.moveTo(rx, 0);
          ctx.lineTo(rx + width * 0.09, 0);
          ctx.lineTo(rx + width * 0.34, height * 0.68);
          ctx.lineTo(rx + width * 0.14, height * 0.68);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Twinkling 3D ocean surface specular glints
        ctx.save();
        for (let gi = 0; gi < 26; gi++) {
          const gx = ((gi * 137.5 + t * 5) % width);
          const gy = height * 0.56 + ((gi * 53.7) % (height * 0.42));
          const tw = Math.max(0, Math.sin(t * 3.1 + gi * 1.9));
          if (tw < 0.35) continue;
          ctx.fillStyle =
            targetTheme === "sunset"
              ? `rgba(255, 244, 196, ${tw * 0.78})`
              : targetTheme === "sakura"
              ? `rgba(255, 240, 248, ${tw * 0.72})`
              : `rgba(255, 255, 255, ${tw * 0.75})`;
          ctx.beginPath();
          ctx.ellipse(gx, gy, (2.2 + tw * 3.2), 1.0, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Soft filmic edge vignette for theater depth
        const vig = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          Math.min(width, height) * 0.36,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.74
        );
        vig.addColorStop(0, "rgba(0, 0, 0, 0)");
        vig.addColorStop(
          1,
          targetTheme === "sunset"
            ? "rgba(48, 22, 12, 0.22)"
            : targetTheme === "sakura"
            ? "rgba(56, 28, 48, 0.14)"
            : "rgba(12, 42, 68, 0.16)"
        );
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, width, height);
      } else {
        const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
        skyGrad.addColorStop(0, palette.skyTop);
        skyGrad.addColorStop(0.52, palette.skyBottom);
        skyGrad.addColorStop(
          1,
          targetTheme === "sunset"
            ? "#F59E6C"
            : targetTheme === "sakura"
            ? "#A5D8F3"
            : "#82C6EC"
        );
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.fillStyle =
          targetTheme === "sunset"
            ? "rgba(255, 232, 198, 0.3)"
            : "rgba(255, 255, 255, 0.3)";
        for (const cl of clouds) {
          cl.x += cl.speed;
          if (cl.x > width + 180) cl.x = -160;
          const r = 20 * cl.scale;
          ctx.beginPath();
          ctx.arc(cl.x, cl.y, r, 0, Math.PI * 2);
          ctx.arc(cl.x + r * 0.9, cl.y - r * 0.2, r * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const activeIsland: IslandId = curTown.activeIsland || "sunlit_main";
      const { tileW, tileH, ox, oy, z } = getIslandLayout(activeIsland);
      const gridW = tileW * GRID_SIZE;
      const gridH = tileH * GRID_SIZE;
      const rimPadW = 46 * z;
      const rimPadH = rimPadW * ISO_RATIO;
      const islandW = gridW + rimPadW;
      const islandH = gridH + rimPadH;
      const islandTopY = oy - rimPadH * 0.5;
      const earthDepth = 30 * z;

      // 1b. Draw Grand Cross-Sea Arched Bridges connecting all 3 Full-Scale Islands!
      const l0 = getIslandLayout("sunlit_main");
      const l1 = getIslandLayout("sakura_onsen");
      const l2 = getIslandLayout("golden_harbor");
      const sumSakura = curTown.islands.find((i) => i.id === "sakura_onsen");
      const sumHarbor = curTown.islands.find((i) => i.id === "golden_harbor");
      drawGrandCrossSeaBridge(
        ctx,
        l0.ox + gridW * 0.68,
        l0.oy + gridH * 0.52,
        l1.ox - gridW * 0.68,
        l1.oy + gridH * 0.52,
        z,
        Boolean(sumSakura?.unlocked),
        t
      );
      drawGrandCrossSeaBridge(
        ctx,
        l1.ox + gridW * 0.68,
        l1.oy + gridH * 0.52,
        l2.ox - gridW * 0.68,
        l2.oy + gridH * 0.52,
        z,
        Boolean(sumHarbor?.unlocked),
        t
      );

      // 1c. Draw the OTHER 2 Connected Full-Scale Islands (Unlocked with live towns, or Locked "待开辟"!)
      const nextNeighborHitboxes: NeighborIslandHitbox[] = [];
      for (const otherId of ISLAND_ORDER) {
        if (otherId === activeIsland) continue;
        const otherLayout = getIslandLayout(otherId);
        // Cull only if completely far outside viewport
        if (
          otherLayout.ox + gridW * 1.1 < 0 ||
          otherLayout.ox - gridW * 1.1 > width
        ) {
          continue;
        }
        const islSummary = curTown.islands.find((i) => i.id === otherId);
        const otherImg = islandImagesRef.current[otherId];
        if (otherImg && otherImg.complete && otherImg.naturalWidth > 0) {
          drawRealisticIslandBase(
            ctx,
            otherImg,
            otherLayout.ox,
            otherLayout.oy,
            gridW,
            gridH,
            z,
            otherId,
            t
          );
        }

        if (islSummary?.unlocked) {
          // Render this connected island's REAL built roads & 3D buildings at full 1:1 scale!
          const oGrid = islSummary.grid || [];
          for (let sum = 0; sum <= (GRID_SIZE - 1) * 2; sum++) {
            for (let r = 0; r < GRID_SIZE; r++) {
              const c = sum - r;
              if (c < 0 || c >= GRID_SIZE) continue;
              const idx = r * GRID_SIZE + c;
              const cell = oGrid[idx];
              const pt = isoToScreen(
                r,
                c,
                otherLayout.ox,
                otherLayout.oy,
                tileW,
                tileH
              );
              if (cell?.kind === "road") {
                const isW = (rr: number, cc: number) => {
                  if (rr < 0 || rr >= GRID_SIZE || cc < 0 || cc >= GRID_SIZE)
                    return false;
                  const k = oGrid[rr * GRID_SIZE + cc]?.kind;
                  return k === "road" || k === "station";
                };
                drawRoadTile(
                  ctx,
                  pt.x,
                  pt.y,
                  tileW,
                  tileH,
                  {
                    n: isW(r - 1, c),
                    s: isW(r + 1, c),
                    e: isW(r, c + 1),
                    w: isW(r, c - 1),
                  },
                  otherId
                );
              } else {
                drawGroundTile(
                  ctx,
                  pt.x,
                  pt.y,
                  tileW,
                  tileH,
                  r,
                  c,
                  isCellUnlocked(idx, islSummary.landTier),
                  otherId,
                  true,
                  false
                );
              }
            }
          }
          for (let sum = 0; sum <= (GRID_SIZE - 1) * 2; sum++) {
            for (let r = 0; r < GRID_SIZE; r++) {
              const c = sum - r;
              if (c < 0 || c >= GRID_SIZE) continue;
              const idx = r * GRID_SIZE + c;
              const cell = oGrid[idx];
              if (cell?.kind && cell.kind !== "road" && cell.level > 0) {
                const pt = isoToScreen(
                  r,
                  c,
                  otherLayout.ox,
                  otherLayout.oy,
                  tileW,
                  tileH
                );
                draw3DSpriteAt(
                  cell.kind,
                  pt.x,
                  pt.y,
                  tileW,
                  tileH,
                  z,
                  cell.level,
                  1,
                  -1,
                  otherId
                );
              }
            }
          }

          // Refined serif island crest above unlocked neighbor big island
          ctx.save();
          ctx.font = `700 ${Math.max(13, Math.round(15.5 * z))}px "Songti SC", "Noto Serif SC", "STSong", Georgia, serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.shadowColor = "rgba(8, 28, 48, 0.55)";
          ctx.shadowBlur = 8 * z;
          ctx.fillStyle = "#FFFDF8";
          ctx.fillText(islSummary.name, otherLayout.ox, otherLayout.oy - 22 * z);
          ctx.restore();

          nextNeighborHitboxes.push({
            islandId: otherId,
            x: otherLayout.ox,
            y: otherLayout.oy + gridH * 0.5,
            radius: gridW * 0.48,
            unlocked: true,
            canUnlock: false,
          });
        } else {
          // Locked ("待开辟") full-scale island with sequential clearing progress banner!
          const prevIslandId =
            otherId === "sakura_onsen" ? "sunlit_main" : "sakura_onsen";
          const prevSummary = curTown.islands.find((i) => i.id === prevIslandId);
          const prevLandOk = (prevSummary?.landTier ?? 0) >= ISLAND_CLEAR_REQUIREMENTS.minLandTier;
          const prevBld = prevSummary?.buildingCount ?? 0;
          const prereqText = `需先打通「${prevSummary?.name || ISLANDS[prevIslandId].name}」（${
            prevLandOk ? "10×10✓" : "待扩满10×10"
          } · 建筑 ${prevBld}/${ISLAND_CLEAR_REQUIREMENTS.minBuildings}）`;

          drawLockedIslandOverlay(
            ctx,
            otherLayout.ox,
            otherLayout.oy + gridH * 0.5,
            gridW,
            gridH,
            z,
            {
              name: ISLANDS[otherId].name,
              subtitle: ISLANDS[otherId].subtitle,
              canUnlock: Boolean(islSummary?.canUnlock),
              unlockCash: ISLANDS[otherId].unlockCash,
              prereqText,
            },
            t
          );

          nextNeighborHitboxes.push({
            islandId: otherId,
            x: otherLayout.ox,
            y: otherLayout.oy + gridH * 0.5,
            radius: gridW * 0.45,
            unlocked: false,
            canUnlock: Boolean(islSummary?.canUnlock),
          });
        }
      }
      neighborHitboxesRef.current = nextNeighborHitboxes;

      // 1d. Render the ACTIVE Full-Scale Island Terrain!
      const realisticIslandImg = islandImagesRef.current[activeIsland];
      const hasRealisticTerrain = Boolean(
        realisticIslandImg &&
          realisticIslandImg.complete &&
          realisticIslandImg.naturalWidth > 0
      );

      if (hasRealisticTerrain && realisticIslandImg) {
        drawRealisticIslandBase(
          ctx,
          realisticIslandImg,
          ox,
          oy,
          gridW,
          gridH,
          z,
          activeIsland,
          t
        );
      } else {
        drawOrganicIslandLandscape(
          ctx,
          ox,
          islandTopY,
          islandW,
          islandH,
          earthDepth,
          z,
          activeIsland,
          t
        );
        drawIslandFoundation(
          ctx,
          ox,
          islandTopY,
          islandW,
          islandH,
          earthDepth,
          z,
          activeIsland,
          t
        );

        // Back perimeter flora fallback before PNG loads
        const backTreeOffsets: {
          r: number;
          c: number;
          v: "oak" | "cypress" | "sakura" | "bamboo" | "citrus";
        }[] =
          activeIsland === "sakura_onsen"
            ? [
                { r: -0.42, c: 1.3, v: "sakura" },
                { r: -0.42, c: 3.1, v: "bamboo" },
                { r: -0.42, c: 6.3, v: "sakura" },
                { r: -0.42, c: 8.3, v: "bamboo" },
                { r: 1.5, c: -0.42, v: "bamboo" },
                { r: 4.3, c: -0.42, v: "sakura" },
                { r: 7.4, c: -0.42, v: "sakura" },
              ]
            : activeIsland === "golden_harbor"
            ? [
                { r: -0.42, c: 1.4, v: "cypress" },
                { r: -0.42, c: 3.1, v: "citrus" },
                { r: -0.42, c: 6.4, v: "cypress" },
                { r: -0.42, c: 8.2, v: "citrus" },
                { r: 1.5, c: -0.42, v: "citrus" },
                { r: 4.2, c: -0.42, v: "cypress" },
                { r: 7.4, c: -0.42, v: "citrus" },
              ]
            : [
                { r: -0.42, c: 1.4, v: "oak" },
                { r: -0.42, c: 3.1, v: "cypress" },
                { r: -0.42, c: 6.4, v: "sakura" },
                { r: -0.42, c: 8.2, v: "oak" },
                { r: 1.5, c: -0.42, v: "cypress" },
                { r: 4.2, c: -0.42, v: "sakura" },
                { r: 7.4, c: -0.42, v: "oak" },
              ];
        for (const bt of backTreeOffsets) {
          const pt = isoToScreen(bt.r, bt.c, ox, oy, tileW, tileH);
          drawPerimeterTree(ctx, pt.x, pt.y + tileH * 0.5, z * 0.94, bt.v, t);
        }
      }

      // 2. Draw all 10x10 Ground Tiles (bespoke island turf, flagstones & micro-details!)
      const hovered = hoveredRef.current;
      const roadSet = new Set(curTown.analysis.roadNetworkIndices);

      for (let sum = 0; sum <= (GRID_SIZE - 1) * 2; sum++) {
        for (let r = 0; r < GRID_SIZE; r++) {
          const c = sum - r;
          if (c < 0 || c >= GRID_SIZE) continue;
          const idx = r * GRID_SIZE + c;
          const pt = isoToScreen(r, c, ox, oy, tileW, tileH);
          const unlocked = isCellUnlocked(idx, curTown.landTier);
          const cell = curTown.analysis.cells[idx];
          const isHov = idx === hovered;
          const isSel = idx === selCell;

          if (cell?.kind === "road") {
            const isWalkable = (rr: number, cc: number) => {
              if (rr < 0 || rr >= GRID_SIZE || cc < 0 || cc >= GRID_SIZE)
                return false;
              const k = curTown.grid[rr * GRID_SIZE + cc]?.kind;
              return k === "road" || k === "station";
            };
            drawRoadTile(
              ctx,
              pt.x,
              pt.y,
              tileW,
              tileH,
              {
                n: isWalkable(r - 1, c),
                s: isWalkable(r + 1, c),
                e: isWalkable(r, c + 1),
                w: isWalkable(r, c - 1),
              },
              activeIsland
            );
          } else {
            drawGroundTile(
              ctx,
              pt.x,
              pt.y,
              tileW,
              tileH,
              r,
              c,
              unlocked,
              activeIsland,
              hasRealisticTerrain,
              Boolean(armed || propsRef.current.movingFromCell !== null)
            );
            if (!hasRealisticTerrain) {
              if (!unlocked) {
                drawMeadowDecor(
                  ctx,
                  pt.x,
                  pt.y,
                  tileW,
                  tileH,
                  idx + 11,
                  false,
                  activeIsland
                );
              } else if (!cell?.kind) {
                drawMeadowDecor(
                  ctx,
                  pt.x,
                  pt.y,
                  tileW,
                  tileH,
                  idx + 3,
                  true,
                  activeIsland
                );
              }
            }
          }

          if (isSel || isHov || idx === propsRef.current.movingFromCell) {
            drawIsoDiamond(ctx, pt.x, pt.y, tileW, tileH);
            const isMoveSrc = idx === propsRef.current.movingFromCell;
            const isMoveDest =
              propsRef.current.movingFromCell !== null &&
              isHov &&
              unlocked &&
              !isMoveSrc;
            ctx.fillStyle = !unlocked
              ? "rgba(245, 158, 11, 0.18)"
              : isMoveSrc
              ? "rgba(14, 165, 233, 0.28)"
              : isMoveDest
              ? "rgba(56, 189, 248, 0.28)"
              : isSel
              ? "rgba(252, 211, 77, 0.28)"
              : "rgba(255, 255, 255, 0.22)";
            ctx.fill();
            ctx.save();
            ctx.strokeStyle = isMoveSrc
              ? "#0284C7"
              : isMoveDest
              ? "#0EA5E9"
              : isSel
              ? "#D97706"
              : "rgba(255,255,255,0.9)";
            ctx.lineWidth = isMoveSrc || isMoveDest ? 2.6 : isSel ? 2.2 : 1.4;
            if (isMoveSrc) {
              ctx.setLineDash([6, 4]);
            }
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Draw subtle neat timber boundary frame around currently unlocked zone if not max tier
      if (curTown.landTier < 2) {
        const spec = LAND_TIERS[curTown.landTier];
        const topPt = isoToScreen(spec.min, spec.min, ox, oy, tileW, tileH);
        const rightPt = isoToScreen(spec.min, spec.max + 1, ox, oy, tileW, tileH);
        const botPt = isoToScreen(spec.max + 1, spec.max + 1, ox, oy, tileW, tileH);
        const leftPt = isoToScreen(spec.max + 1, spec.min, ox, oy, tileW, tileH);
        ctx.save();
        ctx.strokeStyle = "rgba(138, 102, 66, 0.65)";
        ctx.lineWidth = 2 * z;
        ctx.setLineDash([6 * z, 4 * z]);
        ctx.beginPath();
        ctx.moveTo(topPt.x, topPt.y);
        ctx.lineTo(rightPt.x, rightPt.y);
        ctx.lineTo(botPt.x, botPt.y);
        ctx.lineTo(leftPt.x, leftPt.y);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      // 3. Update & Bucket Lively Pedestrians along the Cobblestone Street
      const stationCell = curTown.grid.find((c) => c.kind === "station");
      const stationIdx = stationCell ? stationCell.cellIndex : 24;
      const roadNodes = curTown.analysis.roadNetworkIndices;
      const desiredWalkers = Math.min(
        34,
        Math.max(10, Math.round(curTown.analysis.totalVisitors * 0.32))
      );

      const isInitialFill = walkersRef.current.length === 0;
      while (walkersRef.current.length < desiredWalkers && roadNodes.length > 0) {
        walkersRef.current.push(
          spawnWalker(roadSet, stationIdx, roadNodes, isInitialFill)
        );
      }
      if (walkersRef.current.length > desiredWalkers) {
        walkersRef.current.length = desiredWalkers;
      }

      const walkerBuckets = new Map<
        number,
        {
          x: number;
          y: number;
          shirt: string;
          hair: string;
          carryingBag: boolean;
          isVip?: boolean;
          walkPhase: number;
          bubble?: string;
        }[]
      >();

      if (hypeFramesRef.current > 0) hypeFramesRef.current--;
      const hypeActive = hypeFramesRef.current > 0;

      // Ensure at least 1 gleaming VIP blogger patrols the street periodically
      if (
        walkersRef.current.length >= 6 &&
        !walkersRef.current.some((w) => w.isVip) &&
        Math.random() < 0.008
      ) {
        const candidate = walkersRef.current.find((w) => (w.vipCooldown ?? 0) <= 0);
        if (candidate) {
          candidate.isVip = true;
          candidate.shirt = "#D97706";
          candidate.bubble = "金冠VIP来探店!";
          candidate.bubbleTimer = 140;
        }
      }

      for (const wk of walkersRef.current) {
        if ((wk.vipCooldown ?? 0) > 0) wk.vipCooldown!--;
        if (speedMult > 0) {
          wk.t += wk.speed * speedMult * (hypeActive ? 1.45 : 1.0);
        }
        if (wk.bubbleTimer > 0) {
          wk.bubbleTimer--;
          if (wk.bubbleTimer === 0) wk.bubble = undefined;
        }

        if (wk.t >= 1) {
          wk.t = 0;
          wk.stepIdx++;
          if (wk.stepIdx >= wk.path.length - 1) {
            const arrivedCell = wk.path[wk.path.length - 1];
            const r = Math.floor(arrivedCell / GRID_SIZE);
            const c = arrivedCell % GRID_SIZE;
            const adj = [
              r > 0 ? (r - 1) * GRID_SIZE + c : -1,
              r < GRID_SIZE - 1 ? (r + 1) * GRID_SIZE + c : -1,
              c > 0 ? r * GRID_SIZE + (c - 1) : -1,
              c < GRID_SIZE - 1 ? r * GRID_SIZE + (c + 1) : -1,
            ];
            const nearbyList = adj
              .filter((n) => n >= 0)
              .map((n) => curTown.analysis.cells[n])
              .filter((cl) => Boolean(cl?.kind && cl.kind !== "road"));
            const nearbyShop = nearbyList.find(
              (cl) => cl?.kind && TILES[cl.kind].isShop && cl.connectedToRoad
            );
            const nearbyAny = nearbyShop || nearbyList[0];

            if (nearbyShop && nearbyShop.kind) {
              wk.carryingBag = true;
              // Real-time dynamic per-customer purchase (boosted during VIP/Bell Rush!)
              if (speedMult > 0 && Math.random() < (hypeActive ? 0.72 : 0.42)) {
                const def = TILES[nearbyShop.kind];
                const variance = 0.78 + Math.random() * 0.44;
                const priceMult =
                  nearbyShop.pricing === "premium"
                    ? 1.32
                    : nearbyShop.pricing === "budget"
                    ? 0.85
                    : 1.0;
                const comboMult = 1 + (nearbyShop.comboBonusPct || 0) / 100;
                const lvlMult = 1 + (nearbyShop.level - 1) * 0.35;
                const dynamicSale = Math.max(
                  12,
                  Math.round(
                    def.baseTicket *
                      priceMult *
                      comboMult *
                      lvlMult *
                      variance
                  )
                );

                // Pop floating golden coin right over the building that just made a sale!
                const sr = Math.floor(nearbyShop.cellIndex / GRID_SIZE);
                const scCol = nearbyShop.cellIndex % GRID_SIZE;
                const sPt = isoToScreen(sr, scCol, ox, oy, tileW, tileH);
                coinsRef.current.push({
                  x: sPt.x + (Math.random() - 0.5) * 18 * z,
                  y: sPt.y - 16 * z,
                  vy: -0.65,
                  life: 0,
                  maxLife: 62,
                  text: `+¥${dynamicSale}`,
                  color: "#FDE047",
                });
                propsRef.current.onShopSale?.(nearbyShop.cellIndex, dynamicSale);
              }

              // Varied personality-filled speech bubbles per shop type & condition!
              if (Math.random() < 0.46) {
                const pool =
                  nearbyShop.mood === "偏贵"
                    ? PREMIUM_BUBBLES
                    : nearbyShop.crowded && Math.random() < 0.45
                    ? CROWDED_BUBBLES
                    : SHOP_BUBBLES[nearbyShop.kind] || SHOP_BUBBLES.road;
                wk.bubble = pickVariedBubble(pool);
                wk.bubbleTimer = 78;
              }
            } else if (nearbyAny && nearbyAny.kind && Math.random() < 0.32) {
              wk.bubble = pickVariedBubble(
                SHOP_BUBBLES[nearbyAny.kind] || SHOP_BUBBLES.road
              );
              wk.bubbleTimer = 72;
            } else if (Math.random() < 0.18) {
              wk.bubble = pickVariedBubble(SHOP_BUBBLES.road);
              wk.bubbleTimer = 68;
            }

            const nextDest =
              roadNodes[Math.floor(Math.random() * roadNodes.length)] ??
              stationIdx;
            const nextPath = findRoadPath(arrivedCell, nextDest, roadSet);
            wk.path = nextPath.length > 1 ? nextPath : [arrivedCell, nextDest];
            wk.stepIdx = 0;
          }
        }

        const c0 = wk.path[wk.stepIdx] ?? stationIdx;
        const c1 = wk.path[wk.stepIdx + 1] ?? c0;
        const r0 = Math.floor(c0 / GRID_SIZE);
        const col0 = c0 % GRID_SIZE;
        const r1 = Math.floor(c1 / GRID_SIZE);
        const col1 = c1 % GRID_SIZE;
        const curR = r0 + (r1 - r0) * wk.t;
        const curC = col0 + (col1 - col0) * wk.t;
        const pos = isoToScreen(curR, curC, ox, oy, tileW, tileH);
        const bucket = Math.min(
          (GRID_SIZE - 1) * 2,
          Math.max(0, Math.round(curR + curC))
        );
        const wx = pos.x + wk.offsetX * z;
        const wy = pos.y + tileH * 0.56 + wk.offsetY * z;
        wk.lastX = wx;
        wk.lastY = wy;
        const arr = walkerBuckets.get(bucket) || [];
        arr.push({
          x: wx,
          y: wy,
          shirt: wk.shirt,
          hair: wk.hair,
          carryingBag: wk.carryingBag,
          isVip: wk.isVip,
          walkPhase: t * 10 + wk.offsetX,
          bubble: wk.bubble,
        });
        walkerBuckets.set(bucket, arr);
      }

      // 4. Painter's Depth Sort: Interleave 3D Building Sprites & Walking Pedestrians!
      const deferredTooltips: {
        x: number;
        y: number;
        text: string;
        kind: "warn" | "crowd" | "info";
      }[] = [];
      const shopHudTags: {
        x: number;
        y: number;
        revText: string;
        mood: string;
        moodColor: string;
        staff: number;
      }[] = [];
      const shownBubbles: { x: number; y: number }[] = [];

      for (let sum = 0; sum <= (GRID_SIZE - 1) * 2; sum++) {
        for (let r = 0; r < GRID_SIZE; r++) {
          const c = sum - r;
          if (c < 0 || c >= GRID_SIZE) continue;
          const idx = r * GRID_SIZE + c;
          const cell = curTown.analysis.cells[idx];
          const pt = isoToScreen(r, c, ox, oy, tileW, tileH);

          if (cell?.kind && cell.kind !== "road") {
            draw3DSpriteAt(
              cell.kind,
              pt.x,
              pt.y,
              tileW,
              tileH,
              z,
              cell.level,
              1,
              idx
            );

            if (propsRef.current.showShopHud && TILES[cell.kind].isShop) {
              const moodColor =
                cell.mood === "未通道路" || cell.mood === "偏贵"
                  ? "#DC2626"
                  : cell.mood === "排队拥挤"
                  ? "#D97706"
                  : cell.mood === "旺铺"
                  ? "#15803D"
                  : "#4B779E";
              const shortMood =
                cell.mood === "未通道路"
                  ? "断路"
                  : cell.mood === "排队拥挤"
                  ? "拥挤"
                  : cell.mood;
              const liveTotal = propsRef.current.liveShopEarned[idx] || 0;
              shopHudTags.push({
                x: pt.x,
                y: pt.y + tileH + 5 * z,
                revText:
                  liveTotal > 0
                    ? `实收¥${liveTotal}`
                    : `预¥${cell.projectedRevenue}`,
                mood: shortMood,
                moodColor,
                staff: cell.staff,
              });
            }

            if (
              propsRef.current.movingFromCell !== null &&
              idx === hovered &&
              isCellUnlocked(idx, curTown.landTier) &&
              idx !== propsRef.current.movingFromCell
            ) {
              const def = TILES[cell.kind];
              deferredTooltips.push({
                x: pt.x,
                y: pt.y - 34 * z,
                text: `点击与「${def.shortName}」互换位置`,
                kind: "info",
              });
            } else if (idx === hovered || idx === selCell) {
              const def = TILES[cell.kind];
              const liveTotal = propsRef.current.liveShopEarned[idx] || 0;
              const suffix =
                cell.mood === "未通道路"
                  ? " · 未通步行街"
                  : cell.mood === "排队拥挤"
                  ? " · 排队中"
                  : def.isShop
                  ? liveTotal > 0
                    ? ` · 实收¥${liveTotal}`
                    : ` · 预+¥${cell.projectedRevenue}`
                  : "";
              deferredTooltips.push({
                x: pt.x,
                y: pt.y - 34 * z,
                text: def.isShop
                  ? `${def.shortName} Lv.${cell.level}${suffix}`
                  : def.name,
                kind:
                  cell.mood === "未通道路"
                    ? "warn"
                    : cell.mood === "排队拥挤"
                    ? "crowd"
                    : "info",
              });
            } else if (cell.mood === "未通道路" || cell.mood === "排队拥挤") {
              // Subtle compact corner pip so ornate 3D rooftops stay 100% unobstructed
              deferredTooltips.push({
                x: pt.x + tileW * 0.28,
                y: pt.y - 10 * z,
                text: cell.mood === "未通道路" ? "!" : "+",
                kind: cell.mood === "未通道路" ? "warn" : "crowd",
              });
            }
          } else if (
            propsRef.current.movingFromCell !== null &&
            idx === hovered &&
            isCellUnlocked(idx, curTown.landTier) &&
            idx !== propsRef.current.movingFromCell
          ) {
            const srcCell =
              curTown.grid[propsRef.current.movingFromCell];
            if (srcCell?.kind) {
              if (srcCell.kind === "road") {
                ctx.save();
                ctx.globalAlpha = 0.78;
                drawRoadTile(ctx, pt.x, pt.y, tileW, tileH, {
                  n: true,
                  s: true,
                  e: true,
                  w: true,
                });
                ctx.restore();
              } else {
                draw3DSpriteAt(
                  srcCell.kind,
                  pt.x,
                  pt.y,
                  tileW,
                  tileH,
                  z,
                  srcCell.level || 1,
                  0.76
                );
              }
              deferredTooltips.push({
                x: pt.x,
                y: pt.y - 26 * z,
                text:
                  cell?.kind === "road"
                    ? "点击与「步行街」互换位置"
                    : "点击移到此处",
                kind: "info",
              });
            }
          } else if (
            armed &&
            idx === hovered &&
            isCellUnlocked(idx, curTown.landTier) &&
            !cell?.kind
          ) {
            if (armed === "road") {
              ctx.save();
              ctx.globalAlpha = 0.72;
              drawRoadTile(ctx, pt.x, pt.y, tileW, tileH, {
                n: true,
                s: true,
                e: true,
                w: true,
              });
              ctx.restore();
            } else {
              draw3DSpriteAt(armed, pt.x, pt.y, tileW, tileH, z, 1, 0.74);
            }
          }
        }

        const rowWalkers = walkerBuckets.get(sum);
        if (rowWalkers) {
          for (const w of rowWalkers) {
            if (w.isVip) {
              // Pulsing golden VIP aura ring under their feet!
              const pulse = 0.7 + 0.3 * Math.sin(t * 6);
              ctx.save();
              ctx.strokeStyle = `rgba(250, 204, 21, ${0.85 * pulse})`;
              ctx.lineWidth = 2.2 * z;
              ctx.beginPath();
              ctx.ellipse(w.x, w.y + 1 * z, 11 * z, 5.5 * z, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
            // Spatial de-overlap: keep at most 3 calm, readable visitor whispers on screen at once!
            let displayBubble: string | undefined = undefined;
            if (w.bubble && shownBubbles.length < 3) {
              const overlaps = shownBubbles.some(
                (b) => Math.abs(b.x - w.x) < 120 && Math.abs(b.y - w.y) < 42
              );
              if (!overlaps) {
                displayBubble = w.bubble;
                shownBubbles.push({ x: w.x, y: w.y });
              }
            }
            drawTownPerson(
              ctx,
              w.x,
              w.y,
              w.shirt,
              w.hair,
              w.carryingBag,
              w.walkPhase,
              z,
              displayBubble
            );
            if (w.isVip) {
              // Floating golden crown emblem above VIP blogger (clickable!)
              const cy = w.y - 24 * z + Math.sin(t * 5) * 2 * z;
              ctx.save();
              ctx.fillStyle = "#FACC15";
              ctx.strokeStyle = "#92400E";
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(w.x - 5.5 * z, cy + 2 * z);
              ctx.lineTo(w.x - 6.5 * z, cy - 3.5 * z);
              ctx.lineTo(w.x - 2.2 * z, cy - 0.5 * z);
              ctx.lineTo(w.x, cy - 5 * z);
              ctx.lineTo(w.x + 2.2 * z, cy - 0.5 * z);
              ctx.lineTo(w.x + 6.5 * z, cy - 3.5 * z);
              ctx.lineTo(w.x + 5.5 * z, cy + 2 * z);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }
          }
        }
      }

      // Front perimeter flora & rim landmarks fallback ONLY when photorealistic terrain PNG is not yet loaded
      if (!hasRealisticTerrain) {
        const frontTrees: {
          r: number;
          c: number;
          v: "oak" | "cypress" | "sakura" | "bamboo" | "citrus";
        }[] =
          activeIsland === "sakura_onsen"
            ? [
                { r: 9.52, c: 2.3, v: "sakura" },
                { r: 9.52, c: 6.7, v: "bamboo" },
                { r: 2.5, c: 9.52, v: "sakura" },
                { r: 6.8, c: 9.52, v: "sakura" },
              ]
            : activeIsland === "golden_harbor"
            ? [
                { r: 9.52, c: 2.3, v: "citrus" },
                { r: 9.52, c: 6.7, v: "cypress" },
                { r: 2.5, c: 9.52, v: "cypress" },
                { r: 6.8, c: 9.52, v: "citrus" },
              ]
            : [
                { r: 9.52, c: 2.3, v: "sakura" },
                { r: 9.52, c: 6.7, v: "cypress" },
                { r: 2.5, c: 9.52, v: "oak" },
                { r: 6.8, c: 9.52, v: "sakura" },
              ];
        for (const ft of frontTrees) {
          const pt = isoToScreen(ft.r, ft.c, ox, oy, tileW, tileH);
          drawPerimeterTree(ctx, pt.x, pt.y + tileH * 0.5, z * 0.96, ft.v, t);
        }

        drawIslandRimLandmarks(
          ctx,
          ox,
          islandTopY,
          islandW,
          islandH,
          z,
          activeIsland,
          t
        );
      }

      // Live Animated Deep-Sea Fishing Trawler Boat moored / sailing off the active island's bay!
      const fState = curTown.fishing;
      const nowMs = Date.now();
      const activeVoy = fState?.activeVoyage;
      const boatStatus: {
        boatLevel: number;
        state: "idle" | "sailing" | "ready";
        remainSec: number;
        groundName?: string;
      } = activeVoy
        ? nowMs >= activeVoy.endsAt
          ? {
              boatLevel: fState.boatLevel || 1,
              state: "ready",
              remainSec: 0,
              groundName: FISHING_GROUNDS.find((g) => g.id === activeVoy.groundId)?.name,
            }
          : {
              boatLevel: fState.boatLevel || 1,
              state: "sailing",
              remainSec: Math.max(1, Math.ceil((activeVoy.endsAt - nowMs) / 1000)),
              groundName: FISHING_GROUNDS.find((g) => g.id === activeVoy.groundId)?.name,
            }
        : {
            boatLevel: fState?.boatLevel || 1,
            state: "idle",
            remainSec: 0,
          };

      fishingHitboxRef.current = drawFishingBoat(
        ctx,
        ox - gridW * 0.44,
        oy + gridH * 1.03,
        z,
        boatStatus,
        t,
        trawlerImgRef.current || undefined
      );

      // 5. Crisp Floating Tooltips & Compact Status Pips (never obstructing 3D rooftops)
      for (const tip of deferredTooltips) {
        ctx.save();
        const isPip = tip.text.length === 1;
        if (isPip) {
          ctx.fillStyle = tip.kind === "warn" ? "#DC2626" : "#D97706";
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#FFFBF2";
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = "#FFFFFF";
          ctx.font = "800 10.5px ui-sans-serif, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tip.text, tip.x, tip.y + 0.5);
        } else {
          ctx.font = "700 11px ui-sans-serif, system-ui, sans-serif";
          const tw = ctx.measureText(tip.text).width + 16;
          const bg =
            tip.kind === "warn"
              ? "#DC2626"
              : tip.kind === "crowd"
              ? "#D97706"
              : "rgba(255, 251, 242, 0.96)";
          const fg = tip.kind === "info" ? "#3A2D22" : "#FFFFFF";
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.roundRect(tip.x - tw / 2, tip.y - 9, tw, 20, 10);
          ctx.fill();
          if (tip.kind === "info") {
            ctx.strokeStyle = "#8A7155";
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
          ctx.fillStyle = fg;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tip.text, tip.x, tip.y + 1);
        }
        ctx.restore();
      }

      // 5b. Quiet, Refined Per-Shop Status & Revenue Micro-Tags (borderless soft shadow)
      if (propsRef.current.showShopHud && z >= 0.78) {
        const sc = Math.max(0.82, Math.min(1.08, z));
        for (const tag of shopHudTags) {
          ctx.save();
          ctx.font = `600 ${Math.round(9.2 * sc)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
          const label = `${tag.mood} ${tag.revText}`;
          const tw = ctx.measureText(label).width;
          const staffW = 14 * sc;
          const pw = tw + staffW + 14 * sc;
          const ph = 15.5 * sc;
          const bx = tag.x - pw / 2;
          const by = tag.y - ph / 2;

          ctx.shadowColor = "rgba(24, 18, 12, 0.14)";
          ctx.shadowBlur = 6 * sc;
          ctx.fillStyle = "rgba(255, 252, 246, 0.86)";
          ctx.beginPath();
          ctx.roundRect(bx, by, pw, ph, 7.5 * sc);
          ctx.fill();
          ctx.shadowColor = "transparent";

          // Status dot
          ctx.fillStyle = tag.moodColor;
          ctx.beginPath();
          ctx.arc(bx + 6.5 * sc, tag.y, 2.6 * sc, 0, Math.PI * 2);
          ctx.fill();

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = tag.moodColor;
          ctx.fillText(tag.mood, bx + 11.5 * sc, tag.y + 0.4);
          const moodW = ctx.measureText(tag.mood + " ").width;
          ctx.fillStyle = "#1E6B40";
          ctx.fillText(tag.revText, bx + 11.5 * sc + moodW, tag.y + 0.4);

          const dotStart = bx + pw - 14.5 * sc;
          for (let di = 0; di < 3; di++) {
            ctx.fillStyle = di < tag.staff ? "#0284C7" : "rgba(180, 165, 142, 0.45)";
            ctx.beginPath();
            ctx.arc(dotStart + di * 4.5 * sc, tag.y, 1.7 * sc, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // 6b. Interactive Sky Hot-Air Balloon (STRICTLY ONCE PER GAME DAY!) & Gentle Sea Drift Bottles
      const hasBalloonNow = collectiblesRef.current.some((c) => c.kind === "balloon");
      const hasBottleNow = collectiblesRef.current.some((c) => c.kind === "bottle");

      if (
        speedMult > 0 &&
        !hasBalloonNow &&
        curTown.day > balloonSpawnedDayRef.current &&
        Math.random() < 0.012
      ) {
        balloonSpawnedDayRef.current = curTown.day;
        try {
          localStorage.setItem(
            `sunlit_balloon_day_v1::${curTown.id}`,
            String(curTown.day)
          );
        } catch {
          // ignore
        }
        const fromLeft = Math.random() < 0.5;
        collectibleSeqRef.current += 1;
        collectiblesRef.current.push({
          id: collectibleSeqRef.current,
          kind: "balloon",
          x: fromLeft ? -36 : width + 36,
          y: height * (0.18 + Math.random() * 0.12),
          vx: (fromLeft ? 1 : -1) * 0.42,
          bobPhase: Math.random() * Math.PI * 2,
          color: ["#EF4444", "#F59E0B", "#EC4899", "#0EA5E9"][
            curTown.day % 4
          ],
        });
      } else if (
        speedMult > 0 &&
        !hasBottleNow &&
        Math.random() < 0.0022
      ) {
        const fromLeft = Math.random() < 0.5;
        collectibleSeqRef.current += 1;
        collectiblesRef.current.push({
          id: collectibleSeqRef.current,
          kind: "bottle",
          x: fromLeft ? -36 : width + 36,
          y: height * (0.77 + Math.random() * 0.1),
          vx: (fromLeft ? 1 : -1) * 0.3,
          bobPhase: Math.random() * Math.PI * 2,
          color: "#38BDF8",
        });
      }

      const nextCollectibles: MapCollectible[] = [];
      for (const col of collectiblesRef.current) {
        if (speedMult > 0) {
          col.x += col.vx * speedMult;
          col.bobPhase += 0.045;
        }
        if (col.x < -70 || col.x > width + 70) continue;
        const drawY = col.y + Math.sin(col.bobPhase) * 4.5;
        const isHovCol =
          Math.hypot(mousePosRef.current.x - col.x, mousePosRef.current.y - drawY) <=
          (col.kind === "balloon" ? 30 : 24);

        ctx.save();
        if (col.kind === "balloon") {
          // Soft warm halo
          const halo = ctx.createRadialGradient(col.x, drawY, 4, col.x, drawY, 30);
          halo.addColorStop(0, "rgba(253, 224, 71, 0.38)");
          halo.addColorStop(1, "rgba(253, 224, 71, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(col.x, drawY, 30, 0, Math.PI * 2);
          ctx.fill();

          // Balloon canopy
          ctx.fillStyle = col.color;
          ctx.beginPath();
          ctx.arc(col.x, drawY - 4, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#FFFBF2";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(col.x, drawY - 4, 7.5, 16, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Ropes & golden gift basket
          ctx.strokeStyle = "#78350F";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(col.x - 5, drawY + 11);
          ctx.lineTo(col.x - 3.5, drawY + 19);
          ctx.moveTo(col.x + 5, drawY + 11);
          ctx.lineTo(col.x + 3.5, drawY + 19);
          ctx.stroke();
          ctx.fillStyle = "#F59E0B";
          ctx.fillRect(col.x - 6, drawY + 18, 12, 8);
          ctx.strokeStyle = "#FFFBEB";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(col.x - 6, drawY + 18, 12, 8);

          // Tiny clickable badge
          ctx.font = "800 10px ui-sans-serif, system-ui, sans-serif";
          const lbl = isHovCol ? "点我拆礼盒!" : "礼盒气球";
          const lw = ctx.measureText(lbl).width + 10;
          ctx.fillStyle = "rgba(255, 251, 242, 0.94)";
          ctx.beginPath();
          ctx.roundRect(col.x - lw / 2, drawY - 33, lw, 16, 8);
          ctx.fill();
          ctx.fillStyle = "#B45309";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(lbl, col.x, drawY - 25);
        } else {
          // Sea Drift Bottle bobbing on ocean ripples!
          ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(col.x, drawY + 7, 16 + Math.sin(col.bobPhase) * 2, 5, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.translate(col.x, drawY);
          ctx.rotate(-0.35 + Math.sin(col.bobPhase) * 0.12);
          ctx.fillStyle = "rgba(186, 230, 253, 0.92)";
          ctx.strokeStyle = "#0284C7";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(-9, -6, 18, 12, 5);
          ctx.fill();
          ctx.stroke();
          // Cork & golden letter inside
          ctx.fillStyle = "#D97706";
          ctx.fillRect(9, -3, 5, 6);
          ctx.fillStyle = "#FEF08A";
          ctx.fillRect(-5, -2.5, 9, 5);
          ctx.restore();

          ctx.save();
          ctx.font = "800 10px ui-sans-serif, system-ui, sans-serif";
          const lbl = isHovCol ? "点我拾漂流瓶!" : "漂流瓶";
          const lw = ctx.measureText(lbl).width + 10;
          ctx.fillStyle = "rgba(240, 249, 255, 0.94)";
          ctx.beginPath();
          ctx.roundRect(col.x - lw / 2, drawY - 25, lw, 16, 8);
          ctx.fill();
          ctx.fillStyle = "#0369A1";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(lbl, col.x, drawY - 17);
        }
        ctx.restore();
        nextCollectibles.push(col);
      }
      collectiblesRef.current = nextCollectibles;

      // 7. Gentle Floating Sakura Petals (always subtle, richer when focused on Sakura Onsen Island)
      const petalCount =
        targetTheme === "sakura" || focusedIslandId === "sakura_onsen"
          ? 22
          : 7;
      ctx.save();
      for (let i = 0; i < petalCount; i++) {
        const p = petalsRef.current[i];
        if (!p) continue;
        p.x += p.vx + Math.sin(t + i) * 0.25;
        p.y += p.vy;
        p.rot += 0.025;
        if (p.x > width + 20) p.x = -20;
        if (p.y > height + 20) {
          p.y = -20;
          p.x = Math.random() * width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle =
          targetTheme === "sunset"
            ? "rgba(254, 215, 170, 0.65)"
            : "rgba(251, 182, 206, 0.72)";
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // 8. Sunset Golden Warm Wash
      if (targetTheme === "sunset") {
        ctx.fillStyle = "rgba(251, 146, 60, 0.07)";
        ctx.fillRect(0, 0, width, height);
      }

      // 9. Festival Fireworks if active
      if (curTown.festivalActive && Math.random() < 0.05) {
        const fx = width * (0.2 + Math.random() * 0.6);
        const fy = height * (0.14 + Math.random() * 0.24);
        const fCol = SHIRTS[Math.floor(Math.random() * SHIRTS.length)];
        for (let i = 0; i < 16; i++) {
          const ang = (Math.PI * 2 * i) / 16;
          sparksRef.current.push({
            x: fx,
            y: fy,
            vx: Math.cos(ang) * (1.8 + Math.random() * 2),
            vy: Math.sin(ang) * (1.8 + Math.random() * 2),
            life: 0,
            maxLife: 40,
            size: 3,
            color: fCol,
          });
        }
      }

      // 10. Sparks & Floating Coin Labels
      const nextSparks: Spark[] = [];
      for (const s of sparksRef.current) {
        s.life++;
        if (s.life >= s.maxLife) continue;
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.05;
        const a = 1 - s.life / s.maxLife;
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * a, 0, Math.PI * 2);
        ctx.fill();
        nextSparks.push(s);
      }
      ctx.globalAlpha = 1;
      sparksRef.current = nextSparks;

      const nextCoins: FloatingCoin[] = [];
      for (const cn of coinsRef.current) {
        cn.life++;
        if (cn.life >= cn.maxLife) continue;
        cn.y += cn.vy;
        const a =
          cn.life < 10
            ? cn.life / 10
            : Math.max(0, 1 - (cn.life - 45) / (cn.maxLife - 45));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = "800 15px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = "#3A2D22";
        ctx.strokeText(cn.text, cn.x, cn.y);
        ctx.fillStyle = cn.color;
        ctx.fillText(cn.text, cn.x, cn.y);
        ctx.restore();
        nextCoins.push(cn);
      }
      coinsRef.current = nextCoins;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("contextmenu", onContextMenu);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-0 h-screen w-screen select-none"
    />
  );
}
