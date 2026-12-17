import { Box, X } from "lucide-react";
import type { CSSProperties } from "react";
import type { TourPosition } from "@/lib/packetTour";
import { kindColor } from "@/lib/packetKinds";

export function PacketGuide({ position, onExit }: {
  position: TourPosition;
  onExit: () => void;
}) {
  const { tour, index, stop, ratio } = position;
  const { packet, stops } = tour;
  const next = stops[index + 1];
  const progress = (index + ratio) / Math.max(1, stops.length - 1);

  return (
    <section className="device-inspector packet-guide" aria-label="Following packet"
      style={{ "--packet-color": kindColor(packet.kind) } as CSSProperties}>
      <div className="device-head">
        <span className="tour-packet"><Box size={16} />{packet.label}</span>
        <button className="icon-btn" aria-label="Stop following packet" title="Show full network (Esc)"
          onClick={onExit}><X size={16} /></button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div className="device-title">
          <h3>{stop.node.label}</h3>
          <span className="label">{stop.action}</span>
        </div>
        <p>{stop.caption}</p>
      </div>
      <div className="tour-route">
        <div className="tour-track" aria-hidden="true">
          <div style={{ width: (progress * 100) + "%" }} />
          {stops.map(({ node }, i) => (
            <i key={node.id} data-reached={i <= index} title={node.label} />
          ))}
        </div>
        <span>{next ? "Next · " + next.node.label : packet.lost ? "No delivery" : "Destination"}</span>
      </div>
    </section>
  );
}
