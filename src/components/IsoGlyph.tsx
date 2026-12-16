import { memo } from "react";
import type { NodeKind } from "@/data/types";
import { camera, type Camera } from "@/lib/iso";

const gradients = {
  metal: ["#d7e4fb", "#8297bd", "#43577a"],
  shell: ["#839ac1", "#465d80", "#2b3954"],
  bevel: ["#98accb", "#465e84", "#1c2a43"],
  wall: ["#394b68", "#18253c", "#0d1427"],
  front: ["#394866", "#23304a", "#101b31"],
  slot: ["#050c1c", "#101a30", "#1e2a42"],
  display: ["#168e98", "#074659", "#041727"],
  glass: ["#4277b1", "#233d78", "#0a2155"],
  base: ["#293853", "#15233b", "#0b1021"],
  violet: ["#bcbbfb", "#7977c0", "#454887"],
  violetSide: ["#564b9a", "#302c62", "#221e45"],
  ice: ["#e0f6ff", "#83caff", "#3877df"],
  iceEdge: ["#619bff", "#2e5bb9", "#1a398e"],
  shield: ["#85fbef", "#0ca7b6", "#12527c"],
};

export function HardwareDefs() {
  return (
    <defs>
      {Object.entries(gradients).map(([id, colors]) => (
        <linearGradient key={id} id={id} x1="0" y1="0" x2="0.8" y2="1">
          {colors.map((color, i) => <stop key={color} offset={i / 2} stopColor={color} />)}
        </linearGradient>
      ))}
      <radialGradient id="contact">
        <stop stopColor="#010610" stopOpacity=".98" />
        <stop offset=".55" stopColor="#010610" stopOpacity=".64" />
        <stop offset="1" stopColor="#010610" stopOpacity="0" />
      </radialGradient>
      <filter id="light" x="-150%" y="-150%" width="400%" height="400%">
        <feGaussianBlur stdDeviation="3" />
      </filter>
      <filter id="bloom" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="9" />
      </filter>
    </defs>
  );
}

type SlabProps = {
  cam: Camera;
  w: number;
  d: number;
  h: number;
  z?: number;
  lid?: string;
  side?: string;
  front?: string;
  radius?: number;
};

/** A rounded, extruded enclosure. The two quadratic bends share a tangent
 * at the front corner. The ridge picks up the overhead light. */
function Slab({ cam, w, d, h, z = 0, lid = "shell", side = "wall", front = "front", radius = 5 }: SlabProps) {
  const x = d / 2, y = w / 2, r = radius;
  const p = cam.point;
  const edge = (height: number) => {
    const left = p(-x + r, y, height);
    const a = p(x - r, y, height);
    const mid = p(x - r * 0.25, y - r * 0.25, height);
    const b = p(x, y - r, height);
    const right = p(x, -y + r, height);
    const l = p(x - r * 0.5, y, height);
    const f = p(x, y - r * 0.5, height);
    return { left, a, mid, b, right, l, f };
  };
  const t = edge(z + h), b = edge(z);
  return (
    <g strokeLinejoin="round">
      <rect transform={cam.top(z)} x={-y} y={-x} width={w} height={d} rx={r} fill={`url(#${side})`} />
      <path fill={`url(#${side})`} stroke={`url(#${side})`}
        d={`M${t.left}L${t.a}Q${t.l} ${t.mid}L${b.mid}Q${b.l} ${b.a}L${b.left}Z`} />
      <path fill={`url(#${front})`} stroke={`url(#${front})`}
        d={`M${t.mid}Q${t.f} ${t.b}L${t.right}L${b.right}L${b.b}Q${b.f} ${b.mid}Z`} />
      <path d={`M${t.mid}L${b.mid}`} stroke="#c7daff" strokeOpacity=".34" />
      <rect transform={cam.top(z + h)} x={-y} y={-x} width={w} height={d} rx={r}
        fill={`url(#${lid})`} stroke="#e1efff" strokeOpacity=".47" strokeWidth="1.5" />
    </g>
  );
}

function Strip({ y, width, color }: { y: number; width: number; color: string }) {
  return (
    <g fill={color}>
      <rect x={-width / 2} y={y - 1} width={width} height="4" rx="2" filter="url(#light)" />
      <rect x={-width / 2} y={y} width={width} height="2.2" rx="1" />
    </g>
  );
}

