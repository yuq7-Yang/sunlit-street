"use client";

import React, { useEffect, useRef } from "react";
import { TILES, type TileKind } from "@/lib/game-config";
import { drawProcedural3DBuilding, drawRoadTile } from "@/lib/town-renderer";

function RoadIconCanvas({ size }: { size: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const tileW = size * 0.86;
    const tileH = tileW * 0.577;
    drawRoadTile(ctx, size / 2, (size - tileH) / 2, tileW, tileH, {
      n: true,
      s: true,
      e: true,
      w: true,
    });
  }, [size]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className="pointer-events-none shrink-0"
    />
  );
}

function ProceduralBuildingIconCanvas({
  kind,
  size,
}: {
  kind: "villa" | "onsen";
  size: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const tileW = size * 0.96;
    const tileH = tileW * 0.577;
    const z = size / 68;
    drawProcedural3DBuilding(
      ctx,
      kind,
      size / 2,
      size * 0.44,
      tileW,
      tileH,
      z,
      1,
      1.2
    );
  }, [kind, size]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className="pointer-events-none shrink-0 drop-shadow-[0_2px_3px_rgba(45,35,25,0.22)]"
    />
  );
}

export function TownThumbIcon({
  kind,
  size = 46,
}: {
  kind: TileKind;
  size?: number;
}) {
  if (kind === "road") {
    return <RoadIconCanvas size={size} />;
  }
  if (kind === "villa" || kind === "onsen") {
    return <ProceduralBuildingIconCanvas kind={kind} size={size} />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`./town/town-${kind}.png`}
      alt={TILES[kind].shortName}
      width={size}
      height={size}
      draggable={false}
      style={{ width: size, height: size }}
      className="pointer-events-none shrink-0 object-contain drop-shadow-[0_2px_3px_rgba(45,35,25,0.22)]"
    />
  );
}
