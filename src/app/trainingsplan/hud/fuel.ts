const MEAL_FILL = '#767676';
const TRAINING_FILL = 'var(--accent)';

export function fuelFill(part: { isTraining: boolean }): string {
  return part.isTraining ? TRAINING_FILL : MEAL_FILL;
}
