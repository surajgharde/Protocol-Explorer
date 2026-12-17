"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Crosshair, Minus, Plus, RotateCcw, RotateCw, Scan } from "lucide-react";
import type { Packet, Protocol } from "@/data/types";
import { camera } from "@/lib/iso";
import { placeLabels } from "@/lib/networkLayout";
import type { NetworkScene } from "@/lib/networkScene";
import { useNetworkCamera } from "@/lib/useNetworkCamera";
import { kindColor } from "@/lib/packetKinds";
import { buildAdjacency, hopAlong, routeBetween, wireKey } from "@/lib/routing";
import { HardwareDefs, IsoGlyph } from "./IsoGlyph";
import { DeviceInspector } from "./DeviceInspector";
import { PacketGuide } from "./PacketGuide";
import type { TourPosition } from "@/lib/packetTour";

export function NetworkDiagram({
  protocol, flight, lastPacket, stepIndex, overview, selected, onInspect, tour, follow, onFollow,
}: {
  protocol: Protocol;
  flight: { packet: Packet; progress: number } | null;
  lastPacket: Packet | null;
  stepIndex: number;
  overview: boolean;
  selected: string | null;
  onInspect: (id: string | null) => void;
  tour: TourPosition | null;
  follow: boolean;
  onFollow: (enabled: boolean) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 800, height: 440 });
  const [scene, setScene] = useState<NetworkScene | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const { width, height } = size;
  const tracking = selected ? null : tour;
  const closeUp = Boolean(selected || tracking);
  const orbit = useNetworkCamera(protocol, width, height, selected, tracking);
  const { frame, layout, zoom, yaw, pitch, stacked, cardSize } = orbit;
  const { nodes, positions } = layout;
  const inspected = protocol.nodes.find((node) => node.id === selected);
  const cam = camera(yaw + 45, pitch);
  const angle = ((Math.round(yaw) % 360) + 360) % 360;

  useLayoutEffect(() => {
    const element = container.current!;
    function measure({ width, height }: DOMRectReadOnly) {
      if (width && height) setSize((old) =>
        old.width === width && old.height === height ? old : { width, height });
    }
    measure(element.getBoundingClientRect());
    const observer = new ResizeObserver(([entry]) => measure(entry.contentRect));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The SVG devices double as the first paint and a fallback for browsers
  // without WebGL. Do not keep a render loop running while the lesson is idle.
  useEffect(() => {
    const el = canvas.current!;
    let active = true;
    let renderer: NetworkScene | null = null;
    function lost(e: Event) {
      e.preventDefault();
      setScene(null);
    }
    function restored() { if (active) setScene(renderer); }
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", restored);
    import("@/lib/networkScene").then(({ createNetworkScene }) => {
      if (!active) return;
      renderer = createNetworkScene(el, protocol);
      setScene(renderer);
    }).catch((error) => console.warn("Using SVG network view", error));
    return () => {
      active = false;
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", restored);
      renderer?.dispose();
    };
  }, [protocol]);

  const adjacency = useMemo(
    () => buildAdjacency(protocol.links, (id) => protocol.nodes.some((node) => node.id === id)),
    [protocol],
  );
  const packet = flight?.packet ?? lastPacket;
  const tourRoute = tracking?.tour.route;
  const route = useMemo(() => {
    if (selected) return [selected];
    if (tourRoute) return tourRoute;
    if (packet) return routeBetween(packet.from, packet.to, adjacency);
    if (overview) return [];
    const before = protocol.packets.filter((p) => p.step < stepIndex).at(-1);
    return [before?.to ?? protocol.packets[0]?.from];
  }, [protocol, packet, stepIndex, overview, adjacency, selected, tourRoute]);
  const tint = packet && !selected ? kindColor(packet.kind) : "var(--accent)";
  const motion = useMemo(() => {
    if (orbit.trackedMotion) return orbit.trackedMotion;
    const points = route.flatMap((id) => positions.get(id) ?? []);
    return flight && points.length > 1 ? hopAlong(points, flight.progress, 30) : null;
  }, [flight, positions, route, orbit.trackedMotion]);
  const visibleMotion = packet?.lost && motion && motion.segmentRatio >= .55 ? null : motion;

  useLayoutEffect(() => {
    scene?.draw({ width, height, frame, layout, yaw, pitch, route, inspected: selected, motion: visibleMotion,
      following: !!tourRoute });
  }, [scene, width, height, frame, layout, yaw, pitch, route, selected, visibleMotion, tourRoute]);

  const labels = useMemo(() => closeUp ? [] : placeLabels(layout, frame, width, height, pitch),
    [closeUp, layout, frame, width, height, pitch]);

  function pick(e: React.PointerEvent<HTMLDivElement>) {
    if (scene) return scene.pick(e.clientX, e.clientY);
    // Pointer capture retargets pointerup to the viewport.
    return document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-device]")?.getAttribute("data-device") ?? null;
  }

  function inspect(id: string | null) {
    setHovered(null);
    onInspect(id);
  }

  return (
    <div className="network" ref={container} data-inspecting={closeUp} data-stacked={stacked}
      style={{ "--card-size": `${cardSize}px` } as CSSProperties}>
      <div className="orbit-surface" role="group" aria-label={`3D network map for ${protocol.name}`}
        data-hover={!!hovered && !selected}
        onPointerDown={orbit.startDrag}
        onPointerMove={(e) => {
          if (orbit.move(e)) setHovered(null);
          else if (!selected && e.pointerType !== "touch") setHovered(pick(e));
        }}
        onPointerLeave={() => setHovered(null)}
        onPointerUp={(e) => {
          if (!orbit.finishDrag(e)) return;
          const hit = pick(e);
          if (!hit || !selected) inspect(hit);
        }}
        onLostPointerCapture={orbit.cancelDrag}>
        <svg className="map-svg" width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <HardwareDefs />
          <defs>
            <pattern id="floor" width="52" height="52" patternUnits="userSpaceOnUse"
              patternTransform={cam.top(0)}>
              <path d="M0 52V0H52" stroke="var(--grid)" fill="none" strokeWidth="2" />
              <circle r="2.2" fill="var(--grid-point)" />
            </pattern>
            <radialGradient id="fade">
              <stop stopColor="white" /><stop offset=".67" stopColor="white" stopOpacity=".78" />
              <stop offset="1" stopColor="white" stopOpacity=".08" />
            </radialGradient>
            <mask id="vignette"><rect width="100%" height="100%" fill="url(#fade)" /></mask>
          </defs>
          <g mask="url(#vignette)">
            <g transform={`translate(${frame.x} ${frame.y}) scale(${frame.scale})`}>
              <rect x="-3000" y="-3000" width="6000" height="6000" fill="url(#floor)" />
            </g>
          </g>
          <g transform={`translate(${frame.x} ${frame.y}) scale(${frame.scale})`}>
            {!selected && protocol.links.map(({ from, to, style }) => {
              const a = positions.get(from), b = positions.get(to);
              if (!a || !b) return null;
              const start = route.indexOf(from), end = route.indexOf(to);
              const live = Math.abs(start - end) === 1 && start >= 0 && end >= 0;
              if (tracking && !live) return null;
              const wire = live ? tint : style === "dashed" ? "var(--dashed)" : "var(--wire)";
              const reverse = live && start > end;
              const line = reverse ? `M${b.x} ${b.y}L${a.x} ${a.y}` : `M${a.x} ${a.y}L${b.x} ${b.y}`;
              return (
                <g key={wireKey(from, to)} stroke={wire} fill="none" strokeLinecap="round"
                  className={`cable${route.length && !live ? " dim" : ""}`}>
                  <path d={line} strokeWidth={live ? 12 : 7} opacity=".15" filter="url(#light)" />
                  <path d={line} strokeWidth={live ? 3.4 : 2.2}
                    strokeDasharray={!live && style === "dashed" ? "7 8" : undefined} />
                  {(live || style !== "dashed") && (
                    <path d={line} className={live && flight ? "flow" : ""} strokeDasharray="2 49"
                      strokeWidth={live ? 5.5 : 4} stroke="var(--signal)" />
                  )}
                  {live && (
                    <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${
                      Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + (reverse ? 180 : 0)})`}>
                      <path d="M-4 -6L4 0L-4 6" strokeWidth="4" strokeLinejoin="round" />
                    </g>
                  )}
                </g>
              );
            })}

            {nodes.map((node) => {
              if (selected && selected !== node.id) return null;
              const active = route.includes(node.id);
              if (tracking && !active) return null;
              const glow = active ? tint : node.kind === "rack" ? "#9982ff" : node.kind === "cloud" ? "#398aff" : "#32e5cd";
              const busy = motion?.dwelling && (tracking?.stop.node.id ?? route[motion.segment]) === node.id;
              const reach = node.kind === "laptop" ? 78 : 64;
              return (
                <g key={node.id} data-device={node.id} className={`device${route.length && !active ? " dim" : ""}`}
                  transform={`translate(${node.x} ${node.y})`}>
                  <ellipse rx={reach * 1.19} ry={reach * cam.p * 1.15}
                    fill={glow} opacity={active ? .38 : .19} filter="url(#bloom)" />
                  <ellipse className="shadow" rx={reach * 1.12} ry={reach * cam.p} fill="url(#contact)" cy="6" />
                  {(active || hovered === node.id) &&
                    <ellipse rx={reach} ry={reach * cam.p} fill="none" stroke={active ? tint : glow}
                        strokeWidth={busy ? 3 : 2} opacity={tracking && !busy ? .38 : .85} />}
                  {!scene && <IsoGlyph kind={node.kind} yaw={0} pitch={pitch} />}
                </g>
              );
            })}
            {visibleMotion && (
              <g transform={`translate(${visibleMotion.x} ${visibleMotion.y})`}>
                <ellipse rx="12" ry="5" fill={tint} filter="url(#light)" />
                {!scene && <circle cy={-visibleMotion.lift - 9} r="10" fill={tint} stroke="white" strokeWidth="2" />}
              </g>
            )}
          </g>
          {labels.map(({ node, x, centerY, anchorX, anchorY, offset }) => offset && (
            <line key={node.id} stroke="var(--ink-faint)" opacity=".65" strokeDasharray="2 3"
              x1={anchorX} y1={anchorY} x2={x} y2={centerY} />
          ))}
        </svg>
        <canvas className="hardware" ref={canvas} style={{ color: tint }} hidden={!scene} aria-hidden="true" />
      </div>
      {labels.map(({ node, x, y, offset }) => (
        <button key={node.id} className="device-label" data-offset={offset}
          aria-label={`Inspect ${node.label}`} title={`Explore ${node.label} in ${protocol.name}`}
          style={{ left: x, top: y, color: route.includes(node.id) ? tint : undefined }}
          onPointerEnter={() => setHovered(node.id)} onPointerLeave={() => setHovered(null)}
          onFocus={() => setHovered(node.id)} onBlur={() => setHovered(null)}
          onClick={() => inspect(node.id)}>
          <span>{node.label}</span>
          {node.sublabel && <small>{node.sublabel}</small>}
        </button>
      ))}
      {inspected && <DeviceInspector protocol={protocol} node={inspected} onInspect={inspect} />}
      {tracking && <PacketGuide position={tracking} onExit={() => onFollow(false)} />}

      <div className="map-foot">
        <div className="zoom orbit-controls">
          <button className="icon-btn" aria-label="Rotate left" title="Rotate left 45°" onClick={() => orbit.rotate(-45)}>
            <RotateCcw size={15} />
          </button>
          <span aria-label="Camera angle">{angle}°</span>
          <button className="icon-btn" aria-label="Rotate right" title="Rotate right 45°" onClick={() => orbit.rotate(45)}>
            <RotateCw size={15} />
          </button>
        </div>
        {!inspected && (!follow || tracking) ? (
          <button type="button" className="follow-btn" aria-label="Follow packet" aria-pressed={follow}
            title={follow ? "Show full network" : "Follow the packet during playback"}
            onClick={() => onFollow(!follow)}>
            <Crosshair size={15} />{follow ? "Following" : "Follow packet"}
          </button>
        ) : packet && !inspected ? (
          <span className="map-packet" style={{ color: tint }}><i />{packet.label}</span>
        ) : (
          <span className="hint">Drag to rotate{!selected && <span>Select a device</span>}</span>
        )}
        <div className="zoom zoom-controls">
          <button className="icon-btn" aria-label="Zoom out" disabled={zoom <= 60} onClick={() => orbit.changeZoom(-20)}>
            <Minus size={15} />
          </button>
          <span>{zoom}%</span>
          <button className="icon-btn" aria-label="Zoom in" disabled={zoom >= (closeUp ? 200 : 240)}
            onClick={() => orbit.changeZoom(20)}><Plus size={15} /></button>
          <button className="icon-btn" aria-label="Reset camera" title="Reset camera" onClick={() => {
            inspect(null);
            if (tour) onFollow(false);
            orbit.reset();
          }}>
            <Scan size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
