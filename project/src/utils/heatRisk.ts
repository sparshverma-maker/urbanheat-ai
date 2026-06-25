export function calculateHeatRisk(
  temp: number,
  humidity: number,
  greenery: number
) {
  let score =
    temp * 1.5 +
    humidity * 0.3 -
    greenery * 0.5;

  score = Math.max(0, Math.min(100, score));

  return Math.round(score);
}