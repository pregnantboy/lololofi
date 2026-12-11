import { createContext, useRef } from 'react'

import type { CityEngine, CityProgress } from 'components/City/engine'
import { useCityProgress } from 'hooks'

interface CityContextState {
  /** The running city, once its canvas has mounted. */
  engineRef: React.RefObject<CityEngine | null>
  progress: CityProgress
  setProgress: (progress: CityProgress) => void
}

export const CityContext = createContext({} as CityContextState)

export const CityContextProvider = ({
  children,
}: {
  children: React.ReactNode
}) => {
  const engineRef = useRef<CityEngine>(null)
  const { progress, setProgress } = useCityProgress()

  return (
    <CityContext.Provider value={{ engineRef, progress, setProgress }}>
      {children}
    </CityContext.Provider>
  )
}
