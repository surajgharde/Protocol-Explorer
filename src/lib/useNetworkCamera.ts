"use client";

import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Protocol } from "@/data/types";
import { DEFAULT_PITCH, radians } from "./iso";
import { layoutNetwork, type Frame } from "./networkLayout";
import { tourMotion, type Tour, type TourPosition } from "./packetTour";

const home = { yaw: 0, pitch: DEFAULT_PITCH, zoom: 100, panX: 0, panY: 0 };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Ease between framing the whole floor and framing one device. Orbit and
 * zoom updates outside that transition always follow the pointer immediately. */
function useFrame(target: Frame, mode: Tour | "inspect" | null) {
  const previous = useRef(mode);
  const current = useRef(target);
  const [moving, setMoving] = useState<Frame | null>(null);
  useLayoutEffect(() => {
    const animate = previous.current !== mode;
    previous.current = mode;
    if (!animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = target;
      setMoving(null);
      return;
    }
    const start = performance.now();
    const from = current.current;
    let request = 0;
    function update(now: number) {
      const t = clamp((now - start) / 440, 0, 1);
      const ease = t * t * (3 - 2 * t);
      current.current = {
        x: from.x + (target.x - from.x) * ease,
        y: from.y + (target.y - from.y) * ease,
        scale: from.scale + (target.scale - from.scale) * ease,
      };
      setMoving(t < 1 ? current.current : null);
      if (t < 1) request = requestAnimationFrame(update);
    }
    update(start);
    return () => cancelAnimationFrame(request);
  }, [target, mode]);
  return moving ?? target;
}

type Drag = {
  x: number;
  y: number;
  view: typeof home;
  moved: boolean;
  pan: boolean;
  id: number;
};

export function useNetworkCamera(
  protocol: Protocol, width: number, height: number, selected: string | null, tracking: TourPosition | null,
) {
  const [view, setView] = useState(home);
  const [detailZoom, setDetailZoom] = useState(100);
  const drag = useRef<Drag | null>(null);
  const { yaw, pitch, panX, panY } = view;
  const closeUp = Boolean(selected || tracking);
  const zoom = closeUp ? detailZoom : view.zoom;
  const layout = useMemo(() => layoutNetwork(protocol, width, height, yaw, pitch),
    [protocol, width, height, yaw, pitch]);
  const stacked = height >= 360 && (width < 466 || (width < 580 && height >= width));
  const cardSize = stacked ? Math.min(202, height * .45) : Math.min(330, width * .45);
  const tour = tracking?.tour;
  const index = tracking?.index ?? 0;
  const ratio = tracking?.ratio ?? 0;
  const trackedMotion = useMemo(() => {
    if (!tour) return null;
    const points = tour.route.map(id => layout.positions.get(id)!);
    return tourMotion(points, { tour, index, ratio, stop: tour.stops[index] });
  }, [layout, tour, index, ratio]);

  const target = useMemo(() => {
    const id = selected ?? tour?.route[index];
    const node = id && layout.positions.get(id);
    if (!node) {
      return { x: width / 2 + panX, y: height / 2 + panY, scale: layout.scale * zoom / 100 };
    }
    const areaWidth = stacked ? width : width - cardSize - 16;
    const areaHeight = stacked ? height - cardSize - 64 : height - 116;
    const close = Math.min(areaWidth / 170, Math.max(112, areaHeight) / 150, 4);
    const center = (kind: string) => kind === "server" || kind === "shield" || kind === "cloud" ? 50 : 36;
    const next = tour && layout.positions.get(tour.route[index + 1]);
    // Pull back as the packet leaves, then approach the next device along
    // the same arc. Keep the camera above the packet so both ends stay legible.
    const arc = Math.sin(Math.PI * ratio);
    const cruise = next ? Math.max(close * .46, Math.min(close * .72,
      areaWidth / (Math.abs(next.x - node.x) + 140),
      areaHeight / (Math.abs(next.y - node.y) + 125))) : close;
    const scale = (close + (cruise - close) * arc) * zoom / 100;
    const elevation = center(node.kind) * (1 - ratio) + center(next?.kind ?? node.kind) * ratio;
    const aim = (elevation + (48 - elevation) * arc) * Math.cos(radians(pitch));
    const point = trackedMotion ?? node;
    return {
      x: areaWidth / 2 - point.x * scale,
      y: (stacked ? 58 + areaHeight / 2 : height / 2) - (point.y - aim) * scale,
      scale,
    };
  }, [width, height, pitch, zoom, panX, panY, selected, layout, cardSize, stacked, tour, index, ratio, trackedMotion]);

  const frame = useFrame(target, selected ? "inspect" : tour ?? null);

  function startDrag(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || (e.button !== 0 && e.button !== 1)) return;
    const pan = !closeUp && (e.shiftKey || e.button === 1);
    drag.current = { x: e.clientX, y: e.clientY, view, moved: false, pan, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.id !== e.pointerId) return false;
    const dx = e.clientX - gesture.x;
    const dy = e.clientY - gesture.y;
    if (!gesture.moved && Math.hypot(dx, dy) < 5) return true;
    gesture.moved = true;
    const initial = gesture.view;
    const maxX = width * zoom / 250;
    const maxY = height * zoom / 250;
    setView(gesture.pan ? {
      ...initial,
      panX: clamp(initial.panX + dx, -maxX, maxX),
      panY: clamp(initial.panY + dy, -maxY, maxY),
    } : {
      ...initial,
      // Keep the azimuth unbounded. Wrapping the readout only avoids a jump
      // when a drag crosses north or continues for several revolutions.
      yaw: initial.yaw - dx * 270 / Math.min(850, width),
      pitch: clamp(initial.pitch + dy * .28, 15, 79),
    });
    return true;
  }

  function finishDrag(e: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.id !== e.pointerId) return false;
    drag.current = null;
    return !gesture.moved && !gesture.pan;
  }

  function changeZoom(delta: number) {
    if (closeUp) setDetailZoom((z) => clamp(z + delta, 60, 200));
    else setView((v) => ({ ...v, zoom: clamp(v.zoom + delta, 60, 240) }));
  }

  function rotate(degrees: number) {
    setView((v) => ({ ...v, yaw: v.yaw + degrees }));
  }

  function reset() {
    setView(home);
    setDetailZoom(100);
  }

  return {
    yaw, pitch, zoom, layout, frame, stacked, cardSize, trackedMotion, startDrag, move, finishDrag,
    changeZoom, rotate, reset, cancelDrag: () => { drag.current = null; },
  };
}
