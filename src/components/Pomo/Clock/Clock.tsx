import cx from 'classnames'

import { formatClock } from 'utils/time'

import styles from './Clock.module.scss'

interface ClockProps {
  seconds: number
  paused?: boolean
}

/** The big serif countdown. Each digit sits in a fixed slot so it never jitters. */
export const Clock = ({ seconds, paused }: ClockProps) => {
  const text = formatClock(seconds)
  return (
    <div
      className={cx(styles.clock, { [styles.paused]: paused })}
      role="timer"
      aria-label={`${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds left`}
    >
      {text.split('').map((ch, i) =>
        ch === ':' ? (
          <span key={i} className={styles.colon}>
            :
          </span>
        ) : (
          <span key={i}>{ch}</span>
        )
      )}
    </div>
  )
}
