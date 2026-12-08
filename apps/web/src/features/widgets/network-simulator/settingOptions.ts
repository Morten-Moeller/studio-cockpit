export const LATENCY_STEPS_MS: readonly number[] = [0, 250, 500, 1000, 2000, 5000];

export const ERROR_RATE_STEPS_PERCENT: readonly number[] = [0, 5, 10, 25, 50, 100];

export function settingOptions(steps: readonly number[], current: number): number[] {
  return [...new Set([...steps, current])].sort((left, right) => left - right);
}
