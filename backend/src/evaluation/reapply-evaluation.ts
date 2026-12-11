import { Types } from 'mongoose';
import { ApiClient, idOf } from './api-client';
import { ACCOUNTS } from './evaluation-data';
import {
  log,
  password,
  readManifest,
  runScript,
  startEvaluationApp,
} from './evaluation-runtime';
import { lockAccount } from './seed-evaluation';

/**
 * Re-creates the Seed List rows that expire, right before the slot:
 * - U4: five failed logins, so the account is locked for 15 minutes;
 * - HOLD-F5: a 10-minute Pending Payment hold on F5;
 * - S1: every open U2 session last active 31 minutes ago (sign U2 in to a
 *   browser first, then run this);
 * - with --stale-fx: makes the cached exchange rates a day old, so the
 *   next budget summary calls FXRatesAPI (set FXRATES_API_URL to a bad URL
 *   to show the fallback to cached rates, ITN-S05).
 *
 *   npm run evaluation:reapply [-- --stale-fx]
 */
async function main() {
  const argv = process.argv.slice(2);
  const env = await startEvaluationApp();
  try {
    const db = env.connection.db!;
    const manifest = await readManifest(env.connection);
    if (!manifest?.finishedAt)
      throw new Error('No evaluation data. Run npm run seed:evaluation first.');
    const email = (key: string) => ACCOUNTS.find((a) => a.key === key)!.email;
    const userId = (key: string) => new Types.ObjectId(manifest.ids[key]);

    // U4 (ACC-S03): clear the old lock, then fail five times.
    await db
      .collection('users')
      .updateOne(
        { _id: userId('U4') },
        { $set: { failedLoginAttempts: 0 }, $unset: { lockedUntil: '' } },
      );
    await lockAccount(env.baseUrl, email('U4'));
    const u4 = await db.collection('users').findOne({ _id: userId('U4') });
    log(
      `U4 locked until ${(u4?.lockedUntil as Date | undefined)?.toISOString() ?? 'NOT LOCKED'}`,
    );

    // HOLD-F5 (FLT-S08): a fresh 10-minute hold by community traveler C1.
    const c1 = new ApiClient(env.baseUrl, 'C1');
    await c1.login(email('C1'), password());
    const hold = await c1.post('/flight-bookings/hold', {
      outboundFlightId: manifest.ids.F5,
      outboundCabinClass: 'economy',
      passengers: [
        {
          type: 'adult',
          fullName: ACCOUNTS.find((a) => a.key === 'C1')!.name,
          dateOfBirth: '1990-07-01',
          passportOrIdNumber: 'B55501234',
        },
      ],
    });
    manifest.ids['HOLD-F5'] = idOf(hold);
    await db
      .collection('evaluation_runs')
      .updateOne({ _id: 'current' } as object, { $set: { ids: manifest.ids } });
    log(
      `HOLD-F5 ${manifest.ids['HOLD-F5']} expires at ${String(hold.holdExpiresAt)}`,
    );

    // S1 (ACC-S06): U2's open sessions were last used 31 minutes ago.
    const aged = await db
      .collection('sessions')
      .updateMany(
        { userId: userId('U2'), revokedAt: { $exists: false } },
        { $set: { lastActivityAt: new Date(Date.now() - 31 * 60_000) } },
      );
    log(
      aged.modifiedCount > 0
        ? `S1: ${aged.modifiedCount} U2 session(s) now inactive for 31 minutes.`
        : 'S1: U2 has no open session. Sign in as U2 in a browser, then run this again.',
    );

    if (argv.includes('--stale-fx')) {
      const result = await db
        .collection('exchangerates')
        .updateMany(
          {},
          { $set: { fetchedAt: new Date(Date.now() - 25 * 3_600_000) } },
        );
      log(
        `FXF: ${result.modifiedCount} cached rate table(s) marked a day old.`,
      );
    }
  } finally {
    await env.close();
  }
}

if (require.main === module) runScript('Evaluation re-apply', main);
