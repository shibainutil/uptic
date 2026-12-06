import { colors } from '../../theme';

export const STEP_YELLOW = '#EAB308';
export const STEP_DARK_GREEN = '#15803D';
export const STEP_GOLD = '#FFD84D';

/** Same thresholds as the habit markers: red below 50 %, yellow from 50 %, green from 90 %. */
export function stepColor(rate: number): string {
  if (rate >= 0.9) return colors.success;
  if (rate >= 0.5) return STEP_YELLOW;
  return colors.danger;
}

/**
 * How a day's bar/ring is layered. Each layer is a fraction (0..1) of the full track:
 * base (red/yellow/green up to the goal), over (dark green laid over it from the start for
 * everything above the goal), gold (the whole track once steps reach 200 % of the goal).
 */
export function stepLayers(steps: number, goal: number) {
  const rate = goal > 0 ? steps / goal : 0;
  return {
    rate,
    base: Math.min(1, rate),
    baseColor: stepColor(rate),
    over: Math.min(1, Math.max(0, rate - 1)),
    gold: rate >= 2,
  };
}
