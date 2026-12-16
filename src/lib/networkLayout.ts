import type { Protocol } from "@/data/types";
import { floorProjection, DEFAULT_PITCH } from "./iso";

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
      3: [[0, 110], [214, 0], [428, 110]],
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
    return { ...node, ...project(x, y) };
  });
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  // Keep room for the toolbar, the projected height of the tallest rack and
  // two lines of device labels. Fit the rotated bounds, not the original ones.
  const toolbar = compact || nodes.length <= 3 || width < 650;
  const tilt = Math.min(1, Math.abs(yaw) / 16 + Math.abs(pitch - DEFAULT_PITCH) / 10);
  const headroom = toolbar ? 60 : 14 + 40 * tilt;
  const footroom = toolbar ? 58 : 20 + 30 * tilt;
  const scale = Math.min(
    width / (right - left + (compact ? 172 : 210)),
    Math.max(80, height - headroom - footroom) / (bottom - top + 190),
    1.95,
  );
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2 - 21;
  const placed = nodes.map((node) => ({
    ...node,
    x: node.x - cx,
    y: node.y - cy + (headroom - footroom) / (2 * scale),
  }));
  return {
    nodes: placed.sort((a, b) => a.y - b.y),
    positions: new Map(placed.map((node) => [node.id, node])),
    scale,
  };
}
