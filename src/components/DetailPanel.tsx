"use client";

import { memo, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, Layers, Network, Plug, Route } from "lucide-react";
import type { Packet, Protocol } from "@/data/types";
import { formatTime, kindColor } from "@/lib/packetKinds";

function Spec({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="spec">
      {rows.map((row) => (
        <div className="spec-row" key={row.label}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export const DetailPanel = memo(function DetailPanel({
  protocol, stepIndex, packet, packetIndex, showStep, onShowOverview, onSelectStep, address,
}: {
  protocol: Protocol;
  stepIndex: number;
  packet: Packet | null;
  packetIndex: number;
  showStep: boolean;
  onShowOverview: () => void;
  onSelectStep: (index: number) => void;
  address: (id: string) => string;
}) {
  const [expanded, setExpanded] = useState(false);
  const guide = useRef<HTMLElement>(null);
  const step = protocol.steps[stepIndex];
  const steps = protocol.steps.length;

  return (
    <aside className="guide panel" ref={guide} aria-label={showStep ? "Step details" : "Protocol overview"}>
      <div className="aside-scroll" key={showStep ? stepIndex : "overview"}>
        <div className="guide-title">
          <h2>{protocol.name}</h2>
          <span className="layer-badge" title={protocol.layerName}><Layers size={13} />Layer {protocol.layer}</span>
        </div>
        <p className="full-name">{protocol.fullName}</p>

        {showStep && step ? (
          <div className="step-detail">
            <div className="step-nav">
              <button className="text-btn" onClick={onShowOverview}><ArrowLeft size={14} /> Overview</button>
              <button className="icon-btn" disabled={!stepIndex} aria-label="Previous step"
                onClick={() => onSelectStep(stepIndex - 1)}><ChevronLeft size={16} /></button>
              <button className="icon-btn" disabled={stepIndex === steps - 1} aria-label="Next step"
                onClick={() => onSelectStep(stepIndex + 1)}><ChevronRight size={16} /></button>
            </div>
            <span className="label">Step {stepIndex + 1} of {steps}</span>
            <h3>{step.title}</h3>
            <p className="prose">{step.detail}</p>
            {packet && (
              <div className="packet-card" style={{ borderLeftColor: kindColor(packet.kind) }}>
                <span className="packet-tag" style={{ color: kindColor(packet.kind) }}>{packet.protocol}</span>
                <span>#{packetIndex + 1} · {formatTime(packet.t)} · {packet.size}</span>
                <p>{address(packet.from)} → {address(packet.to)}</p>
                <strong>{packet.payload ?? packet.info}</strong>
              </div>
            )}
            {step.facts && <Spec rows={step.facts} />}
          </div>
        ) : (
          <>
            <p className="prose">{expanded ? protocol.description : protocol.intro ?? protocol.description}</p>
            <dl className="quick-facts">
              <div><dt><Plug size={15} />Port</dt><dd>{protocol.port}</dd></div>
              <div><dt><Route size={15} />Transport</dt><dd>{protocol.transport}</dd></div>
            </dl>
            {expanded && <Spec rows={[
              { label: "Layer", value: protocol.layerName },
              { label: "Data format", value: protocol.format },
              ...(protocol.extra ?? []),
              { label: "Defined in", value: protocol.rfc },
            ]} />}
            <button className="text-btn more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? "Show less" : "More details"} <ChevronDown size={14} />
            </button>
          </>
        )}

        <section className="walkthrough">
          <h3><Network size={17} />How it works<span className="count">{steps} steps</span></h3>
          <ol>
            {protocol.steps.map((s, i) => (
              <li key={s.title}>
                <button className="step-row" aria-current={stepIndex === i ? "step" : undefined}
                  onClick={() => {
                    onSelectStep(i);
                    if (window.matchMedia("(max-width: 760px)").matches)
                      guide.current?.scrollIntoView({ block: "start" });
                  }}>
                  <span className="step-num">{i < stepIndex ? <Check size={14} /> : i + 1}</span>
                  <span>{s.title}<small>{s.summary}</small></span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </aside>
  );
});
