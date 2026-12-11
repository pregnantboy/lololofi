import { useContext, useState } from 'react'

import { ChevronLeftIcon, ChevronRightIcon } from 'components/common'
import { LofiContext } from 'contexts/Lofi.context'
import { staticBurst } from 'utils/radioStatic'
import { isIos } from 'utils/userAgent'

import { Controls } from './Controls'
import { Dial } from './Dial'
import { Player } from './Player'
import { Rain } from './Rain'
import { VolumeControl } from './VolumeControl'

import controlStyles from './Controls/Control.module.scss'
import styles from './Lofi.module.scss'

/** The radio, docked along the bottom of the city. */
export const Lofi = () => {
  const { dispatch, isPlaying, volume, isMuted } = useContext(LofiContext)
  const [preview, setPreview] = useState<number | null>(null)

  const skip = (type: 'NEXT' | 'PREV') => {
    if (isPlaying) {
      staticBurst(isMuted ? 0 : volume)
    }
    dispatch({ type })
  }

  return (
    <footer className={styles.dock}>
      <div className={styles.now}>
        <Controls.PlayButton />
        <Controls.NowPlaying preview={preview} />
      </div>
      <div className={styles.tuner}>
        <button
          type="button"
          className={controlStyles.skip}
          aria-label="Previous station"
          onClick={() => skip('PREV')}
        >
          <ChevronLeftIcon />
        </button>
        <Dial onPreview={setPreview} />
        <button
          type="button"
          className={controlStyles.skip}
          aria-label="Next station"
          onClick={() => skip('NEXT')}
        >
          <ChevronRightIcon />
        </button>
      </div>
      <div className={styles.ambience}>
        <Rain />
        {!isIos && <VolumeControl />}
      </div>
      <Player />
    </footer>
  )
}
