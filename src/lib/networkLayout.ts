import type { Protocol } from "@/data/types";
import { floorProjection, DEFAULT_PITCH, radians } from "./iso";

type Placement = [number, number];
type Plan = Record<string, Placement>;

/** Leave a lane through the middle for traffic between the router and
 * server. A resolver's address must clear that wire even in the narrow view. */
function floorPlan(protocol: Protocol, compact: boolean): Plan {
  const { nodes, links } = protocol;
  const has = (id: string) => nodes.some((node) => node.id === id);
  if (has("authoritative")) {
    return compact ? {
      client: [130, 424], router: [90, 160], resolver: [304, 268],
      root: [510, 85], tld: [540, 295], authoritative: [432, 510],
    } : {
      client: [90, 308], router: [280, 220], resolver: [478, 300],
      root: [640, 110], tld: [811, 264], authoritative: [666, 418],
    };
  }
  if (has("internet") || has("peer") || (has("web") && has("resolver"))) {
    const upper = has("peer") ? "app" : "resolver";
    const lower = has("peer") ? "gateway" : "internet";
    const end = has("peer") ? "peer" : "web";
    return compact ? {
      client: [84, 328], router: [242, 265], [upper]: [403, 81],
      [end]: [443, 299], [lower]: [382, 511],
    } : {
      client: [103, 288], router: [302, 222], [upper]: [489, 104],
      [end]: [707, 219], [lower]: [516, 341],
    };
  }
  if (has("switch") && has("file")) {
    return {
      client: [100, 280], switch: [300, 208], router: [505, 90], file: [535, 342],
    };
  }
  // Simple chain topologies follow the protocol's declared participant order.
  if (nodes.length <= 5 && nodes.every((node, i) => !i || links.some(
    (link) => link.from === nodes[i - 1].id && link.to === node.id,
  ))) {
    const plans: Record<number, Placement[]> = {
      2: [[0, 80], [compact ? 244 : 344, 0]],
      3: compact ? [[0, 193], [166, 0], [305, 212]] : [[0, 110], [214, 0], [428, 110]],
      4: compact ? [[0, 270], [180, 358], [358, 236], [210, 0]]
        : [[0, 98], [196, 0], [400, 98], [596, 0]],
      5: compact ? [[0, 340], [195, 422], [350, 280], [196, 95], [0, 0]]
        : [[0, 100], [170, 12], [340, 100], [510, 12], [680, 100]],
    };
    if (plans[nodes.length]) return Object.fromEntries(nodes.map((n, i) => [n.id, plans[nodes.length][i]]));
  }
  return {};
}

export function layoutNetwork(protocol: Protocol, width: number, height: number, yaw: number, pitch: number) {
  const compact = width / height < 1.22;
  const plan = floorPlan(protocol, compact);
  const project = floorProjection(yaw, pitch);
  const nodes = protocol.nodes.map((node) => {
    const [x, y] = plan[node.id] ?? [node.x, node.y];
    return { ...node, worldX: x, worldZ: y / Math.sin(radians(DEFAULT_PITCH)), ...project(x, y) };
  });
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  // Keep room for the toolbar, the projected height of the tallest rack and
  // two lines of device labels. Fit the rotated bounds, not the original ones.
  const toolbar = compact || nodes.length <= 3 || width < 650;
  const tilt = Math.min(1, Math.abs(Math.sin(radians(yaw / 2))) * 7 + Math.abs(pitch - DEFAULT_PITCH) / 10);
  const headroom = toolbar ? 60 : 14 + 40 * tilt;
  const footroom = toolbar ? 58 : 40 + 18 * tilt;
  const scale = Math.min(
    width / (right - left + (compact ? 172 : 210)),
    Math.max(80, height - headroom - footroom) / (bottom - top + 190),
    1.95,
  );
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2 - 21 - (headroom - footroom) / (2 * scale);
  const placed = nodes.map((node) => ({
    ...node,
    x: node.x - cx,
    y: node.y - cy,
  }));
  return {
    nodes: placed.sort((a, b) => a.y - b.y),
    positions: new Map(placed.map((node) => [node.id, node])),
    cx, cy,
    scale,
  };
}

export type NetworkLayout = ReturnType<typeof layoutNetwork>;
export type Frame = { x: number; y: number; scale: number };

/** Project the footprint and height of each device before placing its label.
 * At shallow angles neighbours can line up. Try the sides and then the space
 * above the device, with a leader back to the hardware if the label moves. */
