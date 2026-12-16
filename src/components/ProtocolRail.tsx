"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity, ArrowLeftRight, ArrowRightLeft, Cable, ChevronDown, ChevronRight, Clock,
  FileUp, Globe, Inbox, KeyRound, LockKeyhole, Mail, Network, Radio, Route,
  Router, Send, Server, Shield, ShieldCheck, SlidersHorizontal, Terminal, Video,
  Waypoints, Zap, type LucideIcon,
} from "lucide-react";
import { categories, countByCategory, type Protocol, type ProtocolCategory } from "@/data";

const icons: Record<string, LucideIcon> = {
  http: Globe, dns: Network, websocket: ArrowLeftRight, quic: Zap, smtp: Mail, imap: Inbox,
  ftp: FileUp, webrtc: Video, tcp: ArrowRightLeft, udp: Send, ip: Waypoints, arp: Cable,
  dhcp: Router, icmp: Activity, bgp: Route, ntp: Clock, https: LockKeyhole, tls: ShieldCheck,
  ssh: Terminal, doh: Shield, wireguard: KeyRound,
};

export function ProtocolRail({
  protocols, selected, category, onCategory, onSelect, playing,
}: {
  protocols: Protocol[];
  selected: Protocol;
  category: ProtocolCategory | "all";
  onCategory: (id: ProtocolCategory | "all") => void;
  onSelect: (id: string) => void;
  playing: boolean;
}) {
  const [closed, setClosed] = useState<Partial<Record<ProtocolCategory, boolean>>>({});
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = list.current;
    const active = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!active || !box) return;
    if (active.offsetTop < box.scrollTop || active.offsetTop + active.clientHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = Math.max(0, active.offsetTop - box.clientHeight / 3);
  }, [selected, category, protocols]);

  return (
    <nav className="rail panel" aria-label="Protocol catalogue">
      <div className="rail-head">
        <h2>Protocols</h2>
        <span className="count">{protocols.length}</span>
        <label className={`icon-btn filter${category === "all" ? "" : " selected"}`} title="Filter categories">
          <SlidersHorizontal size={16} />
          <select aria-label="Filter categories" value={category}
            onChange={(e) => {
              setClosed({});
              onCategory(e.target.value as ProtocolCategory | "all");
            }}>
            {categories.map((cat) => (
              <option value={cat.id} key={cat.id}>
                {cat.id === "all" ? "All categories" : cat.label} ({countByCategory(cat.id)})
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="rail-list" ref={list}>
        {categories.map(({ id, label }) => {
          if (id === "all") return null;
          const group = protocols.filter((p) => p.category === id);
          if (!group.length) return null;
          return (
            <div className="rail-group" key={id}>
              <button type="button" className="category label" aria-expanded={!closed[id]}
                onClick={() => setClosed({ ...closed, [id]: !closed[id] })}>
                {label}<ChevronDown size={14} />
              </button>
              {!closed[id] && group.map((protocol) => {
                const current = protocol === selected;
                const Icon = icons[protocol.id] ?? Server;
                return (
                  <button key={protocol.id} type="button" className="proto-btn" aria-current={current}
                    title={protocol.tagline} onClick={() => onSelect(protocol.id)}>
                    <Icon size={17} />{protocol.name}
                    {current && (playing ? <Radio size={16} /> : <ChevronRight size={15} />)}
                  </button>
                );
              })}
            </div>
          );
        })}
        {!protocols.length && (
          <button className="text-btn" onClick={() => onCategory("all")}>Show all categories</button>
        )}
      </div>
    </nav>
  );
}