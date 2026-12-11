import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Types } from 'mongoose';
import { seedAdmin } from '../auth/seed-admin';
import { airportLocalToUtc } from '../flights/local-date-time';
import { FlightBookingLifecycleService } from '../flight-bookings/flight-booking-lifecycle.service';
import { HotelBookingLifecycleService } from '../hotel-bookings/hotel-booking-lifecycle.service';
import { PaymentsService } from '../payments/payments.service';
import { RefundsService } from '../payments/refunds.service';
import { ApiClient, idOf } from './api-client';
import { cleanEvaluationData } from './evaluation-cleanup';
import {
  ACCOUNTS,
  AIRLINE_TIERS,
  AIRLINES,
  EGP,
  H1_ROOMS,
  HOTEL_TIERS,
  HOTELS,
  LIVE_PROVIDERS,
  LUXOR,
  TEMPORARY_PASSWORD,
  UNUSED_EMAILS,
  type AccountKey,
  type AccountSpec,
} from './evaluation-data';
import {
  day,
  log,
  password,
  readEvaluationDate,
  readManifest,
  runScript,
  startEvaluationApp,
  todayInCairo,
  writeManifest,
  type EvaluationApp,
  type EvaluationManifest,
} from './evaluation-runtime';

/** backend/evaluation: test files and the private account sheet. */
export const EVALUATION_DIR = resolve(process.cwd(), 'evaluation');
const FILES = join(EVALUATION_DIR, 'files');
const file = (name: string) => join(FILES, name);

type Cabin = 'economy' | 'business';
interface FlightSpec {
  key: string;
  moderator: AccountKey;
  number: string;
  from: string;
  to: string;
  date: string;
  time: string;
  minutes: number;
  cabins: [Cabin, number, number, number, number][];
}

/**
 * Seeds every row of the final-evaluation Seed List through the real API,
 * with dates relative to the evaluation date D. Confirmed bookings are
 * paid with real Stripe test PaymentIntents (card pm_card_visa). Running it
 * again first removes the previous evaluation data, so it doubles as the
 * reset script.
 *
 *   npm run seed:evaluation -- --date 2026-12-20
 */