export function placeLabels(layout: NetworkLayout, frame: Frame, width: number, height: number, pitch: number) {
  const { scale } = frame;
  const slope = Math.sin(radians(pitch));
  const up = Math.cos(radians(pitch));
  const small = width <= 590;
  const anchors = layout.nodes.map((node) => {
    const x = frame.x + node.x * scale, y = frame.y + node.y * scale;
    const laptop = node.kind === "laptop" || node.kind === "client";
    const rack = node.kind === "server" || node.kind === "rack";
    const radius = (laptop ? 72 : rack ? 50 : 60) * scale;
    const tall = node.kind === "server" || node.kind === "shield" || node.kind === "cloud";
    const top = y - (tall ? 101 : node.kind === "switch" ? 26 : 80) * up * scale - radius * slope;
    return { node, x, y, left: x - radius, right: x + radius, top, bottom: y + radius * slope };
  });

  type Rect = { left: number; top: number; right: number; bottom: number };
  const controls: Rect[] = [
    { left: 0, right: small ? width : 380, top: 0, bottom: 57 },
    { left: width - 62, right: width, top: 0, bottom: 57 },
    { left: 0, right: 132, top: height - 54, bottom: height },
    { left: width - 158, right: width, top: height - 54, bottom: height },
    { left: 0, right: width, top: height - 8, bottom: height },
  ];
  if (width > 374) controls.push({ left: width / 2 - (small ? 62 : 108),
    right: width / 2 + (small ? 38 : 108), top: height - 51, bottom: height });
  const occupied: Rect[] = [...controls, ...anchors];
  const firstLabel = occupied.length;

  return anchors.map(({ node, x, y, top, bottom, left, right }) => {
    const half = Math.max(node.label.length * (small ? 3.5 : 4.1),
      (node.sublabel?.length ?? 0) * (small ? 3.05 : 3.45), 26) + 6;
    const h = node.sublabel ? 36 : 20;
    const mid = (top + bottom - h) / 2;
    const below = bottom + 5, above = top - h - 5;
    const options = [[x, below], [x, above]];
    for (const side of [1, -1]) {
      const beside = (side > 0 ? right : left) + (half + 4) * side;
      options.push([x + half * .38 * side, below], [beside, mid], [beside, y - h],
        [beside, y], [beside, top], [x + half * side, below], [x + half * side, above],
        [beside, below], [beside, above], [beside + 22 * side, mid], [beside, top - h / 2]);
    }

    let score = Infinity;
    let choice = { left: x - half, right: x + half, top: below, bottom: below + h };
    function consider(lx: number, ly: number, penalty = 0) {
      const center = Math.max(half + 1, Math.min(width - half - 1, lx));
      const box = { left: center - half, right: center + half, top: ly, bottom: ly + h };
      if (ly < 0 || box.bottom > height) return;
      // A few pixels of padding can safely overlap a model. Avoid covering
      // another label or a control, even when the hardware is very dense.
      let overlap = Math.abs(center - x) + (ly === below ? 0 : 50) + penalty;
      for (let i = 0; i < occupied.length; i++) {
        const other = occupied[i];
        const dx = Math.min(box.right, other.right) - Math.max(box.left, other.left);
        const dy = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);
        if (dx <= 0 || dy <= 0) continue;
        if (i >= firstLabel || i < controls.length) overlap += 1800 + dx * dy;
        else overlap += Math.max(0, dx - 2) * Math.max(0, dy - 2);
      }
      if (overlap < score) {
        choice = box;
        score = overlap;
      }
    }
    for (const [lx, ly] of options) {
      consider(lx, ly);
      if (!score) break;
    }
    // Several devices can project onto the same patch of a phone screen.
    // Only search further afield when the immediate candidates are crowded.
    if (score >= 400 && y >= 0 && y <= height && x >= 0 && x <= width) {
      for (let dy = -144; dy <= 144; dy += 12) {
        for (let dx = -144; dx <= 144; dx += 16) {
          consider(x + dx, mid + dy, Math.abs(dy));
        }
      }
    }
    occupied.push(choice);
    const cx = choice.left + half;
    const offset = choice.top !== below || Math.abs(cx - x) > half * .65;
    return { node, x: cx, y: choice.top, offset, centerY: choice.top + h / 2,
      anchorX: x, anchorY: (top + bottom) / 2 };
  });
}
