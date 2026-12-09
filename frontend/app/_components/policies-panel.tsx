import { cabinLabel, legLabel } from "../../lib/flight-booking";
import { money } from "../../lib/money";
import type { BookingPolicies, FlightPolicy, HotelPolicy } from "../../lib/payments";

const isFlight = (policy: FlightPolicy | HotelPolicy): policy is FlightPolicy => "leg" in policy;

function Tiers({ tiers, unit }: { tiers: { days: number; refundPercentage: number }[]; unit: string }) {
  if (!tiers.length) return <p>No refund is given after booking.</p>;
  const sorted = [...tiers].sort((a, b) => b.days - a.days);
  return <ul>{sorted.map((tier) => <li key={tier.days}>
    {tier.days} or more days before {unit}: {tier.refundPercentage}% refund
  </li>)}</ul>;
}

/** PAY-02: the provider policies the traveler accepts before paying. */
export function PoliciesPanel({ policies }: { policies: BookingPolicies }) {
  return <section className="notice policies" aria-labelledby="policies-title">
    <h2 id="policies-title">Booking policies</h2>
    {policies.policies.map((policy, index) => isFlight(policy)
      ? <section key={policy.leg}>
        <h3>{legLabel[policy.leg]} flight · {cabinLabel(policy.cabinClass)}</h3>
        <p>Free baggage: {policy.freeBaggage.bags} {policy.freeBaggage.bags === 1 ? "bag" : "bags"}, up to {policy.freeBaggage.maxWeightKgPerBag} kg each.</p>
        <p>{policy.extraBaggage
          ? `Extra bags: ${money(policy.extraBaggage.pricePerBagMinorUnits, policies.currency)} each, up to ${policy.extraBaggage.maxExtraBagsPerPassenger} per passenger.`
          : "No extra bags can be added."}</p>
        <h4>Cancellation refunds</h4>
        <Tiers unit="departure" tiers={policy.cancellationTiers.map((t) => ({ days: t.daysBeforeDeparture, refundPercentage: t.refundPercentage }))} />
        {index === 0 && <p className="muted">{policy.cancellationRule}</p>}
      </section>
      : <section key="stay">
        <h3>Stay</h3>
        <p>Check-in from {policy.checkInTime}, check-out by {policy.checkOutTime} ({policy.timeZone} time).</p>
        <h4>Cancellation refunds</h4>
        <Tiers unit="check-in" tiers={policy.cancellationTiers.map((t) => ({ days: t.daysBeforeCheckIn, refundPercentage: t.refundPercentage }))} />
        <p className="muted">{policy.cancellationRule}</p>
      </section>)}
  </section>;
}
