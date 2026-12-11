import { createContext, useCallback, useEffect, useRef, useState } from 'react'

import { SCENES } from 'components/City/scenes'
import { useScenePref } from 'hooks'

export type Ambience = 'OFF' | 'RAIN' | 'UMBRELLA'

interface AppContextState {
  appRef: React.RefObject<HTMLDivElement | null>
  scene: number
  nextScene: () => void
  ambience: Ambience
  setAmbience: (ambience: Ambience) => void
  toastMessage: string | null
  toast: (message: string) => void
}

export const AppContext = createContext({} as AppContextState)

const TOAST_MS = 2800

export const AppContextProvider = ({
  children,
}: {
  children: React.ReactNode
}) => {
  const appRef = useRef<HTMLDivElement>(null)
  const { scene, nextScene: goToNextScene } = useScenePref()
  const [ambience, setAmbience] = useState<Ambience>('OFF')
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const toast = useCallback((message: string) => {
    setToastMessage(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastMessage(null), TOAST_MS)
  }, [])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const nextScene = useCallback(() => {
    goToNextScene()
    toast(SCENES[(scene + 1) % SCENES.length].name)
  }, [goToNextScene, scene, toast])

  return (
    <AppContext.Provider
      value={{
        appRef,
        scene,
        nextScene,
        ambience,
        setAmbience,
        toastMessage,
        toast,
      }}
    >
      <div ref={appRef}>{children}</div>
    </AppContext.Provider>
  )
}
