"use client";

import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Protocol } from "@/data/types";
import { DEFAULT_PITCH, radians } from "./iso";
import { layoutNetwork, type Frame } from "./networkLayout";

const home = { yaw: 0, pitch: DEFAULT_PITCH, zoom: 100, panX: 0, panY: 0 };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Ease between framing the whole floor and framing one device. Orbit and
 * zoom updates outside that transition always follow the pointer immediately. */
function useFrame(target: Frame, selected: string | null) {
  const previous = useRef(selected);
  const current = useRef(target);
  const [moving, setMoving] = useState<Frame | null>(null);
  useLayoutEffect(() => {
    const animate = Boolean(previous.current) !== Boolean(selected);
    previous.current = selected;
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
  }, [target, selected]);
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
  protocol: Protocol, width: number, height: number, selected: string | null,
) {
  const [view, setView] = useState(home);
  const [detailZoom, setDetailZoom] = useState(100);
  const drag = useRef<Drag | null>(null);
  const { yaw, pitch, panX, panY } = view;
  const zoom = selected ? detailZoom : view.zoom;
  const layout = useMemo(() => layoutNetwork(protocol, width, height, yaw, pitch),
    [protocol, width, height, yaw, pitch]);
  const stacked = height >= 360 && (width < 466 || (width < 580 && height >= width));
  const cardSize = stacked ? Math.min(202, height * .45) : Math.min(330, width * .45);
  const target = useMemo(() => {
    const node = selected && layout.positions.get(selected);
    if (!node) {
      return { x: width / 2 + panX, y: height / 2 + panY, scale: layout.scale * zoom / 100 };
    }
    const areaWidth = stacked ? width : width - cardSize - 16;
    const areaHeight = stacked ? height - cardSize - 64 : height - 116;
    const scale = Math.min(areaWidth / 170, Math.max(112, areaHeight) / 150, 4) * zoom / 100;
    const tall = node.kind === "server" || node.kind === "shield" || node.kind === "cloud";
    const center = (tall ? 50 : 36) * Math.cos(radians(pitch));
    return {
      x: areaWidth / 2 - node.x * scale,
      y: (stacked ? 58 + areaHeight / 2 : height / 2) - (node.y - center) * scale,
      scale,
    };
  }, [width, height, pitch, zoom, panX, panY, selected, layout, cardSize, stacked]);

  const frame = useFrame(target, selected);

  function startDrag(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || (e.button !== 0 && e.button !== 1)) return;
    const pan = !selected && (e.shiftKey || e.button === 1);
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
    if (selected) setDetailZoom((z) => clamp(z + delta, 60, 200));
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
    yaw, pitch, zoom, layout, frame, stacked, cardSize, startDrag, move, finishDrag,
    changeZoom, rotate, reset, cancelDrag: () => { drag.current = null; },
  };
}