export async function seedEvaluation(
  env: EvaluationApp,
  D: string,
  options: { luxor: boolean; luxorAddedBefore?: boolean },
): Promise<EvaluationManifest> {
  const { connection, baseUrl } = env;
  const db = connection.db!;
  const pw = password();
  const today = todayInCairo();
  const past = (days: number) => day(D < today ? D : today, -days);
  const ids: Record<string, string> = {};
  const clients = new Map<AccountKey, ApiClient>();
  const as = (key: AccountKey) => {
    const client = clients.get(key);
    if (!client) throw new Error(`${key} is not signed in.`);
    return client;
  };
  const account = (key: AccountKey) =>
    ACCOUNTS.find((a) => a.key === key) as AccountSpec;
  const step = (message: string) => log(message);

  const manifest: EvaluationManifest = {
    _id: 'current',
    evaluationDate: D,
    startedAt: new Date(),
    addedLuxor: false,
    secondCity: { cityId: 'dubai', iataCode: 'DXB', name: 'Dubai' },
    emails: ACCOUNTS.map((a) => a.email),
    ids,
  };
  await writeManifest(connection, manifest);

  // REF / CFG: official reference data must already be imported.
  step('Checking reference data (REF, CFG)');
  const airports = new Map<string, { _id: Types.ObjectId; timeZone: string }>(
    (await db.collection('airports').find().toArray()).map((a) => [
      a.iataCode as string,
      a as unknown as { _id: Types.ObjectId; timeZone: string },
    ]),
  );
  for (const code of ['CAI', 'DXB', 'LHR', 'CDG', 'FRA', 'JFK', 'RUH', 'HND'])
    if (!airports.has(code))
      throw new Error(
        `Airport ${code} is missing. Run npm run seed:reference first.`,
      );
  if ((await db.collection('currencies').countDocuments()) === 0)
    throw new Error(
      'Currencies are missing. Run npm run seed:reference first.',
    );

  // The Seed List uses Luxor (LXR), which the official sheet does not have.
  if (options.luxor) {
    const hadCity = await db
      .collection('cities')
      .findOne({ _id: LUXOR.city._id } as object);
    const hadAirport = airports.get(LUXOR.airport.iataCode);
    if (!hadCity)
      await db.collection('cities').insertOne({ ...LUXOR.city } as object);
    if (!hadAirport) {
      const inserted = await db
        .collection('airports')
        .insertOne({ ...LUXOR.airport });
      airports.set(LUXOR.airport.iataCode, {
        _id: inserted.insertedId,
        timeZone: LUXOR.airport.timeZone,
      });
    }
    manifest.addedLuxor =
      !hadCity || !hadAirport || options.luxorAddedBefore === true;
    manifest.secondCity = { cityId: 'luxor', iataCode: 'LXR', name: 'Luxor' };
  }
  const second = manifest.secondCity;
  const itineraryCountries = options.luxor ? ['EG'] : ['EG', 'AE'];

  // ---------------------------------------------------------------- accounts
  step('Creating accounts (A1, U1-U7, community travelers)');
  await seedAdmin(connection, {
    name: account('A1').name,
    email: account('A1').email,
    password: pw,
  });
  const signIn = async (key: AccountKey, secret = pw) => {
    const client = new ApiClient(baseUrl, key);
    const user = await client.login(account(key).email, secret);
    clients.set(key, client);
    ids[key] = idOf(user.user ?? user);
    return client;
  };
  await signIn('A1');
  const guest = new ApiClient(baseUrl);
  for (const spec of ACCOUNTS.filter((a) => a.role === 'traveler')) {
    await guest.post('/auth/register', {
      name: spec.name,
      email: spec.email,
      password: pw,
      acceptTermsAndPrivacy: true,
    });
    await signIn(spec.key);
  }
  for (const key of ['U1', 'U2', 'U5', 'U6', 'U7'] as AccountKey[])
    await as(key).patch('/users/me', { preferredCurrency: 'EGP' });

  // ------------------------------------------------------------- providers
  step(
    'Creating airlines, hotels and moderators (AL1, AL2, AL4, H1, H2, H4, M1-M6)',
  );
  const admin = as('A1');
  for (const [key, airline] of Object.entries(AIRLINES))
    ids[key] = idOf(await admin.post('/airlines', airline));
  const h4City = options.luxor
    ? { cityId: 'luxor', countryCode: 'EG', timeZone: 'Africa/Cairo' }
    : { cityId: 'dubai', countryCode: 'AE', timeZone: 'Asia/Dubai' };
  ids.H1 = idOf(await admin.post('/hotels', HOTELS.H1));
  ids.H2 = idOf(await admin.post('/hotels', HOTELS.H2));
  ids.H4 = idOf(await admin.post('/hotels', { ...HOTELS.H4, ...h4City }));

  const moderators: [AccountKey, string][] = [
    ['M1', 'AL1'],
    ['M2', 'AL2'],
    ['M3', 'H1'],
    ['M4', 'H2'],
    ['M5', 'AL4'],
    ['M6', 'H4'],
  ];
  for (const [key, provider] of moderators) {
    const spec = account(key);
    await admin.post('/admin/moderators', {
      name: spec.name,
      email: spec.email,
      role: spec.role,
      providerId: ids[provider],
      temporaryPassword: TEMPORARY_PASSWORD,
    });
    const client = await signIn(key, TEMPORARY_PASSWORD);
    await client.patch('/auth/change-password', {
      currentPassword: TEMPORARY_PASSWORD,
      newPassword: pw,
    });
    await signIn(key);
  }

  // AL1: logo, baggage 200 EGP (max 2 extra bags), tiers 7/3/1 days.
  const m1 = as('M1');
  await m1.upload('PUT', `/airlines/${ids.AL1}/logo`, file('logo.png'));
  await m1.put(`/airlines/${ids.AL1}/baggage-policy`, {
    pricePerBagMinorUnits: EGP(200),
    maxExtraBagsPerPassenger: 2,
  });
  for (const [key, airline] of [
    ['M1', 'AL1'],
    ['M2', 'AL2'],
    ['M5', 'AL4'],
  ] as const)
    await as(key).put(`/airlines/${ids[airline]}/cancellation-policy`, {
      cancellationTiers: AIRLINE_TIERS,
    });
  for (const [key, airline] of [
    ['M2', 'AL2'],
    ['M5', 'AL4'],
  ] as const)
    await as(key).put(`/airlines/${ids[airline]}/baggage-policy`, {
      pricePerBagMinorUnits: EGP(300),
      maxExtraBagsPerPassenger: 1,
    });

  // ---------------------------------------------------------------- flights
  step('Creating flights F1-F11');
  const std = (
    economy: number,
    seats = 60,
  ): [Cabin, number, number, number, number][] => [
    ['economy', seats, EGP(economy), 1, 23],
    ['business', 12, EGP(economy * 2), 2, 32],
  ];
  const flightSpecs: FlightSpec[] = [
    {
      key: 'F1',
      moderator: 'M1',
      number: 'SB101',
      from: 'CAI',
      to: second.iataCode,
      date: day(D, 5),
      time: '10:00',
      minutes: 65,
      cabins: std(1000),
    },
    {
      key: 'F2',
      moderator: 'M1',
      number: 'SB102',
      from: second.iataCode,
      to: 'CAI',
      date: day(D, 9),
      time: '18:00',
      minutes: 65,
      cabins: std(1000),
    },
    {
      key: 'F3',
      moderator: 'M1',
      number: 'SB301',
      from: 'CAI',
      to: 'RUH',
      date: day(D, 12),
      time: '13:15',
      minutes: 150,
      cabins: [['economy', 1, EGP(1800), 1, 23]],
    },
    {
      key: 'F4',
      moderator: 'M1',
      number: 'SB401',
      from: 'CAI',
      to: 'LHR',
      date: day(D, 5),
      time: '09:00',
      minutes: 330,
      cabins: std(1000),
    },
    {
      key: 'F4ALT',
      moderator: 'M1',
      number: 'SB403',
      from: 'CAI',
      to: 'LHR',
      date: day(D, 6),
      time: '09:00',
      minutes: 330,
      cabins: std(1000),
    },
    {
      key: 'F5',
      moderator: 'M1',
      number: 'SB501',
      from: 'CAI',
      to: 'CDG',
      date: day(D, 14),
      time: '11:30',
      minutes: 285,
      cabins: std(2500),
    },
    {
      key: 'F6',
      moderator: 'M1',
      number: 'SB601',
      from: 'CAI',
      to: 'FRA',
      date: day(D, 20),
      time: '07:00',
      minutes: 270,
      cabins: std(1200),
    },
    {
      key: 'F7',
      moderator: 'M1',
      number: 'SB701',
      from: 'CAI',
      to: 'JFK',
      date: day(D, 10),
      time: '23:30',
      minutes: 705,
      cabins: std(12000, 80),
    },
    {
      key: 'F8',
      moderator: 'M2',
      number: 'PH201',
      from: 'CAI',
      to: 'CDG',
      date: day(D, 6),
      time: '08:45',
      minutes: 285,
      cabins: std(3000),
    },
    {
      key: 'F10',
      moderator: 'M2',
      number: 'PH210',
      from: 'RUH',
      to: 'CAI',
      date: day(D, 5),
      time: '07:30',
      minutes: 150,
      cabins: std(2200),
    },
    {
      key: 'F11',
      moderator: 'M2',
      number: 'PH211',
      from: 'CAI',
      to: 'RUH',
      date: day(D, 8),
      time: '19:00',
      minutes: 150,
      cabins: std(2200),
    },
    {
      key: 'F9',
      moderator: 'M5',
      number: 'DN401',
      from: 'CAI',
      to: 'FRA',
      date: day(D, 7),
      time: '06:30',
      minutes: 270,
      cabins: std(1500),
    },
  ];
  const flightInfo: Record<string, Record<string, unknown>> = {};
  for (const spec of flightSpecs) {
    const from = airports.get(spec.from)!;
    const to = airports.get(spec.to)!;
    const departure = airportLocalToUtc(
      `${spec.date}T${spec.time}`,
      from.timeZone,
    );
    const arrival = new Date(departure.getTime() + spec.minutes * 60_000);
    const flight = await as(spec.moderator).post('/flights', {
      flightNumber: spec.number,
      departureAirportId: from._id.toString(),
      arrivalAirportId: to._id.toString(),
      departureLocalDateTime: `${spec.date}T${spec.time}`,
      arrivalLocalDateTime: localDateTime(arrival, to.timeZone),
    });
    ids[spec.key] = idOf(flight);
    flightInfo[spec.key] = flight;
    for (const [cabinClass, totalSeats, price, bags, kg] of spec.cabins)
      await as(spec.moderator).post(`/flights/${ids[spec.key]}/cabins`, {
        cabinClass,
        totalSeats,
        priceMinorUnits: price,
        freeBagCount: bags,
        maxBagWeightKg: kg,
      });
  }

  // ----------------------------------------------------------------- hotels
  step('Creating hotel policies, photos and rooms (H1 R1-R8, H2, H4)');
  const bookable = [{ fromDate: day(D, 1), untilDate: day(D, 30) }];
  const policies = {
    checkInTime: '14:00',
    checkOutTime: '12:00',
    cancellationTiers: HOTEL_TIERS,
  };
  const addRoom = async (
    moderator: AccountKey,
    hotel: string,
    key: string,
    label: string,
    price: number,
  ) => {
    const room = await as(moderator).post(`/hotels/${ids[hotel]}/rooms`, {
      label,
      roomType: 'Double',
      bedCount: 1,
      maxOccupancy: 2,
      nightlyPriceMinorUnits: price,
    });
    ids[key] = idOf(room);
    await as(moderator).post(
      `/hotels/${ids[hotel]}/rooms/${ids[key]}/availability`,
      bookable[0],
    );
  };
  for (const [moderator, hotel] of [
    ['M3', 'H1'],
    ['M4', 'H2'],
    ['M6', 'H4'],
  ] as const)
    await as(moderator).put(`/hotels/${ids[hotel]}/policies`, policies);
  for (const photo of ['photo-1.jpg', 'photo-2.jpg', 'photo-3.jpg'])
    await as('M3').upload('POST', `/hotels/${ids.H1}/photos`, file(photo));
  await as('M4').upload(
    'POST',
    `/hotels/${ids.H2}/photos`,
    file('photo-4.jpg'),
  );
  await as('M6').upload(
    'POST',
    `/hotels/${ids.H4}/photos`,
    file('photo-5.jpg'),
  );
  for (const room of H1_ROOMS)
    await addRoom('M3', 'H1', room.key, room.label, room.price);
  await as('M3').patch(`/hotels/${ids.H1}/rooms/${ids.R5}/availability`, {
    bookableRanges: bookable,
    blockedRanges: [{ fromDate: day(D, 5), untilDate: day(D, 8) }],
  });
  await addRoom('M4', 'H2', 'H2R1', '201', EGP(800));
  await addRoom('M4', 'H2', 'H2R2', '202', EGP(800));
  await addRoom('M6', 'H4', 'H4R1', 'L1', EGP(1300));
  await addRoom('M6', 'H4', 'H4R2', 'L2', EGP(1600));

  // --------------------------------------------------------------- bookings
  const passenger = (key: AccountKey) => ({
    type: 'adult',
    fullName: account(key).name,
    dateOfBirth: '1992-03-14',
    passportOrIdNumber: `A${(10_000_000 + Math.floor(Math.random() * 89_999_999)).toString()}`,
  });
  const pay = async (
    user: AccountKey,
    type: 'flight' | 'hotel',
    id: string,
  ) => {
    await as(user).post(`/bookings/${type}/${id}/accept-policies`, {
      accept: true,
    });
    const payment = await as(user).post('/payments', {
      bookingType: type,
      bookingId: id,
      testPaymentMethod: 'pm_card_visa',
    });
    if (payment.status !== 'succeeded')
      throw new Error(
        `Stripe payment for ${type} ${id} is ${String(payment.status)}.`,
      );
  };
  const holdFlight = async (
    user: AccountKey,
    flight: string,
    cabin: Cabin = 'economy',
  ) =>
    idOf(
      await as(user).post('/flight-bookings/hold', {
        outboundFlightId: ids[flight],
        outboundCabinClass: cabin,
        passengers: [passenger(user)],
      }),
    );
  const bookFlight = async (user: AccountKey, flight: string) => {
    const id = await holdFlight(user, flight);
    await pay(user, 'flight', id);
    return id;
  };
  const holdHotel = async (
    user: AccountKey,
    hotel: string,
    room: string,
    from: string,
    until: string,
  ) =>
    idOf(
      await as(user).post('/hotel-bookings', {
        hotelId: ids[hotel],
        checkInDate: from,
        checkOutDate: until,
        rooms: [{ roomId: ids[room], adults: 1 }],
      }),
    );
  const bookHotel = async (
    user: AccountKey,
    hotel: string,
    room: string,
    from: string,
    until: string,
  ) => {
    const id = await holdHotel(user, hotel, room, from, until);
    await pay(user, 'hotel', id);
    return id;
  };

  step('Booking and paying flights with Stripe test payments (FB1-FB6)');
  ids.FB1 = await bookFlight('U1', 'F4');
  ids.FB3 = await bookFlight('U2', 'F4');
  ids.FB5 = await bookFlight('U2', 'F5');
  ids.FB4 = await bookFlight('U6', 'F9');
  ids.FB2 = await bookFlight('U1', 'F7');
  await as('U1').post(`/flight-bookings/${ids.FB2}/cancel`, { confirm: true });
  ids.FB6 = await bookFlight('U1', 'F6');

  // F4 schedule change by M1 after FB1/FB3: U1 and U2 are notified (NOT1).
  const f4 = flightSpecs.find((f) => f.key === 'F4')!;
  const lhr = airports.get('LHR')!;
  const newDeparture = airportLocalToUtc(`${f4.date}T09:30`, 'Africa/Cairo');
  await as('M1').patch(`/flights/${ids.F4}`, {
    departureLocalDateTime: `${f4.date}T09:30`,
    arrivalLocalDateTime: localDateTime(
      new Date(newDeparture.getTime() + f4.minutes * 60_000),
      lhr.timeZone,
    ),
  });

  step('Booking and paying hotel stays (HB2, HB4, HB5, HB6)');
  ids.HB2 = await bookHotel('U1', 'H1', 'R1', day(D, 20), day(D, 22));
  ids.HB4 = await bookHotel('U2', 'H1', 'R8', day(D, 5), day(D, 6));
  ids.HB5 = await bookHotel('U2', 'H1', 'R4', day(D, 6), day(D, 7));
  ids.HB6 = await bookHotel('U1', 'H1', 'R3', day(D, 25), day(D, 26));
  await as('U1').post(`/hotel-bookings/${ids.HB6}/cancel`, { confirm: true });

  // Completed stays on R7: HB1 (U1, no review) and 11 reviewed stays (RV1).
  step('Creating completed stays and reviews (HB1, RV1)');
  const reviewers: AccountKey[] = [
    'U5',
    'C1',
    'C2',
    'C3',
    'C4',
    'C5',
    'C6',
    'C7',
    'C8',
    'C9',
    'C10',
  ];
  const stays: [string, AccountKey][] = [
    ['HB1', 'U1'],
    ...reviewers.map((key, i): [string, AccountKey] => [`RVSTAY${i + 1}`, key]),
  ];
  for (const [i, [key, user]] of stays.entries())
    ids[key] = await bookHotel(user, 'H1', 'R7', day(D, 1 + i), day(D, 2 + i));
  for (const [i, [key]] of stays.entries()) {
    const checkIn = past(4 + i * 6);
    await db.collection('hotelbookings').updateOne(
      { _id: new Types.ObjectId(ids[key]) },
      {
        $set: {
          checkInDate: checkIn,
          checkOutDate: day(checkIn, 1),
          status: 'completed',
          createdAt: new Date(`${day(checkIn, -14)}T10:00:00Z`),
        },
      },
    );
  }
  const ratings = [5, 4, 5, 3, 4, 5, 2, 4, 5, 3, 4];
  const reviewTexts = [
    'Lovely courtyard and very helpful staff.',
    'Great breakfast; the room was quiet.',
    'Perfect location for the pyramids.',
    'Good value, but the Wi-Fi was slow.',
    'Clean rooms and a friendly front desk.',
    'The rooftop terrace at sunset is wonderful.',
    'Room was smaller than the photos suggested.',
    'Easy airport shuttle, would stay again.',
    'Excellent service from check-in to check-out.',
    'Fine for a night, a little noisy.',
    'Comfortable beds and good coffee.',
  ];
  for (const [i, user] of reviewers.entries()) {
    const review = await as(user).post(
      `/hotel-bookings/${ids[`RVSTAY${i + 1}`]}/review`,
      { rating: ratings[i], body: reviewTexts[i] },
    );
    ids[`RV1-${user}`] = idOf(review);
    await db
      .collection('reviews')
      .updateOne(
        { _id: new Types.ObjectId(ids[`RV1-${user}`]) },
        { $set: { createdAt: new Date(`${past(3 + i * 6)}T12:00:00Z`) } },
      );
  }

  // F6 departed with U1's past booking FB6.
  const f6Date = past(7);
  const fra = airports.get('FRA')!;
  const f6Departure = airportLocalToUtc(`${f6Date}T07:00`, 'Africa/Cairo');
  await db.collection('flights').updateOne(
    { _id: new Types.ObjectId(ids.F6) },
    {
      $set: {
        departureAt: f6Departure,
        arrivalAt: new Date(f6Departure.getTime() + 270 * 60_000),
        departureLocalDate: f6Date,
        status: 'departed',
      },
    },
  );
  await db.collection('flightbookings').updateOne(
    { _id: new Types.ObjectId(ids.FB6) },
    {
      $set: {
        status: 'completed',
        createdAt: new Date(`${day(f6Date, -20)}T10:00:00Z`),
      },
    },
  );
  void fra;

  // Expired holds whose PaymentIntents are cancelled (FB7, HB3).
  step('Creating expired holds with cancelled PaymentIntents (FB7, HB3)');
  ids.FB7 = await holdFlight('U2', 'F1');
  ids.HB3 = await holdHotel('U2', 'H1', 'R2', day(D, 27), day(D, 28));
  for (const [type, key] of [
    ['flight', 'FB7'],
    ['hotel', 'HB3'],
  ] as const) {
    await as('U2').post(`/bookings/${type}/${ids[key]}/accept-policies`, {
      accept: true,
    });
    await as('U2').post('/payments', {
      bookingType: type,
      bookingId: ids[key],
    });
  }
  const expiredAt = new Date(Date.now() - 15 * 60_000);
  for (const [collection, key] of [
    ['flightbookings', 'FB7'],
    ['hotelbookings', 'HB3'],
  ])
    await db.collection(collection).updateOne(
      { _id: new Types.ObjectId(ids[key]) },
      {
        $set: {
          holdExpiresAt: expiredAt,
          createdAt: new Date(expiredAt.getTime() - 10 * 60_000),
        },
      },
    );
  await env.app.get(FlightBookingLifecycleService).expireDueHolds();
  await env.app.get(HotelBookingLifecycleService).expireDueHolds();
  await env.app.get(PaymentsService).sweep();
  await env.app.get(RefundsService).dispatchPending();

  // ------------------------------------------------------------ itineraries
  step('Creating itineraries I1-I7');
  type Day = { id: string; activities?: { id: string }[] };
  const days = async (user: AccountKey, itinerary: string) =>
    ((await as(user).get(`/itineraries/${itinerary}`)).days as Day[]) ?? [];
  const addDay = async (
    user: AccountKey,
    itinerary: string,
    cityId: string,
    notes?: string,
  ) => {
    await as(user).post(`/itineraries/${itinerary}/days`, { cityId, notes });
    const list = await days(user, itinerary);
    return list[list.length - 1].id;
  };
  const activity = async (
    user: AccountKey,
    itinerary: string,
    dayId: string,
    body: Record<string, unknown>,
  ) => {
    await as(user).post(
      `/itineraries/${itinerary}/days/${dayId}/activities`,
      body,
    );
    const found = (await days(user, itinerary)).find((d) => d.id === dayId);
    return found!.activities![found!.activities!.length - 1].id;
  };
  const itinerary = async (
    user: AccountKey,
    title: string,
    startDate: string,
    countryCodes = itineraryCountries,
  ) =>
    idOf(
      await as(user).post('/itineraries', { title, countryCodes, startDate }),
    );
  const makePublic = (user: AccountKey, id: string) =>
    as(user).patch(`/itineraries/${id}`, { visibility: 'public' });

  // I1: private, start D+5, Cairo, Cairo, Luxor, Luxor.
  ids.I1 = await itinerary(
    'U1',
    `Cairo and ${second.name} in four days`,
    day(D, 5),
  );
  for (const [cityId, notes, name] of [
    [
      'cairo',
      'Arrive and settle in; evening on the Corniche.',
      'Egyptian Museum',
    ],
    [
      'cairo',
      'Old Cairo and the Khan el-Khalili bazaar.',
      'Giza Pyramids and Sphinx',
    ],
    [
      second.cityId,
      `Fly to ${second.name}; afternoon by the river.`,
      'Riverside walk',
    ],
    [second.cityId, 'Temple visits before the heat.', 'Temple tour'],
  ]) {
    const dayId = await addDay('U1', ids.I1, cityId, notes);
    await activity('U1', ids.I1, dayId, {
      name,
      description: `${name} with a local guide.`,
      localTime: '10:00',
    });
  }

  // I2: public, "Nile", 5 days, activity images, budgets and transport.
  ids.I2 = await itinerary('U1', 'Five days along the Nile', day(D, 15));
  const i2Cities = ['cairo', 'cairo', second.cityId, second.cityId, 'cairo'];
  const i2Days: string[] = [];
  for (const [i, cityId] of i2Cities.entries()) {
    const dayId = await addDay(
      'U1',
      ids.I2,
      cityId,
      `Day ${i + 1} on the Nile trip.`,
    );
    i2Days.push(dayId);
    const activityId = await activity('U1', ids.I2, dayId, {
      name: [
        'Felucca ride',
        'Citadel visit',
        'Temple at sunrise',
        'Valley walk',
        'Farewell dinner cruise',
      ][i],
      description: 'A highlight of the day.',
      localTime: '09:30',
      cost: { amountMinorUnits: EGP(250 + i * 50), currency: 'EGP' },
    });
    if (i < 2)
      await as('U1').upload(
        'POST',
        `/activities/${activityId}/images`,
        file(`photo-${i + 1}.jpg`),
      );
    await as('U1').post(`/itineraries/${ids.I2}/days/${dayId}/budgets`, {
      amountMinorUnits: EGP(400),
      currency: 'EGP',
      category: 'food',
      description: 'Meals',
    });
  }
  await as('U1').post(`/itineraries/${ids.I2}/transport-costs`, {
    amountMinorUnits: EGP(1200),
    currency: 'EGP',
    dayId: i2Days[2],
    mode: 'Train',
    fromCityId: 'cairo',
    toCityId: second.cityId,
  });
  await makePublic('U1', ids.I2);

  // I3: public, exactly 60 days; U2 has cloned it (I3c).
  ids.I3 = await itinerary('U1', 'Sixty days in Egypt', day(D, 40));
  for (let i = 0; i < 60; i++)
    await as('U1').post(`/itineraries/${ids.I3}/days`, {
      cityId: i % 10 < 6 ? 'cairo' : second.cityId,
    });
  await makePublic('U1', ids.I3);
  ids.I3c = idOf(await as('U2').post(`/itineraries/${ids.I3}/clone`));

  // I4: private budget, total exactly 4,500 EGP.
  ids.I4 = await itinerary('U1', 'Budget weekend', day(D, 10));
  const i4Day1 = await addDay('U1', ids.I4, 'cairo');
  const i4Day2 = await addDay('U1', ids.I4, second.cityId);
  for (const [category, amount] of [
    ['food', 500],
    ['accommodation', 2000],
    ['in_city_transport', 300],
  ] as const)
    await as('U1').post(`/itineraries/${ids.I4}/days/${i4Day1}/budgets`, {
      amountMinorUnits: EGP(amount),
      currency: 'EGP',
      category,
    });
  await activity('U1', ids.I4, i4Day1, {
    name: 'Pyramids entry',
    description: 'Tickets for the plateau.',
    cost: { amountMinorUnits: EGP(700), currency: 'EGP' },
  });
  await as('U1').post(`/itineraries/${ids.I4}/transport-costs`, {
    amountMinorUnits: EGP(1000),
    currency: 'EGP',
    dayId: i4Day2,
    mode: 'Train',
    fromCityId: 'cairo',
    toCityId: second.cityId,
  });

  // I5: private, 1,000 EGP food + an activity costing 50 USD.
  ids.I5 = await itinerary('U1', 'Mixed-currency day', day(D, 12));
  const i5Day = await addDay('U1', ids.I5, 'cairo');
  await as('U1').post(`/itineraries/${ids.I5}/days/${i5Day}/budgets`, {
    amountMinorUnits: EGP(1000),
    currency: 'EGP',
    category: 'food',
  });
  await activity('U1', ids.I5, i5Day, {
    name: 'Hot-air balloon',
    description: 'Paid in US dollars.',
    cost: { amountMinorUnits: 5000, currency: 'USD' },
  });

  // I6 (U5) and I7 (U2): other public itineraries.
  for (const [key, user, title] of [
    ['I6', 'U5', 'Cairo food walk'],
    ['I7', 'U2', 'A long weekend in Cairo'],
  ] as const) {
    ids[key] = await itinerary(user, title, day(D, 20), ['EG']);
    const dayId = await addDay(
      user,
      ids[key],
      'cairo',
      'Street food and coffee.',
    );
    await activity(user, ids[key], dayId, {
      name: 'Koshary tasting',
      description: 'Three famous spots.',
    });
    await makePublic(user, ids[key]);
  }

  // FX1: cache today's rates (EGP base, USD included).
  step('Caching exchange rates (FX1)');
  try {
    await as('U1').get(`/itineraries/${ids.I5}/budget-summary`);
  } catch (error) {
    log(`Warning: could not cache FX rates (${(error as Error).message}).`);
  }

  // ------------------------------------------------------------------- blog
  step('Creating blog posts, comments, likes (P1-P15, C1-C3, L1)');
  const post = async (user: AccountKey, body: Record<string, unknown>) =>
    idOf(await as(user).post('/posts', body));
  ids.P1 = await post('U1', {
    title: 'Draft: packing list for Upper Egypt',
    body: 'Notes I will finish before the trip.',
    status: 'draft',
    tags: ['egypt', 'packing'],
  });
  await as('U1').upload('POST', `/posts/${ids.P1}/images`, file('photo-3.jpg'));
  ids.P2 = await post('U1', {
    title: 'Sunset on the Nile',
    body: 'A felucca ride at sunset was the best part of our week on the Nile.',
    status: 'published',
    tags: ['egypt', 'nile'],
  });
  await as('U1').upload('POST', `/posts/${ids.P2}/images`, file('valid.jpg'));
  await as('U1').upload('POST', `/posts/${ids.P2}/images`, file('valid.png'));
  await as('U1').patch(`/posts/${ids.P2}/itinerary`, { itineraryId: ids.I2 });
  ids.C1 = idOf(
    await as('U2').post(`/posts/${ids.P2}/comments`, {
      body: 'Beautiful photos, thanks for sharing!',
    }),
  );
  await as('U2').post(`/posts/${ids.P2}/like`);
  ids['C-U5'] = idOf(
    await as('U5').post(`/posts/${ids.P2}/comments`, {
      body: 'Adding this to my list.',
    }),
  );
  ids.C2 = idOf(
    await as('C6').post(`/posts/${ids.P2}/comments`, {
      body: 'Spam spam spam, visit my page!',
    }),
  );
  ids.P3 = await post('U2', {
    title: 'First time in Cairo',
    body: 'Three days of museums, markets and great food.',
    status: 'published',
    tags: ['cairo'],
  });
  ids.C3 = idOf(
    await as('C1').post(`/posts/${ids.P3}/comments`, {
      body: 'This comment is rude and off-topic.',
    }),
  );
  ids.P15 = await post('U5', {
    title: 'Coffee spots in Downtown Cairo',
    body: 'My favourite cafes after a long day of walking.',
    status: 'published',
    tags: ['cairo', 'coffee'],
  });

  // P4-P14: "Luxor" posts with distinct scores; P13 and P14 tie on score.
  const authors: AccountKey[] = [
    'C1',
    'C2',
    'C3',
    'C4',
    'C5',
    'C6',
    'C7',
    'C8',
    'C9',
    'C10',
    'U6',
  ];
  const scores = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 3];
  const ages = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 26];
  const pool: AccountKey[] = [
    'U1',
    'U2',
    'U5',
    'U6',
    'U7',
    'C1',
    'C2',
    'C3',
    'C4',
    'C5',
    'C6',
    'C7',
    'C8',
    'C9',
    'C10',
  ];
  for (const [i, author] of authors.entries()) {
    const key = `P${i + 4}`;
    ids[key] = await post(author, {
      title: `Luxor diary ${i + 1}: ${['temples at dawn', 'Valley of the Kings', 'a balloon ride', 'the West Bank', 'Karnak by night', 'local food', 'by bicycle', 'with kids', 'on a budget', 'in summer', 'by felucca'][i]}`,
      body: `Notes from Luxor: what we saw, where we ate and what we would do again in Luxor.`,
      status: 'published',
      tags: ['luxor', 'egypt'],
    });
    const others = pool.filter((user) => user !== author);
    const likes = Math.min(scores[i], 8);
    for (const user of others.slice(0, likes))
      await as(user).post(`/posts/${ids[key]}/like`);
    for (let c = 0; c < scores[i] - likes; c++)
      await as(others[(likes + c) % others.length]).post(
        `/posts/${ids[key]}/comments`,
        {
          body: `Great tip about Luxor (${c + 1}).`,
        },
      );
    const publishedAt = new Date(`${past(ages[i])}T09:00:00Z`);
    await db
      .collection('blogposts')
      .updateOne(
        { _id: new Types.ObjectId(ids[key]) },
        { $set: { publishedAt, createdAt: publishedAt } },
      );
  }

  // ---------------------------------------------------------------- reports
  step('Creating reports and admin history (REP1-REP4, LOG1, U3)');
  const report = async (
    user: AccountKey,
    targetType: string,
    targetId: string,
    reason: string,
  ) => idOf(await as(user).post('/reports', { targetType, targetId, reason }));
  ids.REP1 = await report('C7', 'post', ids.P5, 'Looks like advertising.');
  ids.REP2 = await report('C8', 'comment', ids.C2, 'Spam link in a comment.');
  ids.REP3 = await report(
    'C9',
    'review',
    ids['RV1-C4'],
    'This review is not about the hotel.',
  );
  ids.REP4 = await report(
    'C10',
    'itinerary',
    ids.I7,
    'Copied from another site.',
  );
  // LOG1: earlier admin actions in the audit log.
  const dismissed = await report(
    'C5',
    'post',
    ids.P4,
    'I disagree with this post.',
  );
  await admin.post(`/admin/reports/${dismissed}/resolve`, {
    action: 'dismiss',
    confirm: true,
  });
  await admin.patch(`/admin/accounts/${ids.U3}/suspend`);
  await admin.patch(`/admin/accounts/${ids.C9}/suspend`);
  await admin.patch(`/admin/accounts/${ids.C9}/reactivate`);
  await admin.post(`/admin/users/${ids.C10}/reset-password`, {
    temporaryPassword: TEMPORARY_PASSWORD,
  });

  // U4: locked by 5 failed logins (re-apply before the slot too).
  await lockAccount(baseUrl, account('U4').email);

  manifest.finishedAt = new Date();
  await writeManifest(connection, manifest);
  writeAccountSheet(manifest, flightSpecs, flightInfo, pw);
  return manifest;
}

