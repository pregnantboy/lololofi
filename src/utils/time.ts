export function formatTime(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60)
  const secs = `${totalSeconds % 60}`.padStart(2, '0')
  return `${mins}:${secs}`
}

/** Clock face for the big timer, always two digit minutes: 05:00. */
export function formatClock(totalSeconds: number) {
  const s = Math.max(0, totalSeconds)
  const mins = `${Math.floor(s / 60)}`.padStart(2, '0')
  const secs = `${s % 60}`.padStart(2, '0')
  return `${mins}:${secs}`
}

export type PartOfDay = 'morning' | 'afternoon' | 'night'

export function getPartOfDay(date = new Date()): PartOfDay {
  const hour = date.getHours()
  if (hour >= 5 && hour < 12) {
    return 'morning'
  }
  if (hour >= 12 && hour < 18) {
    return 'afternoon'
  }
  return 'night'
}

const NUMBER_WORDS = [
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
]

/** "one" to "twelve", then digits. */
export function numberWord(n: number) {
  return NUMBER_WORDS[n - 1] ?? `${n}`
}
