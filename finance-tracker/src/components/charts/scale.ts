const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })

export const axisLabel = (cents: number): string => compact.format(cents / 100)

/** Round axis maximum just above the data. */
export function niceMax(value: number): number {
  if (value <= 0) return 100
  const magnitude = 10 ** Math.floor(Math.log10(value))
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((step) => value <= step * magnitude) ?? 10) * magnitude
}
