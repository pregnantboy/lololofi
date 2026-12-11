import { useLocalStorage } from 'react-use'

import type { CityProgress } from 'components/City/engine'

const CITY_STORAGE_KEY = 'LOLOLOFI_CITY'
const SESSION_HISTORY_STORAGE_KEY = 'LOLOLOFI_SESSION_HISTORY'

/**
 * People who already have sessions in their history start with that many
 * towers lit, so their past work shows in the skyline from the first visit.
 */
function initialProgress(): CityProgress {
  try {
    const history = JSON.parse(
      localStorage.getItem(SESSION_HISTORY_STORAGE_KEY) ?? '[]'
    )
    return { towers: Array.isArray(history) ? history.length : 0, part: 0 }
  } catch {
    return { towers: 0, part: 0 }
  }
}

export function useCityProgress() {
  const [value, setValue] = useLocalStorage<CityProgress>(
    CITY_STORAGE_KEY,
    initialProgress()
  )
  const progress: CityProgress = {
    towers: Math.max(0, Number(value?.towers) || 0),
    part: Math.max(0, Number(value?.part) || 0),
  }
  return { progress, setProgress: setValue }
}
