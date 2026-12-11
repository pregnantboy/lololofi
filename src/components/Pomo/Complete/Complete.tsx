import { useContext } from 'react'

import { Button, CupIcon } from 'components/common'
import { CityContext } from 'contexts/City.context'
import { LONG_BREAK_MINUTES, PomoContext } from 'contexts/Pomo.context'
import { useSpaceKey } from 'hooks'
import { getPartOfDay, numberWord } from 'utils/time'

import pomoStyles from '../Pomo.module.scss'
import styles from './Complete.module.scss'

const TONIGHT = {
  morning: 'this morning',
  afternoon: 'this afternoon',
  night: 'tonight',
}

/** Fireworks and searchlights over the tower you just finished. */
export const Complete = () => {
  const { task, minutes, breakMinutes, completedSessions, dispatch } =
    useContext(PomoContext)
  const { progress } = useContext(CityContext)

  const isLongBreak = breakMinutes === LONG_BREAK_MINUTES
  const when = TONIGHT[getPartOfDay()]
  const startBreak = () => dispatch({ type: 'BREAK' })
  useSpaceKey(startBreak)

  let line: string
  if (isLongBreak) {
    line = 'Four in a row, so have a long break.'
  } else if (completedSessions === 1) {
    line = `First tower ${when}.`
  } else {
    line = `That's ${completedSessions} ${when}.`
  }

  return (
    <>
      <h2 className={styles.title}>
        Tower <em>{numberWord(progress.towers)}</em>, lit.
      </h2>
      <p className={pomoStyles.hint}>
        {minutes} {minutes === 1 ? 'minute' : 'minutes'} on{' '}
        <b>{task || 'deep work'}</b>. {line}
      </p>
      <div className={pomoStyles.controls}>
        <Button
          variant="primary"
          ga={{
            category: 'Break',
            action: isLongBreak ? 'startLongBreak' : 'startShortBreak',
          }}
          onClick={startBreak}
        >
          <CupIcon />
          Take {breakMinutes} minutes
        </Button>
        <Button
          ga={{ category: 'Break', action: 'skipBreak' }}
          onClick={() => dispatch({ type: 'READY' })}
        >
          Keep going
        </Button>
      </div>
    </>
  )
}
