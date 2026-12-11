import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createConnection, Types, type Connection } from 'mongoose';
import { ACCOUNTS, EGP } from './evaluation-data';
import { day, readManifest, runScript } from './evaluation-runtime';
import { EVALUATION_DIR } from './seed-evaluation';

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Prints the Seed List with a tick for every row that is ready in the
 * database: the "Ready?" column. Read-only.
 *
 *   npm run evaluation:check
 */
export async function checkEvaluation(connection: Connection) {
  const db = connection.db!;
  const manifest = await readManifest(connection);
  if (!manifest?.finishedAt)
    throw new Error('No evaluation data. Run npm run seed:evaluation first.');
  const D = manifest.evaluationDate;
  const ids = manifest.ids;
  const oid = (key: string) => new Types.ObjectId(ids[key]);
  const one = (col: string, key: string) =>
    db.collection(col).findOne({ _id: oid(key) }) as Promise<Doc | null>;
  const now = new Date();
  const results: [string, boolean, string][] = [];
  const check = async (
    seedId: string,
    test: () => Promise<boolean | string>,
  ) => {
    try {
      const outcome = await test();
      results.push([
        seedId,
        outcome === true,
        outcome === true ? '' : String(outcome || 'not as listed'),
      ]);
    } catch (error) {
      results.push([seedId, false, (error as Error).message]);
    }
  };
  const user = async (key: string) => (await one('users', key)) as Doc;
  const booking = async (
    key: string,
    col = key.startsWith('FB') ? 'flightbookings' : 'hotelbookings',
  ) => (await one(col, key)) as Doc;
  const flight = async (key: string) => (await one('flights', key)) as Doc;
  const cabins = async (key: string) =>
    (await db
      .collection('cabininventories')
      .find({ flightId: oid(key) })
      .toArray()) as Doc[];
  const airportCode = async (id: Types.ObjectId) =>
    ((await db.collection('airports').findOne({ _id: id })) as Doc)
      ?.iataCode as string;
  const free = (c: Doc) => c.totalSeats - c.bookedSeats - c.heldSeats;
  const paid = async (key: string) => {
    const payment = await db
      .collection('payments')
      .findOne({ bookingId: oid(key), status: 'succeeded' });
    return !!payment && String(payment.stripePaymentIntentId).startsWith('pi_');
  };

  await check('REF', async () => {
    const counts = await Promise.all(
      ['countries', 'cities', 'airports', 'attractions'].map((c) =>
        db.collection(c).countDocuments(),
      ),
    );
    const egp = await db
      .collection('currencies')
      .findOne({ _id: 'EGP' } as object);
    return (
      (counts.every((n) => n >= 8) && !!egp) || `counts ${counts.join('/')}`
    );
  });
  await check(
    'CFG',
    async () =>
      !!process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ||
      'STRIPE_SECRET_KEY is not a test key',
  );
  await check('A1', async () => (await user('A1'))?.role === 'admin');
  await check('U1', async () => {
    const u = await user('U1');
    return (
      (u.status === 'active' && u.preferredCurrency === 'EGP') ||
      `${u.status}/${u.preferredCurrency}`
    );
  });
  await check('U2', async () => (await user('U2')).status === 'active');
  await check('U3', async () => (await user('U3')).status === 'suspended');
  await check('U4', async () => {
    const u = await user('U4');
    return (
      (u.lockedUntil && u.lockedUntil > now) ||
      'not locked now: run npm run evaluation:reapply'
    );
  });
  await check('U5', async () => {
    const upcoming =
      (await db
        .collection('flightbookings')
        .countDocuments({
          userId: oid('U5'),
          status: { $in: ['confirmed', 'pending_payment'] },
        })) +
      (await db
        .collection('hotelbookings')
        .countDocuments({
          userId: oid('U5'),
          status: { $in: ['confirmed', 'pending_payment'] },
        }));
    const post = await one('blogposts', 'P15');
    const itin = await one('itineraries', 'I6');
    return (
      (upcoming === 0 &&
        post?.status === 'published' &&
        itin?.visibility === 'public') ||
      `upcoming ${upcoming}`
    );
  });
  await check(
    'U6',
    async () =>
      (await user('U6')).status === 'active' &&
      (await booking('FB4')).status === 'confirmed',
  );
  await check('U7', async () => (await user('U7')).status === 'active');
  for (const [key, provider] of [
    ['M1', 'AL1'],
    ['M2', 'AL2'],
    ['M3', 'H1'],
    ['M4', 'H2'],
    ['M5', 'AL4'],
  ])
    await check(key, async () => {
      const u = await user(key);
      return (
        (String(u.assignedProviderId) === ids[provider] &&
          !u.mustChangePassword) ||
        'wrong provider'
      );
    });
  await check('ACC-LIST', async () => {
    const n = await db
      .collection('users')
      .countDocuments({ email: { $in: ACCOUNTS.map((a) => a.email) } });
    return n >= 11 || `${n} accounts`;
  });
  await check('S1', async () => {
    const old = await db.collection('sessions').countDocuments({
      userId: oid('U2'),
      revokedAt: { $exists: false },
      lastActivityAt: { $lt: new Date(now.getTime() - 30 * 60_000) },
    });
    return (
      old > 0 ||
      'no inactive U2 session: sign in as U2, then run npm run evaluation:reapply'
    );
  });

  await check('AL1', async () => {
    const a = (await one('airlines', 'AL1')) as Doc;
    const tiers = a.cancellationTiers
      .map((t: Doc) => `${t.daysBeforeDeparture}:${t.refundPercentage}`)
      .sort()
      .join(',');
    return (
      (a.isActive &&
        !!a.logoUrl &&
        tiers === '1:20,3:50,7:100' &&
        a.extraBaggagePolicy?.pricePerBagMinorUnits === EGP(200) &&
        a.extraBaggagePolicy?.maxExtraBagsPerPassenger === 2) ||
      `tiers ${tiers}`
    );
  });
  await check('AL2', async () => {
    const owns = await db
      .collection('flights')
      .countDocuments({
        _id: { $in: [oid('F8'), oid('F10'), oid('F11')] },
        airlineId: oid('AL2'),
      });
    return (
      ((await one('airlines', 'AL2'))?.isActive && owns === 3) ||
      `owns ${owns}/3`
    );
  });
  await check(
    'AL4',
    async () =>
      (await one('airlines', 'AL4'))?.isActive === true &&
      (await flight('F9')).status === 'scheduled',
  );

  const route = async (key: string) => {
    const f = await flight(key);
    return `${await airportCode(f.departureAirportId)}-${await airportCode(f.arrivalAirportId)}`;
  };
  const second = manifest.secondCity.iataCode;
  await check('F1', async () => {
    const f = await flight('F1');
    const c = await cabins('F1');
    const eco = c.find((x) => x.cabinClass === 'economy')!;
    const bus = c.find((x) => x.cabinClass === 'business')!;
    return (
      ((await route('F1')) === `CAI-${second}` &&
        f.departureLocalDate === day(D, 5) &&
        eco.priceMinorUnits === EGP(1000) &&
        eco.freeBagCount === 1 &&
        eco.maxBagWeightKg === 23 &&
        bus.priceMinorUnits === EGP(2000) &&
        free(eco) >= 10) ||
      'route, date, fare or seats differ'
    );
  });
  await check(
    'F2',
    async () =>
      (await route('F2')) === `${second}-CAI` &&
      (await flight('F2')).departureLocalDate === day(D, 9),
  );
  await check('F3', async () => {
    const eco = (await cabins('F3')).find((x) => x.cabinClass === 'economy')!;
    return (
      ((await flight('F3')).status === 'scheduled' && free(eco) === 1) ||
      `${free(eco)} economy seats free`
    );
  });
  await check(
    'F4',
    async () =>
      (await flight('F4')).departureLocalDate === day(D, 5) &&
      (await route('F4')) !== `CAI-${second}`,
  );
  await check('F5', async () => (await flight('F5')).status === 'scheduled');
  await check('HOLD-F5', async () => {
    const hold = await db
      .collection('flightbookings')
      .findOne({
        'segments.flightId': oid('F5'),
        status: 'pending_payment',
        holdExpiresAt: { $gt: now },
      });
    return (
      !!hold ||
      'no live hold: run npm run evaluation:reapply right before FLT-S08'
    );
  });
  await check('F6', async () => {
    const f = await flight('F6');
    return (f.status === 'departed' && f.departureAt < now) || f.status;
  });
  await check('F7', async () => {
    const f = await flight('F7');
    const zones = await db
      .collection('airports')
      .find({ _id: { $in: [f.departureAirportId, f.arrivalAirportId] } })
      .toArray();
    return (
      (f.departureAt > now &&
        new Set(zones.map((z) => z.timeZone)).size === 2) ||
      'same zone'
    );
  });
  await check(
    'F8',
    async () => String((await flight('F8')).airlineId) === ids.AL2,
  );
  await check(
    'F9',
    async () =>
      String((await flight('F9')).airlineId) === ids.AL4 &&
      (await flight('F9')).status === 'scheduled',
  );
  await check('F10 / F11', async () => {
    const [a, b] = [await route('F10'), await route('F11')];
    return (
      (a.endsWith('-CAI') &&
        !a.startsWith('CAI') &&
        b === `CAI-${a.slice(0, 3)}` &&
        (await flight('F10')).departureLocalDate === day(D, 5) &&
        (await flight('F11')).departureLocalDate === day(D, 8)) ||
      `${a} ${b}`
    );
  });
  const fb = async (
    key: string,
    owner: string,
    status: string,
    flightKey?: string,
  ) => {
    const b = await booking(key);
    const ok =
      String(b.userId) === ids[owner] &&
      b.status === status &&
      (!flightKey || String(b.segments[0].flightId) === ids[flightKey]);
    return ok || `${b.status}`;
  };
  await check(
    'FB1',
    async () =>
      (await fb('FB1', 'U1', 'confirmed', 'F4')) === true &&
      (await paid('FB1')),
  );
  await check('FB2', () => fb('FB2', 'U1', 'cancelled'));
  await check('FB3', async () => {
    const b = await booking('FB3');
    return (
      ((await fb('FB3', 'U2', 'confirmed', 'F4')) === true &&
        b.totalMinorUnits === EGP(1000) &&
        b.passengers.length === 1 &&
        b.segments.length === 1 &&
        (await paid('FB3'))) ||
      `total ${b.totalMinorUnits}`
    );
  });
  await check(
    'FB4',
    async () =>
      (await fb('FB4', 'U6', 'confirmed', 'F9')) === true &&
      (await paid('FB4')),
  );
  await check(
    'FB5',
    async () =>
      (await fb('FB5', 'U2', 'confirmed', 'F5')) === true &&
      (await paid('FB5')),
  );
  await check('FB6', () => fb('FB6', 'U1', 'completed', 'F6'));
  await check('FB7', async () => {
    const pay = await db
      .collection('payments')
      .findOne({ bookingId: oid('FB7') });
    return (
      ((await fb('FB7', 'U2', 'expired')) === true &&
        pay?.status === 'cancelled') ||
      `payment ${pay?.status}`
    );
  });
  await check('EMPTY', async () => {
    const [cai, hnd] = await Promise.all(
      ['CAI', 'HND'].map((c) =>
        db.collection('airports').findOne({ iataCode: c }),
      ),
    );
    const n = await db
      .collection('flights')
      .countDocuments({
        departureAirportId: cai!._id,
        arrivalAirportId: hnd!._id,
        departureLocalDate: day(D, 5),
      });
    return n === 0 || `${n} flights CAI-HND on ${day(D, 5)}`;
  });

  const hotel = async (key: string) => (await one('hotels', key)) as Doc;
  const rooms = async (key: string) =>
    (await db
      .collection('rooms')
      .find({ hotelId: oid(key) })
      .toArray()) as Doc[];
  const overlaps = (roomKey: string, from: string, until: string) =>
    db.collection('hotelbookings').countDocuments({
      'rooms.roomId': oid(roomKey),
      status: { $in: ['confirmed', 'pending_payment'] },
      checkInDate: { $lt: until },
      checkOutDate: { $gt: from },
    });
  await check('H1', async () => {
    const h = await hotel('H1');
    const t = h.policy?.cancellationTiers
      ?.map((x: Doc) => `${x.daysBeforeCheckIn}:${x.refundPercentage}`)
      .sort()
      .join(',');
    return (
      (h.cityId === 'cairo' &&
        h.photos.length === 3 &&
        h.amenities.length > 0 &&
        h.starClass > 0 &&
        h.policy?.checkInTime === '14:00' &&
        h.policy?.checkOutTime === '12:00' &&
        t === '1:20,3:50,7:100' &&
        (await rooms('H1')).length === 8) ||
      'hotel details differ'
    );
  });
  await check('H2', async () => {
    const r = await rooms('H2');
    const reviews = await db
      .collection('reviews')
      .countDocuments({ hotelId: oid('H2') });
    const busy =
      (await overlaps('H2R1', day(D, 5), day(D, 8))) +
      (await overlaps('H2R2', day(D, 5), day(D, 8)));
    return (
      (reviews === 0 &&
        r.length === 2 &&
        r.every(
          (x) => x.maxOccupancy === 2 && x.nightlyPriceMinorUnits === EGP(800),
        ) &&
        busy === 0) ||
      'H2 differs'
    );
  });
  await check(
    'H4',
    async () =>
      (await hotel('H4')).cityId === manifest.secondCity.cityId &&
      (await overlaps('H4R1', day(D, 7), day(D, 9))) === 0,
  );
  const room = async (key: string) => (await one('rooms', key)) as Doc;
  for (const [key, price] of [
    ['R1', 1000],
    ['R2', 1500],
    ['R3', 1200],
  ] as const)
    await check(key, async () => {
      const r = await room(key);
      return (
        (r.maxOccupancy === 2 &&
          r.nightlyPriceMinorUnits === EGP(price) &&
          (await overlaps(key, day(D, 5), day(D, 8))) === 0) ||
        'busy or priced differently'
      );
    });
  await check(
    'R4',
    async () => (await overlaps('R4', day(D, 6), day(D, 7))) === 1,
  );
  await check('R5', async () => {
    const a = (await db
      .collection('roomavailabilities')
      .findOne({ roomId: oid('R5') })) as Doc;
    return a.blockedRanges.some(
      (r: Doc) => r.fromDate <= day(D, 5) && r.untilDate >= day(D, 8),
    );
  });
  await check(
    'R6',
    async () =>
      (await room('R6')).nightlyPriceMinorUnits === EGP(2000) &&
      (await db
        .collection('hotelbookings')
        .countDocuments({ 'rooms.roomId': oid('R6') })) === 0,
  );
  await check(
    'R7',
    async () =>
      (await room('R7')).nightlyPriceMinorUnits === EGP(2000) &&
      String((await booking('HB1')).rooms[0].roomId) === ids.R7,
  );
  await check(
    'R8',
    async () =>
      (await room('R8')).nightlyPriceMinorUnits === EGP(900) &&
      (await overlaps('R8', day(D, 5), day(D, 6))) === 1,
  );
  await check('HB1', async () => {
    const b = await booking('HB1');
    const reviewed = await db
      .collection('reviews')
      .countDocuments({ bookingId: oid('HB1') });
    return (
      (String(b.userId) === ids.U1 &&
        b.status === 'completed' &&
        b.checkOutDate < D &&
        reviewed === 0) ||
      b.status
    );
  });
  const hb = async (
    key: string,
    owner: string,
    status: string,
    roomKey?: string,
    from?: string,
    until?: string,
  ) => {
    const b = await booking(key);
    return (
      (String(b.userId) === ids[owner] &&
        b.status === status &&
        (!roomKey || String(b.rooms[0].roomId) === ids[roomKey]) &&
        (!from || (b.checkInDate === from && b.checkOutDate === until))) ||
      b.status
    );
  };
  await check(
    'HB2',
    async () =>
      (await hb('HB2', 'U1', 'confirmed', 'R1', day(D, 20), day(D, 22))) ===
        true && (await paid('HB2')),
  );
  await check('HB3', async () => {
    const pay = await db
      .collection('payments')
      .findOne({ bookingId: oid('HB3') });
    return (
      ((await booking('HB3')).status === 'expired' &&
        pay?.status === 'cancelled') ||
      `payment ${pay?.status}`
    );
  });
  await check(
    'HB4',
    async () =>
      (await hb('HB4', 'U2', 'confirmed', 'R8', day(D, 5), day(D, 6))) ===
        true &&
      (await booking('HB4')).totalMinorUnits === EGP(900) &&
      (await paid('HB4')),
  );
  await check(
    'HB5',
    async () =>
      (await hb('HB5', 'U2', 'confirmed', 'R4', day(D, 6), day(D, 7))) ===
        true && (await paid('HB5')),
  );
  await check('HB6', () => hb('HB6', 'U1', 'cancelled'));
  await check('RV1', async () => {
    const reviews = (await db
      .collection('reviews')
      .find({ hotelId: oid('H1') })
      .toArray()) as Doc[];
    const authors = new Set(reviews.map((r) => String(r.authorId)));
    return (
      (reviews.length >= 11 && authors.size >= 11 && authors.has(ids.U5)) ||
      `${reviews.length} reviews`
    );
  });
  await check('STR', async () => {
    const refunded = await db
      .collection('refunds')
      .countDocuments({
        status: 'refunded',
        stripeRefundId: { $exists: true },
      });
    const keys = Object.keys(ids).filter((k) =>
      /^(FB[1-6]|HB[124-6]|RVSTAY)/.test(k),
    );
    const unpaid = [];
    for (const k of keys) if (!(await paid(k))) unpaid.push(k);
    return (
      (refunded > 0 && unpaid.length === 0) ||
      `refunds ${refunded}, unpaid ${unpaid.join(',')}`
    );
  });

  const itin = async (key: string) => (await one('itineraries', key)) as Doc;
  await check('I1', async () => {
    const i = await itin('I1');
    const cities = i.days.map((d: Doc) => d.cityId).join(',');
    const want = [
      'cairo',
      'cairo',
      manifest.secondCity.cityId,
      manifest.secondCity.cityId,
    ].join(',');
    return (
      (i.visibility === 'private' &&
        i.startDate === day(D, 5) &&
        cities === want &&
        i.days.every((d: Doc) => d.notes && d.activities?.length > 0)) ||
      cities
    );
  });
  await check('I2', async () => {
    const i = await itin('I2');
    return (
      (i.visibility === 'public' &&
        /Nile/.test(i.title) &&
        i.days.length === 5 &&
        i.days.some((d: Doc) =>
          d.activities?.some((a: Doc) => a.images?.length > 0),
        ) &&
        i.days.some((d: Doc) => d.budgetEntries?.length > 0) &&
        i.days.some((d: Doc) => d.transportCosts?.length > 0)) ||
      'I2 differs'
    );
  });
  await check('I3 / I3c', async () => {
    const i = await itin('I3');
    const c = await itin('I3c');
    return (
      (i.visibility === 'public' &&
        i.days.length === 60 &&
        String(c.ownerId) === ids.U2 &&
        String(c.clonedFrom?.sourceItineraryId) === ids.I3) ||
      `${i.days.length} days`
    );
  });
  await check('I4', async () => {
    const i = await itin('I4');
    const budgets = i.days
      .flatMap((d: Doc) => d.budgetEntries ?? [])
      .reduce((s: number, b: Doc) => s + b.amountMinorUnits, 0);
    const activities = i.days
      .flatMap((d: Doc) => d.activities ?? [])
      .reduce((s: number, a: Doc) => s + (a.cost?.amountMinorUnits ?? 0), 0);
    const transport = i.days
      .flatMap((d: Doc) => d.transportCosts ?? [])
      .reduce((s: number, t: Doc) => s + t.amountMinorUnits, 0);
    return (
      (i.visibility === 'private' &&
        budgets + activities + transport === EGP(4500)) ||
      `total ${(budgets + activities + transport) / 100}`
    );
  });
  await check('I5', async () => {
    const i = await itin('I5');
    const costs = i.days.flatMap((d: Doc) =>
      (d.activities ?? []).map((a: Doc) => a.cost?.currency),
    );
    return (
      (i.visibility === 'private' && costs.includes('USD')) || 'no USD activity'
    );
  });
  await check(
    'I6 / I7',
    async () =>
      (await itin('I6')).visibility === 'public' &&
      (await itin('I7')).visibility === 'public' &&
      String((await itin('I7')).ownerId) === ids.U2,
  );
  await check('FX1', async () => {
    const rate = (await db
      .collection('exchangerates')
      .findOne({}, { sort: { fetchedAt: -1 } })) as Doc | null;
    return (
      (!!rate &&
        rate.rates.some((r: Doc) => r.currencyCode === 'USD') &&
        now.getTime() - new Date(rate.fetchedAt).getTime() < 24 * 3_600_000) ||
      'no rates cached today'
    );
  });
  await check('FXF', async () => true);

  const post = async (key: string) => (await one('blogposts', key)) as Doc;
  await check('P1', async () => {
    const p = await post('P1');
    return (
      (p.status === 'draft' &&
        p.tags.length === 2 &&
        p.images.length === 1 &&
        String(p.authorId) === ids.U1) ||
      p.status
    );
  });
  await check('P2', async () => {
    const p = await post('P2');
    return (
      (p.status === 'published' &&
        ['egypt', 'nile'].every((t) => p.tags.includes(t)) &&
        p.images.length === 2) ||
      'P2 differs'
    );
  });
  await check(
    'P3',
    async () =>
      (await post('P3')).status === 'published' &&
      String((await post('P3')).authorId) === ids.U2,
  );
  await check('P4-P14', async () => {
    const scores: number[] = [];
    const authors = new Set<string>();
    const dates: number[] = [];
    for (let i = 4; i <= 14; i++) {
      const p = await post(`P${i}`);
      authors.add(String(p.authorId));
      dates.push(new Date(p.publishedAt).getTime());
      const likes = await db
        .collection('likes')
        .countDocuments({ postId: oid(`P${i}`) });
      const comments = await db
        .collection('comments')
        .countDocuments({ postId: oid(`P${i}`), hiddenAt: { $exists: false } });
      if (
        !/Luxor/.test(p.title + p.body) ||
        !p.tags.includes('luxor') ||
        p.status !== 'published'
      )
        return `P${i} differs`;
      scores.push(likes + comments);
    }
    const distinct = new Set(scores.slice(0, 10)).size === 10;
    return (
      (authors.size === 11 &&
        distinct &&
        scores[9] === scores[10] &&
        dates[9] !== dates[10]) ||
      `scores ${scores.join(',')}`
    );
  });
  await check('C1 / L1', async () => {
    const c = await one('comments', 'C1');
    const like = await db
      .collection('likes')
      .findOne({ postId: oid('P2'), userId: oid('U2') });
    return (
      String(c?.authorId) === ids.U2 && String(c?.postId) === ids.P2 && !!like
    );
  });
  await check('REP1-REP4', async () => {
    const reports = await db
      .collection('reports')
      .find({ _id: { $in: ['REP1', 'REP2', 'REP3', 'REP4'].map(oid) } })
      .toArray();
    const reporters = new Set(reports.map((r) => String(r.reporterId)));
    return (
      (reports.length === 4 &&
        reports.every((r) => r.status === 'open') &&
        reporters.size === 4) ||
      reports.map((r) => r.status).join(',')
    );
  });
  await check(
    'MOD1',
    async () =>
      (await db
        .collection('reports')
        .countDocuments({ targetId: { $in: [oid('P6'), oid('C3')] } })) === 0,
  );
  await check('LOG1', async () => {
    const n = await db
      .collection('auditlogs')
      .countDocuments({ actorId: oid('A1') });
    return n >= 3 || `${n} actions`;
  });
  await check('NOT1', async () => {
    const types = await db
      .collection('notifications')
      .distinct('type', { recipientId: oid('U1'), readAt: null });
    const need = [
      'booking_confirmed',
      'booking_cancelled',
      'flight_schedule_changed',
    ];
    return (
      need.every((t) => types.includes(t)) || `unread types: ${types.join(',')}`
    );
  });
  await check('IMG', async () => {
    const files = [
      'valid.jpg',
      'valid.png',
      'doc.pdf',
      'big.jpg',
      'logo.png',
      ...[1, 2, 3, 4, 5, 6].map((n) => `photo-${n}.jpg`),
    ];
    const missing = files.filter(
      (f) => !existsSync(join(EVALUATION_DIR, 'files', f)),
    );
    const big =
      existsSync(join(EVALUATION_DIR, 'files', 'big.jpg')) &&
      statSync(join(EVALUATION_DIR, 'files', 'big.jpg')).size > 5 * 1024 * 1024;
    return (missing.length === 0 && big) || `missing ${missing.join(',')}`;
  });

  return { D, results, manifest };
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Set MONGODB_URI in backend/.env first.');
  const connection = createConnection();
  try {
    await connection.openUri(uri, {
      autoIndex: false,
      autoCreate: false,
      serverSelectionTimeoutMS: 8000,
    });
    const { D, results, manifest } = await checkEvaluation(connection);
    console.log(
      `Seed List readiness for D = ${D} (${manifest.secondCity.name} as the second city)\n`,
    );
    for (const [id, ok, note] of results)
      console.log(`${ok ? '✓' : '✗'} ${id.padEnd(10)} ${note}`);
    const failed = results.filter(([, ok]) => !ok).length;
    console.log(`\n${results.length - failed}/${results.length} rows ready.`);
    if (failed) process.exitCode = 1;
  } finally {
    await connection.close();
  }
}

if (require.main === module) runScript('Evaluation check', main);
