import { describe, expect, it } from 'vitest';
import { Id } from '@studio-cockpit/schema';
import { createWidgetId } from './widgetId.ts';

function fixedRandom(value: number) {
  return (bytes: Uint8Array<ArrayBuffer>) => bytes.fill(value);
}

const NOW = Date.parse('2026-12-08T10:00:00.000Z');

describe('createWidgetId', () => {
  it.each([
    { name: 'zero bytes', random: fixedRandom(0x00) },
    { name: 'full bytes', random: fixedRandom(0xff) },
    { name: 'crypto', random: undefined },
  ])('creates a uuidv7 that the id schema accepts: $name', ({ random }) => {
    const id = createWidgetId(NOW, random);

    expect(Id.safeParse(id).success).toBe(true);
    expect(id.slice(0, 13)).toBe(
      `${NOW.toString(16).padStart(12, '0').slice(0, 8)}-${NOW.toString(16).padStart(12, '0').slice(8)}`,
    );
  });

  it('orders ids by time', () => {
    const earlier = createWidgetId(NOW, fixedRandom(0xff));
    const later = createWidgetId(NOW + 1, fixedRandom(0x00));

    expect(later > earlier).toBe(true);
  });
});
