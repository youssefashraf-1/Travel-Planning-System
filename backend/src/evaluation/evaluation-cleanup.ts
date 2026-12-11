import { Types, type Connection } from 'mongoose';
import {
  ACCOUNTS,
  AIRLINES,
  HOTELS,
  LIVE_PROVIDERS,
  LUXOR,
  UNUSED_EMAILS,
} from './evaluation-data';
import {
  MANIFEST_COLLECTION,
  MANIFEST_ID,
  type EvaluationManifest,
} from './evaluation-runtime';

type Ids = Types.ObjectId[];

/**
 * Removes everything the evaluation seed created, and everything made
 * during the evaluation with it: bookings, posts, reports and so on by the
 * evaluation accounts, records on the evaluation airlines and hotels, plus
 * the live-created moderator, registration and providers (prepared names
 * in evaluation-data.ts). The team's own accounts and the demo data are
 * not touched. Stripe keeps its test payments; they cannot be deleted.
 */
export async function cleanEvaluationData(
  connection: Connection,
  manifest: EvaluationManifest | null,
  options: { removeLuxor: boolean },
): Promise<Record<string, number>> {
  const db = connection.db!;
  const col = (name: string) => db.collection(name);
  const removed: Record<string, number> = {};
  const ids = async (name: string, filter: object): Promise<Ids> =>
    (
      await col(name)
        .find(filter, { projection: { _id: 1 } })
        .toArray()
    ).map((doc) => doc._id as Types.ObjectId);
  const remove = async (name: string, filter: object) => {
    const result = await col(name).deleteMany(filter);
    removed[name] = (removed[name] ?? 0) + result.deletedCount;
  };
  const known = (key: string) =>
    Object.entries(manifest?.ids ?? {})
      .filter(([seedId]) => seedId.startsWith(key))
      .map(([, id]) => new Types.ObjectId(id));

  const emails = [
    ...ACCOUNTS.map((account) => account.email),
    ...Object.values(UNUSED_EMAILS),
    ...(manifest?.emails ?? []),
  ];
  const users = await ids('users', { email: { $in: emails } });
  const airlines = [
    ...(await ids('airlines', {
      code: {
        $in: [
          ...Object.values(AIRLINES).map((a) => a.code),
          LIVE_PROVIDERS.airline.code,
        ],
      },
    })),
    ...known('AL'),
  ];
  const hotels = [
    ...(await ids('hotels', {
      name: {
        $in: [
          ...Object.values(HOTELS).map((h) => h.name),
          LIVE_PROVIDERS.hotel.name,
        ],
      },
    })),
    ...known('H'),
  ];
  const flights = await ids('flights', { airlineId: { $in: airlines } });
  const rooms = await ids('rooms', { hotelId: { $in: hotels } });
  const flightBookings = await ids('flightbookings', {
    $or: [
      { userId: { $in: users } },
      { 'segments.flightId': { $in: flights } },
    ],
  });
  const hotelBookings = await ids('hotelbookings', {
    $or: [{ userId: { $in: users } }, { hotelId: { $in: hotels } }],
  });
  const changes = await ids('flightchanges', {
    $or: [{ bookingId: { $in: flightBookings } }, { userId: { $in: users } }],
  });
  const payments = await ids('payments', {
    bookingId: { $in: [...flightBookings, ...hotelBookings, ...changes] },
  });
  const refunds = await ids('refunds', { paymentId: { $in: payments } });
  const reviews = await ids('reviews', {
    $or: [
      { hotelId: { $in: hotels } },
      { authorId: { $in: users } },
      { bookingId: { $in: hotelBookings } },
    ],
  });
  const posts = await ids('blogposts', { authorId: { $in: users } });
  const comments = await ids('comments', {
    $or: [{ authorId: { $in: users } }, { postId: { $in: posts } }],
  });
  const itineraries = await ids('itineraries', { ownerId: { $in: users } });
  const content = [...posts, ...comments, ...reviews, ...itineraries];
  const reports = await ids('reports', {
    $or: [{ reporterId: { $in: users } }, { targetId: { $in: content } }],
  });

  await remove('auditlogs', {
    $or: [
      { actorId: { $in: users } },
      { reportId: { $in: reports } },
      { targetId: { $in: [...users, ...airlines, ...hotels, ...content] } },
    ],
  });
  await remove('reports', { _id: { $in: reports } });
  await remove('notifications', {
    $or: [
      { recipientId: { $in: users } },
      {
        subjectId: {
          $in: [
            ...flightBookings,
            ...hotelBookings,
            ...refunds,
            ...flights,
            ...users,
            ...airlines,
            ...hotels,
          ],
        },
      },
    ],
  });
  await remove('favourites', {
    $or: [
      { userId: { $in: users } },
      { targetId: { $in: [...hotels, ...airlines, ...itineraries] } },
    ],
  });
  await remove('likes', {
    $or: [{ userId: { $in: users } }, { postId: { $in: posts } }],
  });
  await remove('comments', { _id: { $in: comments } });
  await remove('blogposts', { _id: { $in: posts } });
  await remove('itineraries', { _id: { $in: itineraries } });
  await remove('reviews', { _id: { $in: reviews } });
  await remove('refunds', { _id: { $in: refunds } });
  await remove('payments', { _id: { $in: payments } });
  await remove('seatassignments', {
    $or: [
      { bookingId: { $in: flightBookings } },
      { flightId: { $in: flights } },
    ],
  });
  await remove('flightchanges', { _id: { $in: changes } });
  await remove('flightbookings', { _id: { $in: flightBookings } });
  await remove('hotelbookings', { _id: { $in: hotelBookings } });
  await remove('cabininventories', { flightId: { $in: flights } });
  await remove('flights', { _id: { $in: flights } });
  await remove('roomavailabilities', { roomId: { $in: rooms } });
  await remove('rooms', { _id: { $in: rooms } });
  await remove('airlines', { _id: { $in: airlines } });
  await remove('hotels', { _id: { $in: hotels } });
  await remove('sessions', { userId: { $in: users } });
  await remove('accounttokens', { userId: { $in: users } });
  await remove('users', { _id: { $in: users } });

  if (options.removeLuxor && manifest?.addedLuxor) {
    const airport = await col('airports').findOne({
      iataCode: LUXOR.airport.iataCode,
    });
    const stillUsed =
      (airport &&
        (await col('flights').countDocuments({
          $or: [
            { departureAirportId: airport._id },
            { arrivalAirportId: airport._id },
          ],
        }))) ||
      (await col('hotels').countDocuments({ cityId: LUXOR.city._id })) ||
      (await col('itineraries').countDocuments({
        'days.cityId': LUXOR.city._id,
      }));
    if (!stillUsed) {
      await remove('airports', { iataCode: LUXOR.airport.iataCode });
      await remove('cities', { _id: LUXOR.city._id });
    }
  }
  await col(MANIFEST_COLLECTION).deleteOne({ _id: MANIFEST_ID } as object);
  return Object.fromEntries(
    Object.entries(removed).filter(([, count]) => count > 0),
  );
}
