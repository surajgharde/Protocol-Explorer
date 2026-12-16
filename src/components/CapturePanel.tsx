"use client";

import { memo, useEffect, useRef } from "react";
import { Activity, CircleHelp } from "lucide-react";
import type { Packet } from "@/data/types";
import { formatTime, kindColor, packetKindOrder, packetKinds } from "@/lib/packetKinds";

export const CapturePanel = memo(function CapturePanel({ packets, currentIndex, onInspect, address }: {
  packets: Packet[];
  currentIndex: number;
  onInspect: (index: number) => void;
  address: (id: string) => string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const presentKinds = packetKindOrder.filter((kind) => packets.some((p) => p.kind === kind));

  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const row = box.querySelector<HTMLElement>('[aria-current="true"]');
    if (!row) {
      box.scrollTop = 0;
      return;
    }
    // Follow the row inside the table only. A viewport change can shrink
    // this scroller even when the trace is paused on the same packet.
    const observer = new ResizeObserver(() => {
      const head = box.querySelector("thead")?.clientHeight ?? 0;
      const top = row.offsetTop - head;
      const bottom = row.offsetTop + row.offsetHeight - box.clientHeight;
      if (top < box.scrollTop) box.scrollTop = top;
      else if (bottom > box.scrollTop) box.scrollTop = bottom;
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [currentIndex, packets]);

  return (
    <section className="capture-panel panel" aria-label="Packet capture">
      <div className="panel-head">
        <h2><Activity size={17} /> Packet flow</h2>
        <span className="capture-help" tabIndex={0}
          aria-label="Illustrative capture with routine acknowledgments omitted. Select a row to inspect it.">
          <CircleHelp size={14} />
          <span role="tooltip">Illustrative capture with routine acknowledgments omitted. Select a row to inspect it.</span>
        </span>
        <div className="legend">
          {presentKinds.map((kind) => (
            <span key={kind}><i style={{ background: kindColor(kind) }} />{packetKinds[kind].label}</span>
          ))}
        </div>
      </div>
      <div className="capture-scroll" ref={scroller}>
        <table className="capture">
          <thead>
            <tr>
              <th>No.</th><th>Time</th><th>Source</th><th>Destination</th>
              <th>Protocol</th><th>Info</th><th>Size</th>
            </tr>
          </thead>
          <tbody>
            {packets.map((packet, i) => (
              <tr key={i} aria-current={i === currentIndex} data-upcoming={i > currentIndex && currentIndex >= 0}
                onClick={() => onInspect(i)}>
                <td>
                  <button aria-label={`Inspect packet ${i + 1}`} title="Inspect packet">{i + 1}</button>
                </td>
                <td>{formatTime(packet.t)}</td>
                <td>{address(packet.from)}</td>
                <td>{address(packet.to)}</td>
                <td><span className="packet-tag" style={{ color: kindColor(packet.kind) }}>{packet.protocol}</span></td>
                <td><div className="col-info" title={packet.info}>{packet.info}</div></td>
                <td>{packet.size}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
});
