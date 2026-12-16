"use client";

import { ChevronDown, Keyboard, Layers, Moon, PanelBottom, PanelLeft, PanelRight, Search, Sun } from "lucide-react";
import { BrandMark } from "./Icons";
import { availableLayers, layerNames } from "@/data";

export function Header({
  layer, onLayer, theme, onTheme, onSearch, onShortcuts, panels, onTogglePanel,
}: {
  layer: number | null;
  onLayer: (layer: number | null) => void;
  theme: "light" | "dark";
  onTheme: (theme: "light" | "dark") => void;
  onSearch: () => void;
  onShortcuts: () => void;
  panels: { rail: boolean; capture: boolean; aside: boolean };
  onTogglePanel: (panel: "rail" | "capture" | "aside") => void;
}) {
  const nextTheme = theme === "dark" ? "light" : "dark";
  return (
    <header className="header">
      <h1 className="brand">
        <BrandMark />
        <span>Protocol <em>Explorer</em></span>
      </h1>
      <div className="header-search">
        <button type="button" className="search-trigger" onClick={onSearch} aria-label="Search protocols">
          <Search size={16} /><span>Search protocols...</span><kbd>Ctrl K</kbd>
        </button>
        <label className="layer-switch">
          <Layers size={16} />
          {layer ? `L${layer} · ${layerNames[layer]}` : "All OSI layers"}
          <ChevronDown size={14} />
          <select
            aria-label="Filter by OSI layer"
            value={layer ?? ""}
            onChange={(e) => onLayer(Number(e.target.value) || null)}
          >
            <option value="">All OSI layers</option>
            {Object.entries(layerNames).map(([n, name]) => (
              <option key={n} value={n} disabled={!availableLayers.includes(Number(n))}>
                Layer {n} · {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="header-actions">
        <div className="panel-switch">
          {([
            ["rail", "protocol list", PanelLeft],
            ["capture", "packet table", PanelBottom],
            ["aside", "detail panel", PanelRight],
          ] as const).map(([key, name, Icon]) => (
            <button key={key} type="button" className="icon-btn"
              aria-label={`Toggle the ${name}`} title={`Toggle the ${name}`}
              aria-pressed={panels[key]} onClick={() => onTogglePanel(key)}>
              <Icon size={17} />
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn shortcuts" aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts" onClick={onShortcuts}>
          <Keyboard size={19} />
        </button>
        <button type="button" className="icon-btn" aria-label={`Switch to ${nextTheme} theme`}
          title={`Switch to ${nextTheme} theme`} onClick={() => onTheme(nextTheme)}>
          {theme === "dark" ? <Sun size={19} /> : <Moon size={18} />}
        </button>
      </div>
    </header>
  );
}