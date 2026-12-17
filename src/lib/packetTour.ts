import type { Packet, Protocol, TopologyNode } from "../data/types";
import { between, buildAdjacency, routeBetween, type Point, type AlongResult } from "./routing";

// All durations are measured in playback time, including the reading pauses.
const TRAVEL_MS = 1450;

function forwardCaption(protocol: Protocol, packet: Packet, node: TopologyNode, next: TopologyNode) {
  if (node.kind === "switch") {
    if (packet.protocol === "ARP" || packet.step === 0 || packet.step === 2)
      return "The switch floods the broadcast across the local network.";
    return `The switch forwards the Ethernet frame toward the ${next.label.toLowerCase()}.`;
  }
  if (protocol.id === "icmp" && packet.label === "PROBE TTL=2")
    return "The router lowers TTL from 2 to 1 and forwards the probe.";
  if (protocol.id === "wireguard")
    return "The router forwards the outer UDP packet. The tunnel contents stay encrypted.";
  if (protocol.id === "bgp")
    return "The transit router sits between these peers on the network map.";
  if (packet.kind === "dns") return packet.from === "client"
    ? "The router sends the DNS question toward the resolver."
    : "The router directs the DNS answer back to the client.";
  const destination = next.label.toLowerCase();
  if (packet.kind === "secure")
    return `The router uses the destination IP to forward traffic toward the ${destination}.`;
  return `The router forwards this ${packet.protocol} packet toward the ${destination}.`;
}

export function buildTours(protocol: Protocol) {
  const devices = new Map(protocol.nodes.map(node => [node.id, node]));
  const adjacency = buildAdjacency(protocol.links, id => devices.has(id));
  return protocol.packets.map(packet => {
    const route = routeBetween(packet.from, packet.to, adjacency);
    const nodes = route.map(id => devices.get(id)!);
    let duration = 0;
    const stops = nodes.map((node, index) => {
      const first = index === 0;
      const last = index === nodes.length - 1;
      const action = first ? "Sending" : !last ? "Forwarding" : packet.lost ? "Packet lost" : "Receiving";
      const caption = first ? packet.actions?.[0] ?? packet.info
        : last ? packet.actions?.[1] ?? protocol.steps[packet.step].summary
        : forwardCaption(protocol, packet, node, nodes[index + 1]);
      const start = duration;
      // Allow extra time for longer lines and for the initial camera move.
      duration += Math.max(2100, caption.split(/\s+/).length * 240) + (first ? 460 : 0);
      const departure = duration;
      if (!last) duration += TRAVEL_MS;
      return { node, action, caption, start, departure };
    });
    return { packet, route, stops, duration };
  });
}

export type Tour = ReturnType<typeof buildTours>[number];

export function locateTour(tour: Tour, fraction: number) {
  const time = fraction * tour.duration;
  const index = Math.max(0, tour.stops.findLastIndex(stop => stop.start <= time));
  const stop = tour.stops[index];
  const t = Math.max(0, Math.min(1, (time - stop.departure) / TRAVEL_MS));
  const ratio = t * t * (3 - 2 * t);
  return { tour, index, stop, ratio };
}

export type TourPosition = ReturnType<typeof locateTour>;

/** The camera and the packet use the same eased position. For a dropped
 * datagram the camera continues to the intended receiver without the cube. */
export function tourMotion(points: Point[], position: TourPosition): AlongResult | null {
  if (points.length < 2) return null;
  const { index, ratio } = position;
  const segment = Math.min(index, points.length - 2);
  return between(points, segment, segment === index ? ratio : 1, 38, ratio === 0);
}
