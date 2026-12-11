import { useContext, useEffect, useMemo } from 'react'

import { RainIcon, ToggleButton, UmbrellaIcon } from 'components/common'
import { Ambience, AppContext } from 'contexts/App.context'
import { LofiContext } from 'contexts/Lofi.context'
import { PomoContext } from 'contexts/Pomo.context'

import styles from './Rain.module.scss'

const rainBg = '/sounds/rain.mp3'
const umbrellaBg = '/sounds/umbrella.mp3'

const DEFAULT_RAIN_VOLUME = 0.6
const DEFAULT_UMBRELLA_VOLUME = 1

/** Rain sounds. Turning them on also brings a heavier downpour to the city. */
export const Rain = () => {
  const { ambience, setAmbience } = useContext(AppContext)
  const { state } = useContext(PomoContext)
  const { volume, isMuted } = useContext(LofiContext)

  // One element each for the life of the app, so a volume change never
  // leaves an old loop playing that can no longer be stopped.
  const rainAudio = useMemo(() => {
    const audio = new Audio(rainBg)
    audio.loop = true
    return audio
  }, [])
  const umbrellaAudio = useMemo(() => {
    const audio = new Audio(umbrellaBg)
    audio.loop = true
    return audio
  }, [])

  useEffect(() => {
    rainAudio.volume = isMuted ? 0 : DEFAULT_RAIN_VOLUME * volume
    umbrellaAudio.volume = isMuted ? 0 : DEFAULT_UMBRELLA_VOLUME * volume
  }, [volume, isMuted, rainAudio, umbrellaAudio])

  useEffect(() => {
    if (state === 'COMPLETED') {
      setAmbience('OFF')
    }
  }, [state, setAmbience])

  useEffect(() => {
    const play = (audio: HTMLAudioElement) =>
      audio.play().catch(() => {
        // Blocked until the page has had a tap, the button press will retry.
      })
    if (ambience === 'RAIN') {
      umbrellaAudio.pause()
      play(rainAudio)
    } else if (ambience === 'UMBRELLA') {
      rainAudio.pause()
      play(umbrellaAudio)
    } else {
      rainAudio.pause()
      umbrellaAudio.pause()
    }
  }, [ambience, rainAudio, umbrellaAudio])

  useEffect(
    () => () => {
      rainAudio.pause()
      umbrellaAudio.pause()
    },
    [rainAudio, umbrellaAudio]
  )

  const toggle = (next: Ambience) =>
    setAmbience(ambience === next ? 'OFF' : next)

  return (
    <div className={styles.container}>
      <ToggleButton
        onClick={() => toggle('RAIN')}
        isActive={ambience === 'RAIN'}
        icon={<RainIcon />}
        label="Rain sounds"
      />
      <ToggleButton
        onClick={() => toggle('UMBRELLA')}
        isActive={ambience === 'UMBRELLA'}
        icon={<UmbrellaIcon />}
        label="Rain on an umbrella"
      />
    </div>
  )
}
