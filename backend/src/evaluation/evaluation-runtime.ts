import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import type { AddressInfo } from 'node:net';
import type { Connection } from 'mongoose';
import { AppModule, ObserveInstrument } from '../app/app.module';
import { configureApp } from '../app/configure-app';
import { addDays, hotelNow } from '../hotels/hotel-dates';
import { DEFAULT_PASSWORD } from './evaluation-data';

/** The single record that remembers what the last evaluation seed made. */
export const MANIFEST_COLLECTION = 'evaluation_runs';
export const MANIFEST_ID = 'current';

export interface EvaluationManifest {
  _id: string;
  evaluationDate: string;
  startedAt: Date;
  finishedAt?: Date;
  addedLuxor: boolean;
  secondCity: { cityId: string; iataCode: string; name: string };
  emails: string[];
  /** Seed ID (U1, F4, HB2, ...) -> database id. */
  ids: Record<string, string>;
}

export interface EvaluationApp {
  app: INestApplication;
  baseUrl: string;
  connection: Connection;
  close(): Promise<void>;
}

/**
 * Starts the real backend inside this process on a free local port, so the
 * seed goes through the same controllers, validation and services as the
 * evaluation. Uses MONGODB_URI and the Stripe key from backend/.env.
 */
export async function startEvaluationApp(): Promise<EvaluationApp> {
  if (!process.env.MONGODB_URI)
    throw new Error('Set MONGODB_URI in backend/.env first.');
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
    rawBody: true,
    logger: ['error', 'warn'],
  });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  return {
    app,
    baseUrl: `http://127.0.0.1:${port}`,
    connection: app.get<Connection>(getConnectionToken()),
    close: () => app.close(),
  };
}

export function password(): string {
  return process.env.EVAL_PASSWORD?.trim() || DEFAULT_PASSWORD;
}

/** Reads --date YYYY-MM-DD (the evaluation date D) from the command line. */
export function readEvaluationDate(
  argv: string[],
  required: boolean,
): string | undefined {
  const index = argv.findIndex((arg) => arg === '--date' || arg === '-d');
  const inline = argv.find((arg) => arg.startsWith('--date='));
  const value = inline ? inline.slice('--date='.length) : argv[index + 1];
  if (index < 0 && !inline) {
    if (required)
      throw new Error(
        'Give the evaluation date: npm run seed:evaluation -- --date YYYY-MM-DD',
      );
    return undefined;
  }
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new Error('--date must be a date in YYYY-MM-DD format.');
  const today = hotelNow('Africa/Cairo').date;
  if (value < today)
    throw new Error(
      `The evaluation date ${value} is in the past (today in Cairo is ${today}).`,
    );
  return value;
}

/** D+N as a calendar date. */
export function day(evaluationDate: string, offset: number): string {
  return addDays(evaluationDate, offset);
}

export function todayInCairo(): string {
  return hotelNow('Africa/Cairo').date;
}

export async function readManifest(
  connection: Connection,
): Promise<EvaluationManifest | null> {
  return connection
    .db!.collection<EvaluationManifest>(MANIFEST_COLLECTION)
    .findOne({ _id: MANIFEST_ID });
}

export async function writeManifest(
  connection: Connection,
  manifest: EvaluationManifest,
): Promise<void> {
  await connection
    .db!.collection<EvaluationManifest>(MANIFEST_COLLECTION)
    .replaceOne({ _id: MANIFEST_ID }, manifest, { upsert: true });
}

export function log(message: string): void {
  console.log(`[evaluation] ${message}`);
}

/** Runs a script's main function and sets the exit code on failure. */
export function runScript(name: string, main: () => Promise<void>): void {
  main()
    .then(() => process.exit(process.exitCode ?? 0))
    .catch((error: unknown) => {
      console.error(
        `${name} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      process.exit(1);
    });
}
