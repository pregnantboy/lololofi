import { ChangeEvent, CSSProperties, useCallback, useContext } from 'react'

import { MuteIcon, VolumeIcon } from 'components/common'
import { LofiContext } from 'contexts/Lofi.context'

import styles from './VolumeControl.module.scss'

export const VolumeControl = () => {
  const { volume, dispatch, isMuted } = useContext(LofiContext)

  const onVolumeChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      dispatch({ type: 'VOLUME', value: +event.target.value / 100 })
    },
    [dispatch]
  )
  const onToggleMute = useCallback(() => {
    dispatch({ type: 'TOGGLE_MUTE' })
  }, [dispatch])

  const level = isMuted ? 0 : Math.round(volume * 100)

  return (
    <div className={styles.container}>
      <button
        type="button"
        className={styles.muteBtn}
        aria-label={isMuted ? 'Unmute' : 'Mute'}
        aria-pressed={isMuted}
        onClick={onToggleMute}
      >
        {isMuted ? <MuteIcon /> : <VolumeIcon />}
      </button>
      <input
        type="range"
        aria-label="Volume"
        min={0}
        max={100}
        value={Math.round(volume * 100)}
        className={styles.slider}
        style={{ '--v': `${level}%` } as CSSProperties}
        onChange={onVolumeChange}
      />
    </div>
  )
}
