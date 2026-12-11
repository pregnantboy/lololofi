import { RefObject, useContext } from 'react'
import { useFullscreen, useToggle } from 'react-use'

import { SCENES } from 'components/City/scenes'
import {
  CityMark,
  ExitFullscreenIcon,
  FullscreenIcon,
  MoonIcon,
} from 'components/common'
import { AppContext } from 'contexts/App.context'
import { CityContext } from 'contexts/City.context'
import { isIphone } from 'utils/userAgent'

import styles from './TopBar.module.scss'

export const TopBar = () => {
  const { appRef, scene, nextScene } = useContext(AppContext)
  const { progress } = useContext(CityContext)
  const [show, toggle] = useToggle(false)
  const isFullscreen = useFullscreen(appRef as RefObject<Element>, show, {
    onClose: () => toggle(false),
  })

  const towers = progress.towers
  const nextName = SCENES[(scene + 1) % SCENES.length].name

  return (
    <header className={styles.bar}>
      <div className={styles.mark}>
        <CityMark />
        <span>lololo.fi</span>
      </div>
      <div className={styles.cluster}>
        <div className={styles.tally} title="Towers you've lit">
          <span className={styles.window} aria-hidden="true" />
          <b>{towers}</b>
          <span className={styles.label}>
            {towers === 1 ? 'tower lit' : 'towers lit'}
          </span>
        </div>
        <button
          type="button"
          className={styles.iconBtn}
          aria-label={`Change scene to ${nextName}`}
          title="Change scene"
          onClick={nextScene}
        >
          <MoonIcon />
        </button>
        {!isIphone && (
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
            onClick={() => toggle()}
          >
            {isFullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
          </button>
        )}
      </div>
    </header>
  )
}
