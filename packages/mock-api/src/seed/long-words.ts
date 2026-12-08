import { buildCustomer, buildNote, buildOrder } from './builders.ts';
import type { ExampleData } from './example-data.ts';

export const LONG_WORDS = [
  'Grundstücksverkehrsgenehmigungszuständigkeitsübertragungsverordnung',
  'Rechtsschutzversicherungsgesellschaften',
] as const;

const TIME_ZONE = 'Europe/Berlin';
const SHOOT_HOUR = 10;
const MINUTE = 60_000;

function wallClockParts(date: Date): Record<string, number> {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(
    parts.filter((part) => part.type !== 'literal').map((part) => [part.type, Number(part.value)]),
  );
}

function wallClockMs(date: Date): number {
  const parts = wallClockParts(date);
  return Date.UTC(
    parts.year ?? 0,
    (parts.month ?? 1) - 1,
    parts.day ?? 1,
    parts.hour ?? 0,
    parts.minute ?? 0,
  );
}

function nextDayAtShootHour(now: Date): Date {
  const today = wallClockParts(now);
  const target = Date.UTC(
    today.year ?? 0,
    (today.month ?? 1) - 1,
    (today.day ?? 1) + 1,
    SHOOT_HOUR,
  );
  const guess = new Date(target);
  const offsetMs = wallClockMs(guess) - guess.getTime();
  return new Date(Math.round((target - offsetMs) / MINUTE) * MINUTE);
}

export function createLongWordsData({ now }: { now: Date }): ExampleData {
  const [longWord, otherWord] = LONG_WORDS;
  const timestamp = now.toISOString();
  const times = { createdAt: timestamp, updatedAt: timestamp };
  const customer = buildCustomer({ name: `${otherWord} ${longWord}`, ...times });
  const order = buildOrder({
    shootType: 'PORTRAIT',
    customerId: customer.id,
    status: 'CONFIRMED',
    title: `${longWord} ${otherWord}`,
    location: `${longWord}, ${otherWord}`,
    shootAt: nextDayAtShootHour(now).toISOString(),
    notes: `${longWord} ${otherWord}`,
    ...times,
  });
  const note = buildNote({ text: `${longWord} ${otherWord}`, ...times });
  return { customers: [customer], orders: [order], notes: [note] };
}
