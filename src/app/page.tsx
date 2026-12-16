"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { protocols, protocolsById } from "@/data";
import type { ProtocolCategory } from "@/data/types";
import { usePlayback } from "@/lib/usePlayback";
import { CapturePanel } from "@/components/CapturePanel";
import { CommandPalette } from "@/components/CommandPalette";
import { DetailPanel } from "@/components/DetailPanel";
import { Header } from "@/components/Header";
import { Box, GitFork, Layers, Maximize, Minimize, Menu, X } from "lucide-react";
import { Player } from "@/components/Player";
import { NetworkDiagram } from "@/components/NetworkDiagram";
import { ProtocolRail } from "@/components/ProtocolRail";
import { SequenceDiagram } from "@/components/SequenceDiagram";
import { StackDiagram } from "@/components/StackDiagram";


const THEME_KEY = "protocol-explorer-theme";

type View = "network" | "sequence" | "stack";

/** V cycles the views in this order. */
const VIEW_ORDER: View[] = ["network", "sequence", "stack"];
const views = {
  network: { label: "3D Network", icon: Box },
  sequence: { label: "Sequence", icon: GitFork },
  stack: { label: "Stack", icon: Layers },
};

export default function Page() {
  const [selectedId, setSelectedId] = useState(protocols[0].id);
  const [category, setCategory] = useState<ProtocolCategory | "all">("all");
  const [layer, setLayer] = useState<number | null>(null);
  const [view, setView] = useState<View>("network");
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [panels, setPanels] = useState({ rail: true, capture: true, aside: true });
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [forceOverview, setForceOverview] = useState(true);
  const [pinnedStep, setPinnedStep] = useState<number | null>(null);

  const protocol = protocolsById.get(selectedId) ?? protocols[0];
  const playback = usePlayback(protocol.packets);
  const { currentIndex, delivered, flight } = playback;

  /* --- theme ------------------------------------------------------------ */

  useEffect(() => {
    if (document.documentElement.dataset.theme === "light") setTheme("light");
  }, []);

  const changeTheme = (next: "light" | "dark") => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // The theme still applies for this session.
    }
  };

  /* --- derived ---------------------------------------------------------- */

  const visibleProtocols = useMemo(
    () =>
      protocols.filter(
        (p) =>
          (category === "all" || p.category === category) &&
          (layer === null || p.layer === layer),
      ),
    [category, layer],
  );

  const address = useCallback(
    (id: string) => {
      const node = protocol.nodes.find((n) => n.id === id);
      return node?.sublabel || node?.label || id;
    },
    [protocol],
  );

  const currentPacket = currentIndex >= 0 ? protocol.packets[currentIndex] : null;
  const currentStep = pinnedStep ?? currentPacket?.step ?? 0;
  const showStep = !forceOverview && (pinnedStep !== null || currentIndex >= 0);

  useEffect(() => {
    if (currentIndex >= 0) {
      setPinnedStep(null);
      setForceOverview(false);
    }
  }, [currentIndex]);

  const reset = useCallback(() => {
    playback.reset();
    setPinnedStep(null);
    setForceOverview(true);
  }, [playback.reset]);

  const selectProtocol = useCallback((id: string) => {
    setMenuOpen(false);
    setSelectedId(id);
    reset();
  }, [reset]);

  const selectStep = useCallback(
    (index: number) => {
      const packetIndex = protocol.packets.findIndex((p) => p.step === index);
      setForceOverview(false);
      if (packetIndex >= 0) {
        setPinnedStep(null);
        playback.seekTo(packetIndex);
      } else {
        // Position the clock just before the next exchange, including for
        // a local preparation step before the very first packet.
        const next = protocol.packets.findIndex((p) => p.step > index);
        playback.seekTo((next < 0 ? protocol.packets.length : next) - 1);
        setPinnedStep(index);
      }
    },
    [protocol, playback],
  );

  /* --- keyboard --------------------------------------------------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }

      if (typing || paletteOpen) return;
      if (e.key === "Escape") {
        if (shortcutsOpen) setShortcutsOpen(false);
        else if (menuOpen) setMenuOpen(false);
        else setFocusMode(false);
        return;
      }
      if (shortcutsOpen || menuOpen || e.ctrlKey || e.metaKey || e.altKey) return;

      switch (e.key) {
        case " ":
          if (target instanceof HTMLButtonElement && target.matches(":focus-visible")) return;
          e.preventDefault();
          playback.toggle();
          break;
        case "ArrowRight":
          e.preventDefault();
          playback.step();
          break;
        case "ArrowLeft":
          e.preventDefault();
          playback.back();
          break;
        default:
          if (e.key.toLowerCase() === "r") reset();
          if (e.key.toLowerCase() === "v")
            setView((v) => VIEW_ORDER[(VIEW_ORDER.indexOf(v) + 1) % VIEW_ORDER.length]);
          if (e.key === "?") setShortcutsOpen((open) => !open);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playback, paletteOpen, shortcutsOpen, menuOpen, reset]);

  /* --- render ----------------------------------------------------------- */

  const shown = focusMode ? { rail: false, capture: false, aside: false } : panels;

  return (
    <div className="app" data-focus={focusMode}>
      <Header
        layer={layer}
        onLayer={(value) => {
          setLayer(value);
          if (window.matchMedia("(max-width: 1000px)").matches) setMenuOpen(true);
        }}
        theme={theme}
        onTheme={changeTheme}
        onSearch={() => setPaletteOpen(true)}
        onShortcuts={() => setShortcutsOpen(true)}
        panels={shown}
        onTogglePanel={(panel) => {
          setFocusMode(false);
          setPanels((p) => ({ ...p, [panel]: !shown[panel] }));
        }}
      />
      <main className="workspace" data-rail={shown.rail} data-aside={shown.aside}
        data-menu={menuOpen}>
        {menuOpen && (
          <button className="menu-scrim" aria-label="Close protocols" onClick={() => setMenuOpen(false)} />
        )}
        {(shown.rail || menuOpen) && (
          <ProtocolRail
            protocols={visibleProtocols}
            selected={protocol}
            category={category}
            onCategory={setCategory}
            onSelect={selectProtocol}
            playing={playback.playing}
          />
        )}

        <div className="stage" data-capture={shown.capture}>
          <section className="diagram" aria-label="Diagram" data-view={view}>
            <div className="map-toolbar">
              <button className="menu-btn icon-btn" onClick={() => setMenuOpen(true)} aria-label="Open protocols">
                <Menu size={17} />
              </button>
              <div className="view-switch" role="group" aria-label="Diagram view">
                {VIEW_ORDER.map((id) => {
                  const { icon: Icon, label } = views[id];
                  return (
                    <button type="button" key={id} aria-label={label} aria-pressed={view === id}
                      onClick={() => setView(id)}>
                      <Icon size={16} />{label}
                    </button>
                  );
                })}
              </div>
              <button type="button" className="icon-btn focus-btn" aria-pressed={focusMode}
                aria-label={focusMode ? "Exit focus mode" : "Diagram only"}
                title={focusMode ? "Exit focus mode" : "Diagram only"}
                onClick={() => setFocusMode(!focusMode)}>
                {focusMode ? <Minimize size={17} /> : <Maximize size={17} />}
              </button>
            </div>
            {view === "network" && (
              <NetworkDiagram
                key={protocol.id}
                protocol={protocol}
                flight={flight}
                lastPacket={pinnedStep === null ? currentPacket : null}
                stepIndex={currentStep}
                overview={!showStep}
              />
            )}
            {view === "sequence" && (
              <SequenceDiagram
                protocol={protocol}
                delivered={delivered}
                flight={flight}
                currentIndex={currentIndex}
              />
            )}
            {view === "stack" && (
              <StackDiagram protocol={protocol} flight={flight} lastPacket={currentPacket} />
            )}
          </section>

          <Player playback={playback} packets={protocol.packets} reset={reset} />
          {shown.capture && (
            <CapturePanel packets={protocol.packets} playback={playback} address={address} />
          )}
        </div>

        {shown.aside && (
          <DetailPanel
            key={protocol.id}
            protocol={protocol}
            stepIndex={currentStep}
            packet={pinnedStep === null ? currentPacket : null}
            packetIndex={currentIndex}
            showStep={showStep}
            onShowOverview={() => setForceOverview(true)}
            onSelectStep={selectStep}
            address={address}
          />
        )}
      </main>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelect={(id) => {
          setCategory("all");
          setLayer(null);
          selectProtocol(id);
        }}
      />

      {shortcutsOpen && (
        <div
          className="overlay"
          role="presentation"
          onMouseDown={(e) => e.target === e.currentTarget && setShortcutsOpen(false)}
        >
          <div className="palette" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
            <div className="panel-head">
              <h2 className="panel-title">Keyboard</h2>
              <button type="button" className="icon-btn" aria-label="Close" onClick={() => setShortcutsOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="aside-scroll">
              <dl className="spec" style={{ marginTop: 0, borderTop: "none" }}>
                {[
                  { label: "Ctrl K", value: "Search protocols" },
                  { label: "Space", value: "Play or pause the capture" },
                  { label: "→", value: "Step forward one packet" },
                  { label: "←", value: "Step back one packet" },
                  { label: "R", value: "Reset the capture" },
                  { label: "V", value: "Cycle network, sequence and stack views" },
                  { label: "?", value: "Show this list" },
                ].map((row) => (
                  <div className="spec-row" key={row.label}>
                    <dt className="label">{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}