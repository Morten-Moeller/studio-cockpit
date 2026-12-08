import { describe, expect, it } from 'vitest';
import { ERROR_RATE_STEPS_PERCENT, LATENCY_STEPS_MS, settingOptions } from './settingOptions.ts';

describe('settingOptions', () => {
  it.each([
    { steps: LATENCY_STEPS_MS, current: 0, expected: [0, 250, 500, 1000, 2000, 5000] },
    { steps: LATENCY_STEPS_MS, current: 5000, expected: [0, 250, 500, 1000, 2000, 5000] },
    { steps: LATENCY_STEPS_MS, current: 1500, expected: [0, 250, 500, 1000, 1500, 2000, 5000] },
    { steps: LATENCY_STEPS_MS, current: 1, expected: [0, 1, 250, 500, 1000, 2000, 5000] },
    { steps: ERROR_RATE_STEPS_PERCENT, current: 0, expected: [0, 5, 10, 25, 50, 100] },
    { steps: ERROR_RATE_STEPS_PERCENT, current: 30, expected: [0, 5, 10, 25, 30, 50, 100] },
    { steps: ERROR_RATE_STEPS_PERCENT, current: 99, expected: [0, 5, 10, 25, 50, 99, 100] },
  ])('lists the steps and the current value $current in order', ({ steps, current, expected }) => {
    expect(settingOptions(steps, current)).toEqual(expected);
  });
});
