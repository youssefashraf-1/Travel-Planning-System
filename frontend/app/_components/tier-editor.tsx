"use client";

import type { Tier } from "../../lib/moderator";

/** Editable list of cancellation refund tiers. */
export function TierEditor({ tiers, onChange, unit }: { tiers: Tier[]; onChange: (tiers: Tier[]) => void; unit: string }) {
  const update = (index: number, patch: Partial<Tier>) => onChange(tiers.map((tier, i) => (i === index ? { ...tier, ...patch } : tier)));
  return <div className="tier-editor">
    {tiers.length === 0 && <p className="muted">No tiers: cancellations get no refund.</p>}
    {tiers.map((tier, index) => <div key={index} className="tier-row">
      <label className="auth-field">{unit}<input type="number" min="0" step="1" value={Number.isNaN(tier.days) ? "" : tier.days} onChange={(event) => update(index, { days: event.target.valueAsNumber })} /></label>
      <label className="auth-field">Refund %<input type="number" min="0" max="100" step="1" value={Number.isNaN(tier.refundPercentage) ? "" : tier.refundPercentage} onChange={(event) => update(index, { refundPercentage: event.target.valueAsNumber })} /></label>
      <button type="button" className="link-button danger-link" onClick={() => onChange(tiers.filter((_, i) => i !== index))}>Remove</button>
    </div>)}
    <button type="button" className="link-button" onClick={() => onChange([...tiers, { days: 0, refundPercentage: 0 }])}>+ Add tier</button>
  </div>;
}