function Laptop({ cam }: { cam: Camera }) {
  return (
    <g>
      <Slab cam={cam} w={112} d={76} h={6} lid="metal" side="bevel" front="bevel" />
      <g transform={cam.top(6.5)}>
        <rect x="-49" y="-30" width="98" height="40" rx="4" fill="#1c2a46" />
        {Array.from({ length: 5 }, (_, i) => (
          <path key={i} d={`M-46 ${-25 + i * 7.5}h92`} stroke="#566886"
            strokeWidth="5.6" strokeDasharray="6.5 1.3" />
        ))}
        <rect x="-20" y="2" width="40" height="6" rx="1" fill="#576a87" />
        <rect x="-19" y="13" width="38" height="20" rx="2.5" fill="#92a6c6" stroke="#627899" />
      </g>
      <g transform={cam.front(38, 0)}>
        <rect x="-9" y="-5" width="18" height="2.1" rx="1" fill="#293b57" />
        <rect x="38" y="-4" width="6" height="1.7" rx="1" fill="#56ffe8" />
      </g>
      <g transform={cam.front(-34, 6, 0.18)}>
        <rect x="-59" y="-77" width="114" height="77" rx="6" fill="url(#metal)" stroke="#adbfdb" />
        <rect x="-56" y="-76" width="114" height="77" rx="5" fill="#0a1221" stroke="#798eb1" />
        <rect x="-51" y="-71" width="104" height="65" rx="2" fill="url(#display)" stroke="#3fb7cc" />
        <path d="M-50 -70H26L-20 -7H-50Z" fill="#71f9ff" opacity=".09" />
        <path d="M-49 -61H52" stroke="#71efff" strokeOpacity=".32" />
        {[-44, -38, -32].map((x) => <circle key={x} cx={x} cy="-66" r="1.6" fill="#79e9e7" />)}
        <path d="M-16 -44L-4 -34L-16 -24M3 -23H19" fill="none" stroke="#62fff0"
          strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-16 -44L-4 -34L-16 -24M3 -23H19" fill="none" stroke="#64fff7"
          strokeWidth="6" filter="url(#light)" opacity=".65" />
      </g>
    </g>
  );
}

function Hub({ cam, wireless }: { cam: Camera; wireless: boolean }) {
  return (
    <g>
      {wireless && [-37, 37].map((y) => (
        <g key={y} transform={`translate(${cam.point(-24, y, 0)})`}>
          <rect x="-4" y="-71" width="8" height="65" rx="4" fill="url(#bevel)" stroke="#7488ac" />
          <rect x="-4" y="-66" width="8" height="3" fill="#6effe6" />
          <rect x="-5" y="-32" width="10" height="26" rx="3" fill="url(#wall)" />
        </g>
      ))}
      <Slab cam={cam} w={98} d={63} h={17} z={2} radius={9} />
      <Slab cam={cam} w={99} d={64} z={19} h={4} lid="metal" front="bevel" side="bevel" radius={9} />
      <g transform={cam.front(32, 2)}>
        <rect x="-39" y="-14" width="78" height="11" rx="4" fill="#070f20" />
        {[-31, -21, -11, -1, 9, 19, 29].map((x, i) => wireless ? (
          <rect key={x} x={x} y="-10" width="4" height="4" rx="1" fill={i < 5 ? "#58ffce" : "#547090"} />
        ) : (
          <rect key={x} x={x - 2} y="-12" width="8" height="7" fill="#345078" stroke="#657fb1" />
        ))}
      </g>
      <g transform={cam.side(49, 2)}>
        <path d="M-18 -9h36" strokeWidth="7" stroke="#080e1d" strokeDasharray="2 2" />
      </g>
      <g transform={cam.top(23.5)}>
        <rect x="-21" y="-14" width="42" height="28" rx="8" fill="#3a506f" />
        <Strip y={-2} width={22} color="#66ffdf" />
      </g>
      {wireless && (
        <g transform={`translate(${cam.point(-5, 0, 47)})`} stroke="var(--accent)"
          strokeWidth="4.8" fill="none" strokeLinecap="round">
          <path d="M-20 -16Q0 -33 20 -16M-13 -8Q0 -20 13 -8M-6 0Q0 -6 6 0M0 8v.2"
            filter="url(#light)" strokeWidth="7" opacity=".58" />
          <path d="M-20 -16Q0 -33 20 -16M-13 -8Q0 -20 13 -8M-6 0Q0 -6 6 0M0 8v.2" />
        </g>
      )}
    </g>
  );
}