/** U4 / ACC-S03: five wrong passwords lock the account for 15 minutes. */
export async function lockAccount(baseUrl: string, email: string) {
  const client = new ApiClient(baseUrl);
  for (let i = 0; i < 5; i++)
    await client.status('POST', '/auth/login', {
      email,
      password: `wrong-password-${i}`,
    });
}

/** YYYY-MM-DDTHH:mm in a time zone. */
function localDateTime(instant: Date, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/**
 * Writes backend/evaluation/accounts.local.md (gitignored): every account
 * with its password, the record ids and the values the TA asks for.
 */
function writeAccountSheet(
  manifest: EvaluationManifest,
  flights: FlightSpec[],
  flightInfo: Record<string, Record<string, unknown>>,
  pw: string,
) {
  const D = manifest.evaluationDate;
  const ids = manifest.ids;
  const lines = [
    `# Evaluation accounts and data (D = ${D})`,
    '',
    `Generated ${new Date().toISOString()} by npm run seed:evaluation. Private: do not commit.`,
    '',
    '## Accounts',
    '',
    '| Seed ID | Role | Email | Password | Notes |',
    '| --- | --- | --- | --- | --- |',
    ...ACCOUNTS.map(
      (a) =>
        `| ${a.key} | ${a.role} | ${a.email} | ${a.key === 'C10' ? `${TEMPORARY_PASSWORD} (admin reset; must change)` : pw} | ${a.note} |`,
    ),
    '',
    `Unused email for live registration (ACC-S01): ${UNUSED_EMAILS.liveRegistration}`,
    `Unused email for the live moderator (ADM-S01): ${UNUSED_EMAILS.liveModerator}, temporary password ${TEMPORARY_PASSWORD}`,
    `Live airline (AL3): ${LIVE_PROVIDERS.airline.name}, code ${LIVE_PROVIDERS.airline.code}, logo backend/evaluation/files/logo.png`,
    `Live hotel (H3): ${LIVE_PROVIDERS.hotel.name}, ${LIVE_PROVIDERS.hotel.address}, Cairo, photo backend/evaluation/files/photo-6.jpg`,
    '',
    '## Flights',
    '',
    '| Seed ID | Flight | Route | Departs (local) | Database id |',
    '| --- | --- | --- | --- | --- |',
    ...flights.map(
      (f) =>
        `| ${f.key} | ${f.number} | ${f.from} → ${f.to} | ${f.key === 'F6' ? 'in the past (Departed)' : `${f.date} ${f.time}${f.key === 'F4' ? ' (moved to 09:30 for NOT1)' : ''}`} | ${ids[f.key]} |`,
    ),
    '',
    `F7 (time zones): ${JSON.stringify(pick(flightInfo.F7, ['departureLocalDateTime', 'departureAt', 'departureTimeZone', 'arrivalLocalDateTime', 'arrivalAt', 'arrivalTimeZone']))}`,
    `EMPTY search: CAI → HND on ${day(D, 5)} has no flights.`,
    `F4ALT (bonus flight change): same route and cabins as F4, one day later.`,
    '',
    '## Other ids',
    '',
    ...Object.entries(ids)
      .filter(([key]) => !flights.some((f) => f.key === key))
      .map(([key, id]) => `- ${key}: ${id}`),
    '',
    manifest.addedLuxor
      ? 'Note: Luxor (city "luxor", airport LXR) was added because the Seed List needs it; it is not in the official sheet.'
      : `Second city: ${manifest.secondCity.name} (${manifest.secondCity.iataCode}).`,
  ];
  mkdirSync(EVALUATION_DIR, { recursive: true });
  writeFileSync(
    join(EVALUATION_DIR, 'accounts.local.md'),
    `${lines.join('\n')}\n`,
  );
}

function pick(record: Record<string, unknown> | undefined, keys: string[]) {
  return Object.fromEntries(
    keys.filter((k) => record?.[k] !== undefined).map((k) => [k, record![k]]),
  );
}

/** big.jpg (> 5 MB) is generated, so the repository stays small. */
export function ensureBigImage() {
  const target = file('big.jpg');
  if (existsSync(target)) return;
  const jpg = readFileSync(file('valid.jpg'));
  writeFileSync(target, Buffer.concat([jpg, Buffer.alloc(5.5 * 1024 * 1024)]));
}

async function main() {
  const argv = process.argv.slice(2);
  const D = readEvaluationDate(argv, true)!;
  const luxor = !argv.includes('--no-luxor');
  ensureBigImage();
  const env = await startEvaluationApp();
  try {
    const previous = await readManifest(env.connection);
    log('Removing earlier evaluation data, if any');
    await cleanEvaluationData(env.connection, previous, { removeLuxor: false });
    const manifest = await seedEvaluation(env, D, {
      luxor,
      luxorAddedBefore: previous?.addedLuxor,
    });
    log(
      `Evaluation data ready for D = ${D}: ${Object.keys(manifest.ids).length} records. ` +
        'Accounts and ids: backend/evaluation/accounts.local.md',
    );
    log(
      'Right before your slot run: npm run evaluation:reapply (U4 lock, HOLD-F5 hold, S1 inactive session).',
    );
  } finally {
    await env.close();
  }
}

if (require.main === module) runScript('Evaluation seed', main);
