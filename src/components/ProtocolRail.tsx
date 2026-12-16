"use client";

import { memo, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Radio, SlidersHorizontal } from "lucide-react";
import { ProtocolIcon } from "./Icons";
import { categories, countByCategory, type Protocol, type ProtocolCategory } from "@/data";

export const ProtocolRail = memo(function ProtocolRail({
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
    setClosed((prev) => prev[selected.category] ? { ...prev, [selected.category]: false } : prev);
  }, [selected]);
  useEffect(() => {
    const box = list.current;
    const active = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!active || !box) return;
    if (active.offsetTop < box.scrollTop || active.offsetTop + active.clientHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = Math.max(0, active.offsetTop - box.clientHeight / 3);
  }, [selected, category, protocols, closed[selected.category]]);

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
                return (
                  <button key={protocol.id} type="button" className="proto-btn" aria-current={current}
                    title={protocol.tagline} onClick={() => onSelect(protocol.id)}>
                    <ProtocolIcon id={protocol.id} />{protocol.name}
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
});