export const FM_MIN = 87.5
export const FM_MAX = 108

/** Spreads the stations across the FM band: 88.7, 93.9, 99.1, 104.3 for four. */
export function stationFrequency(index: number, count: number) {
  if (count <= 1) {
    return 98.1
  }
  const f = 88.7 + (index * (104.3 - 88.7)) / (count - 1)
  return Math.round(f * 10) / 10
}
