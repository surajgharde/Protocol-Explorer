"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Minus, Move3d, Plus, Scan } from "lucide-react";
import type { Packet, Protocol } from "@/data/types";
import { camera, DEFAULT_PITCH } from "@/lib/iso";
import { layoutNetwork } from "@/lib/networkLayout";
import { kindColor } from "@/lib/packetKinds";
import { buildAdjacency, hopAlong, routeBetween, wireKey, type Point } from "@/lib/routing";
import { HardwareDefs, IsoGlyph } from "./IsoGlyph";

const home = { yaw: 0, pitch: DEFAULT_PITCH, zoom: 100, x: 0, y: 0 };
const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

export function NetworkDiagram({ protocol, flight, lastPacket, stepIndex, overview }: {
  protocol: Protocol;
  flight: { packet: Packet; progress: number } | null;
  lastPacket: Packet | null;
  stepIndex: number;
  overview: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 800, height: 440 });
  const [view, setView] = useState(home);
  const drag = useRef<{ start: Point; view: typeof home } | null>(null);

  useEffect(() => {
    const el = container.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setSize({ width, height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { width, height } = size;
  const { yaw, pitch, zoom, x, y } = view;
  const { nodes, positions, scale } = useMemo(
    () => layoutNetwork(protocol, width, height, yaw, pitch),
    [protocol, width, height, yaw, pitch],
  );
  const magnification = scale * zoom / 100;
  const cam = camera(yaw + 45, pitch);
  const labelScale = Math.min(1.85, Math.max(.8, 1 / scale));
  const adjacency = useMemo(
    () => buildAdjacency(protocol.links, (id) => protocol.nodes.some((node) => node.id === id)),
    [protocol],
  );
  const packet = flight?.packet ?? lastPacket;
  const route = useMemo(() => {
    if (packet) return routeBetween(packet.from, packet.to, adjacency);
    if (overview) return [];
    const before = protocol.packets.filter((p) => p.step < stepIndex).at(-1);
    return [before?.to ?? protocol.packets[0]?.from];
  }, [protocol, packet, stepIndex, overview, adjacency]);
  const points = route.flatMap((id) => positions.get(id) ?? []);
  const tint = packet ? kindColor(packet.kind) : "var(--accent)";
  const motion = flight && points.length > 1 ? hopAlong(points, flight.progress, 30) : null;

  function move(e: PointerEvent<SVGSVGElement>) {
    if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { start, view: initial } = drag.current;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (initial.zoom > 100) {
      const range = (initial.zoom - 100) / 200;
      setView({ ...initial, x: clamp(initial.x + dx, width * range), y: clamp(initial.y + dy, height * range) });
    } else {
      setView({
        ...initial,
        yaw: clamp(initial.yaw + dx * .16, 18),
        pitch: DEFAULT_PITCH + clamp(initial.pitch - DEFAULT_PITCH - dy * .13, 9),
      });
    }
  }

  function changeZoom(delta: number) {
    setView((v) => ({ ...v, zoom: v.zoom + delta, x: 0, y: 0 }));
  }

  return (
    <div className="network" ref={container}>
      <svg className="map-svg" width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} role="img"
        aria-label={`3D network map for ${protocol.name}. ${nodes.map((n) => n.label).join(", ")}`}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          drag.current = { start: { x: e.clientX, y: e.clientY }, view };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={move}
        onLostPointerCapture={() => { drag.current = null; }}
        onDoubleClick={() => setView(home)}
      >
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
          <g transform={`translate(${width / 2 + x} ${height / 2 + y}) scale(${magnification})`}>
            <rect x="-3000" y="-3000" width="6000" height="6000" fill="url(#floor)" />
          </g>
        </g>
        <g transform={`translate(${width / 2 + x} ${height / 2 + y}) scale(${magnification})`}>
          {protocol.links.map(({ from, to, style }) => {
            const a = positions.get(from), b = positions.get(to);
            if (!a || !b) return null;
            const start = route.indexOf(from), end = route.indexOf(to);
            const live = Math.abs(start - end) === 1 && start >= 0 && end >= 0;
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
            const active = route.includes(node.id);
            const glow = active ? tint : node.kind === "rack" ? "#9982ff" : node.kind === "cloud" ? "#398aff" : "#32e5cd";
            const busy = motion?.dwelling && route[motion.segment] === node.id;
            const reach = node.kind === "laptop" ? 78 : 64;
            const labelY = reach * cam.p + 7 + 12 * labelScale;
            return (
              <g key={node.id} className={`device${route.length && !active ? " dim" : ""}`}
                transform={`translate(${node.x} ${node.y})`}>
                <ellipse rx={reach * 1.19} ry={reach * cam.p * 1.15}
                  fill={glow} opacity={active ? .42 : .19} filter="url(#bloom)" />
                <ellipse className="shadow" rx={reach * 1.12} ry={reach * cam.p} fill="url(#contact)" cy="6" />
                {active && <ellipse rx={reach} ry={reach * cam.p} fill="none" stroke={tint}
                  strokeWidth={busy ? 5 : 2} opacity=".85" />}
                <IsoGlyph kind={node.kind} yaw={yaw} pitch={pitch} />
                <g transform={`translate(0 ${labelY}) scale(${labelScale})`} textAnchor="middle">
                  <text className="node-label" fill={active ? tint : "var(--ink)"}>{node.label}</text>
                  {node.sublabel && <text className="node-sub" y="16">{node.sublabel}</text>}
                </g>
              </g>
            );
          })}
          {motion && (
            <g transform={`translate(${motion.x} ${motion.y - motion.lift - 9})`}>
              <ellipse cy={motion.lift + 10} rx="12" ry="5" fill={tint} filter="url(#light)" />
              <circle r="16" fill={tint} opacity=".65" filter="url(#light)" />
              <g stroke="white" strokeWidth="1.4" fill={tint} strokeLinejoin="round">
                <path d="M0 -12 11 -6 11 6 0 12 -11 6 -11 -6Z" />
                <path d="M0 0 11 -6V6L0 12Z" fill="#001f44" fillOpacity=".35" />
                <path d="M0 0 -11 -6 0 -12 11 -6Z" fill="white" fillOpacity=".35" />
              </g>
            </g>
          )}
        </g>
      </svg>
      <div className="map-foot">
        {packet ? (
          <span className="map-packet" style={{ color: tint }}><i />{packet.label}</span>
        ) : (
          <span className="hint" data-pan={zoom > 100}><Move3d size={16} />Drag to {zoom > 100 ? "pan" : "rotate"}</span>
        )}
        <div className="zoom">
          <button className="icon-btn" aria-label="Zoom out" disabled={zoom <= 60} onClick={() => changeZoom(-20)}>
            <Minus size={15} />
          </button>
          <span>{zoom}%</span>
          <button className="icon-btn" aria-label="Zoom in" disabled={zoom >= 200} onClick={() => changeZoom(20)}>
            <Plus size={15} />
          </button>
          <button className="icon-btn" aria-label="Reset camera" title="Reset camera" onClick={() => setView(home)}>
            <Scan size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