function Server({ cam, rack }: { cam: Camera; rack: boolean }) {
  const color = rack ? "#ba9aff" : "#49ffdb";
  const units = rack ? 3 : 4;
  const depth = rack ? 60 : 67;
  const width = rack ? 77 : 73;
  const gap = rack ? 5 : 2;
  const height = rack ? 20 : 23;
  return (
    <g>
      {Array.from({ length: units }, (_, i) => {
        const z = (height + gap) * i;
        return (
          <g key={i}>
            {i > 0 && <Slab cam={cam} w={width - 12} d={depth - 12} z={z - gap - 2} h={gap + 2} lid="slot" />}
            <Slab cam={cam} w={width} d={depth} h={height} z={z}
              lid={rack ? "violet" : "metal"} side={rack ? "violetSide" : "wall"} />
            <g transform={cam.front(depth / 2, z)}>
              <rect x="-30" y={3 - height} width="60" height={height - 6} rx="3.5" fill="url(#slot)" />
              <Strip y={-height / 2 - 1} width={rack ? 29 : 24} color={color} />
              <circle cx="-22" cy={-height / 2} r="2.5" fill={color} />
              <path d={`M19 ${-height / 2}h8`} stroke="#697b9a" strokeWidth="6" strokeDasharray="1.5 1.5" />
            </g>
            <g transform={cam.side(width / 2, z)}>
              <path d={`M-19 ${-height / 2}h38`} stroke="#0c1327" strokeWidth="8" strokeDasharray="2 2" />
              <path d="M-22 -1h44" stroke={color} opacity={rack ? 0.8 : 0.35} strokeWidth="1.7" />
            </g>
          </g>
        );
      })}
      <g transform={cam.top(units * (height + gap) - gap + 0.5)}>
        <rect x="-23" y="-18" width="46" height="36" rx="7" fill="#132340" opacity=".28" />
        {rack ? (
          <path d="M-11 8V-6H11V8M0 -6V-12M-16 9H-6M6 9H16M-5 -12H5"
            fill="none" stroke="#f2e3ff" strokeWidth="4" strokeLinecap="round" />
        ) : (
          <g stroke="#e2faff" strokeWidth="2.5" fill="none">
            <circle r="14" /><ellipse rx="6" ry="14" /><path d="M-14 0H14" />
          </g>
        )}
      </g>
    </g>
  );
}

function Cloud({ cam }: { cam: Camera }) {
  const outline = "M-35 1C-66 1-67-41-41-44C-35-79 12-78 22-51C38-56 48-43 47-32C69-23 60 1 44 1Z";
  return (
    <g>
      <ellipse rx="54" ry={54 * cam.p} fill="#518fff" fillOpacity=".12" stroke="#579aff" strokeDasharray="5 5" />
      <ellipse rx="39" ry={39 * cam.p} fill="#499bff" fillOpacity=".14" stroke="#8ccaff" opacity=".6" />
      <g transform={`translate(0 -16) skewY(${-cam.p * 12})`}>
        <path d={outline} fill="#458aff" filter="url(#bloom)" />
        <path d={outline} transform="translate(-7 -6)" fill="url(#iceEdge)" stroke="#91cdff" strokeWidth="2" />
        <path d={outline} fill="url(#iceEdge)" stroke="#75acff" strokeWidth="2.5" />
        <path d={outline} transform="translate(2 -4)" fill="url(#ice)" stroke="#c7edff" strokeWidth="1.8" />
        <path d="M-33 -47C-27 -72 8 -74 17 -52" fill="none" stroke="#ecfaff" strokeWidth="4" opacity=".7" />
        <g transform="translate(0 -34)" fill="none" stroke="white" strokeWidth="2.2" opacity=".95">
          <circle r="16" /><ellipse rx="7" ry="16" /><path d="M-16 0H16M-13 -9H13M-13 9H13" />
        </g>
      </g>
    </g>
  );
}

function Gateway({ cam }: { cam: Camera }) {
  const path = "M0 -98L37 -83V-55Q37 -22 0 -7Q-37 -22 -37 -55V-83Z";
  return (
    <g>
      <Slab cam={cam} w={65} d={50} h={9} />
      <path d={path} transform="translate(-6 -3)" fill="url(#glass)" stroke="#7294f0" />
      <path d={path} fill="url(#shield)" stroke="#a1fef6" strokeWidth="2" />
      <path d="M-15 -52L-5 -42L16 -65" stroke="white" strokeWidth="6" fill="none" strokeLinecap="round" />
    </g>
  );
}

export const IsoGlyph = memo(function IsoGlyph({ kind, yaw, pitch }: {
  kind: NodeKind;
  yaw: number;
  pitch: number;
}) {
  const cam = camera(yaw + 53, pitch);
  switch (kind) {
    case "laptop":
    case "client":
      return <Laptop cam={cam} />;
    case "router":
    case "switch":
      return <Hub cam={cam} wireless={kind === "router"} />;
    case "server":
    case "rack":
      return <Server cam={cam} rack={kind === "rack"} />;
    case "cloud":
      return <Cloud cam={cam} />;
    case "shield":
      return <Gateway cam={cam} />;
    case "phone":
    case "tv":
      return (
        <g>
          <Slab cam={cam} w={kind === "phone" ? 38 : 94} d={12} h={68} />
          <rect transform={cam.front(6, 0)} x={kind === "phone" ? -15 : -42} y="-63"
            width={kind === "phone" ? 30 : 84} height="56" rx="3" fill="url(#display)" />
        </g>
      );
    case "camera":
    case "printer":
      return (
        <g>
          <Slab cam={cam} w={78} d={57} h={40} />
          <g transform={cam.front(29, 0)}>
            {kind === "printer" ? <Strip y={-20} width={55} color="#7affec" />
              : <circle cy="-20" r="14" stroke="#83d5ff" strokeWidth="3" fill="url(#glass)" />}
          </g>
        </g>
      );
  }
});
