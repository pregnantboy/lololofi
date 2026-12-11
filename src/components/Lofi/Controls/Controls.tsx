import { useContext } from 'react'
import cx from 'classnames'

import {
  ExternalLinkIcon,
  Marquee,
  PauseIcon,
  PlayIcon,
  SpinnerIcon,
} from 'components/common'
import { LofiContext } from 'contexts/Lofi.context'

import { stationFrequency } from '../Dial'

import tracklist from 'assets/data/tracklist.json'

import styles from './Control.module.scss'

const PlayButton = () => {
  const { dispatch, isPlaying } = useContext(LofiContext)

  return (
    <button
      type="button"
      className={cx(styles.play, { [styles.playing]: isPlaying })}
      aria-label={isPlaying ? 'Pause radio' : 'Play radio'}
      onClick={() => dispatch({ type: isPlaying ? 'PAUSE' : 'PLAY' })}
    >
      {isPlaying ? <PauseIcon /> : <PlayIcon />}
    </button>
  )
}

interface NowPlayingProps {
  /** Station under the needle while tuning, -1 between stations. */
  preview: number | null
}

const NowPlaying = ({ preview }: NowPlayingProps) => {
  const {
    isPlaying,
    trackName,
    trackUrl,
    trackIndex,
    trackCount,
    isBuffering,
  } = useContext(LofiContext)

  const tuning = preview !== null
  const shownIndex = tuning && preview >= 0 ? preview : trackIndex
  const freq = stationFrequency(shownIndex, trackCount)
  const title =
    tuning && preview < 0
      ? 'Between stations'
      : (tracklist[shownIndex]?.title ?? trackName)

  let status: string
  if (tuning) {
    status = preview < 0 ? 'Keep turning the dial' : 'Let go to tune in'
  } else if (isBuffering && isPlaying) {
    status = 'Tuning in'
  } else if (isPlaying) {
    status = `Station ${trackIndex + 1} of ${trackCount} · live`
  } else {
    status = 'Tap play to tune in'
  }

  return (
    <div className={styles.nowPlaying}>
      <span className={styles.freq}>
        {tuning && preview < 0 ? '- - . -' : freq.toFixed(1)} FM
      </span>
      <span className={styles.station} aria-live="polite">
        <Marquee paused={!isPlaying || isBuffering}>{title}</Marquee>
      </span>
      <span className={styles.status}>
        {isBuffering && isPlaying && !tuning && (
          <SpinnerIcon className={styles.spinner} aria-hidden="true" />
        )}
        <span>{status}</span>
        <a
          className={styles.sourceLink}
          href={trackUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open this stream on YouTube"
          title="Open on YouTube"
        >
          <ExternalLinkIcon />
        </a>
      </span>
    </div>
  )
}

export const Controls = { PlayButton, NowPlaying }
