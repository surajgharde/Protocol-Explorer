import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { Protocol, TopologyNode } from "@/data/types";
import { deviceRole } from "@/data/deviceRoles";

export function DeviceInspector({ protocol, node, onInspect }: {
  protocol: Protocol;
  node: TopologyNode;
  onInspect: (id: string | null) => void;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => { close.current?.focus({ preventScroll: true }); }, []);
  const index = protocol.nodes.indexOf(node);
  const count = protocol.nodes.length;
  const adjacent = (by: number) => protocol.nodes[(index + by + count) % count];

  return (
    <section className="device-inspector" aria-label={`${node.label} in ${protocol.name}`}>
      <div className="device-head">
        <span className="label">{protocol.name} · {index + 1} / {count}</span>
        <button className="icon-btn" aria-label="Previous device" title={adjacent(-1).label}
          onClick={() => onInspect(adjacent(-1).id)}><ChevronLeft size={16} /></button>
        <button className="icon-btn" aria-label="Next device" title={adjacent(1).label}
          onClick={() => onInspect(adjacent(1).id)}><ChevronRight size={16} /></button>
        <button className="icon-btn" ref={close} aria-label="Back to network" title="Back to network (Esc)"
          onClick={() => onInspect(null)}><X size={16} /></button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div className="device-title">
          <h3>{node.label}</h3>
          {node.sublabel && <code>{node.sublabel}</code>}
        </div>
        <p key={node.id}>{deviceRole(protocol, node)}</p>
      </div>
    </section>
  );
}