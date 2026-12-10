"use client";

import { useState, type FormEvent } from "react";
import type { City, HotelDetails } from "../../../lib/hotels";
import { manage, tiersError, uploadImage, type Tier } from "../../../lib/moderator";
import { ConfirmButton } from "../../_components/confirm-button";
import { TierEditor } from "../../_components/tier-editor";

type ManagedHotel = HotelDetails & { photos: { id: string; url: string }[] };

/** HTL-01, HTL-09, HTL-10: profile, photos, check-in/out times and refund tiers. */
export function HotelProfile({ hotel, cities, reload }: { hotel: ManagedHotel; cities: City[]; reload: () => Promise<void> }) {
  const [form, setForm] = useState({
    name: hotel.name, address: hotel.address, cityId: hotel.cityId, description: hotel.description,
    starClass: String(hotel.starClass), amenities: hotel.amenities.join(", "),
  });
  const [checkIn, setCheckIn] = useState(hotel.policy?.checkInTime ?? "14:00");
  const [checkOut, setCheckOut] = useState(hotel.policy?.checkOutTime ?? "12:00");
  const [tiers, setTiers] = useState<Tier[]>((hotel.policy?.cancellationTiers ?? []).map((t) => ({ days: t.daysBeforeCheckIn, refundPercentage: t.refundPercentage })));
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });

  const run = async (work: () => Promise<unknown>, done: string) => {
    setError(""); setMessage("");
    try { await work(); await reload(); setMessage(done); } catch (caught) { setError(caught instanceof Error ? caught.message : "That did not work."); }
  };

  function saveProfile(event: FormEvent) {
    event.preventDefault();
    const city = cities.find((c) => c.id === form.cityId);
    const stars = Number(form.starClass);
    if (!form.name.trim() || !form.address.trim() || !form.description.trim()) return setError("Name, address and description are required.");
    if (!city) return setError("Choose an official city.");
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return setError("Star class is 1 to 5.");
    void run(() => manage(`/api/hotels/${hotel.id}`, "PATCH", {
      name: form.name.trim(), address: form.address.trim(), cityId: city.id, countryCode: city.countryCode, description: form.description.trim(),
      starClass: stars, amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
    }), "Profile saved.");
  }

  function savePolicies(event: FormEvent) {
    event.preventDefault();
    const issue = tiersError(tiers);
    if (issue) return setError(issue);
    void run(() => manage(`/api/hotels/${hotel.id}/policies`, "PUT", {
      checkInTime: checkIn, checkOutTime: checkOut,
      cancellationTiers: tiers.map((t) => ({ daysBeforeCheckIn: t.days, refundPercentage: t.refundPercentage })),
    }), "Policies saved. Existing reservations keep the policy they booked under.");
  }

  return <>
    <form className="notice booking-grid" onSubmit={saveProfile} aria-labelledby="hotel-profile">
      <h2 id="hotel-profile" className="wide">Profile</h2>
      <label className="auth-field">Name<input value={form.name} onChange={set("name")} /></label>
      <label className="auth-field">Star class<select value={form.starClass} onChange={set("starClass")}>{[1, 2, 3, 4, 5].map((s) => <option key={s}>{s}</option>)}</select></label>
      <label className="auth-field wide">Address<input value={form.address} onChange={set("address")} /></label>
      <label className="auth-field">City<select value={form.cityId} onChange={set("cityId")}>{cities.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.countryCode})</option>)}</select></label>
      <label className="auth-field">Amenities (comma separated)<input value={form.amenities} onChange={set("amenities")} /></label>
      <label className="auth-field wide">Description<textarea rows={4} value={form.description} onChange={set("description")} /></label>
      <div className="account-actions wide"><button type="submit">Save profile</button></div>
    </form>
    <section className="notice" aria-labelledby="hotel-photos">
      <h2 id="hotel-photos">Photos</h2>
      {hotel.photos.length === 0 && <p className="muted">No photos yet. Add up to 5 JPG or PNG images (5 MB each).</p>}
      <div className="activity-images">{hotel.photos.map((photo) => <figure key={photo.id}>
        <img src={photo.url} alt={`${hotel.name} photo`} />
        <ConfirmButton label="Remove" title="Remove this photo?" message="It disappears from the hotel page." confirmLabel="Remove photo"
          onConfirm={async () => { await manage(`/api/hotels/${hotel.id}/photos/${photo.id}`, "DELETE", { confirm: true }); await reload(); }} />
      </figure>)}</div>
      {hotel.photos.length < 5 && <label className="booking-link file-label">Add photo
        <input type="file" accept="image/jpeg,image/png" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void run(() => uploadImage(`/api/hotels/${hotel.id}/photos`, file), "Photo added."); }} />
      </label>}
    </section>
    <form className="notice" onSubmit={savePolicies} aria-labelledby="hotel-policies">
      <h2 id="hotel-policies">Policies</h2>
      <div className="booking-grid">
        <label className="auth-field">Check-in from ({hotel.timeZone})<input type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} /></label>
        <label className="auth-field">Check-out by<input type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} /></label>
      </div>
      <h3>Cancellation refunds</h3>
      <TierEditor tiers={tiers} onChange={setTiers} unit="Days before check-in" />
      <button type="submit">Save policies</button>
    </form>
    {error && <p className="notice" role="alert">{error}</p>}
    {message && <p className="notice" role="status">{message}</p>}
  </>;
}
