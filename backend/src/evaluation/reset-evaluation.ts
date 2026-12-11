import { cleanEvaluationData } from './evaluation-cleanup';
import {
  log,
  readEvaluationDate,
  readManifest,
  runScript,
  startEvaluationApp,
} from './evaluation-runtime';
import { ensureBigImage, seedEvaluation } from './seed-evaluation';

/**
 * Restores the evaluation data after (or between) evaluations.
 *
 *   npm run evaluation:reset                    remove all evaluation data
 *   npm run evaluation:reset -- --date D        remove it, then seed again for D
 *
 * Removes the seeded records and everything made with them during the
 * evaluation (bookings, posts, reports, the live moderator, registration
 * and providers). The team's own accounts and demo data stay.
 */
async function main() {
  const argv = process.argv.slice(2);
  const D = readEvaluationDate(argv, false);
  const env = await startEvaluationApp();
  try {
    const manifest = await readManifest(env.connection);
    const removed = await cleanEvaluationData(env.connection, manifest, {
      removeLuxor: !D,
    });
    log(`Removed: ${JSON.stringify(removed)}`);
    if (D) {
      ensureBigImage();
      await seedEvaluation(env, D, {
        luxor:
          manifest?.secondCity.cityId !== 'dubai' &&
          !argv.includes('--no-luxor'),
        luxorAddedBefore: manifest?.addedLuxor,
      });
      log(`Evaluation data seeded again for D = ${D}.`);
    }
  } finally {
    await env.close();
  }
}

if (require.main === module) runScript('Evaluation reset', main);
