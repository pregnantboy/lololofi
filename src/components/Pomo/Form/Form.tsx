import { FormEvent, useContext, useRef, useState } from 'react'
import cx from 'classnames'

import { BulbIcon, Button } from 'components/common'
import { PomoContext } from 'contexts/Pomo.context'
import { useNotification, useSessionHistory, useSpaceKey } from 'hooks'
import { getPartOfDay } from 'utils/time'

import pomoStyles from '../Pomo.module.scss'
import styles from './Form.module.scss'

const PRESETS = [15, 25, 50, 90]
const OPENERS = {
  morning: 'This morning',
  afternoon: 'This afternoon',
  night: 'Tonight',
}

const Form = () => {
  const {
    task: lastTask,
    minutes: lastMinutes,
    dispatch,
  } = useContext(PomoContext)
  const { stats } = useSessionHistory()
  const { requestPermission } = useNotification()

  const [task, setTask] = useState(lastTask)
  const [minutesText, setMinutesText] = useState(`${lastMinutes}`)
  const formRef = useRef<HTMLFormElement>(null)

  const minutes = +minutesText
  const isValid = Number.isInteger(minutes) && minutes > 0 && minutes <= 99
  const partOfDay = getPartOfDay()

  const start = () => {
    if (!isValid) {
      return
    }
    requestPermission()
    dispatch({
      type: 'STARTING',
      payload: { task: task.trim(), minutes },
    })
  }

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    start()
  }

  useSpaceKey(() => formRef.current?.requestSubmit())

  const onMinutesChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 2)
    setMinutesText(digits)
  }

  // The task field grows with what you type, like filling in a blank.
  const shown = task || 'the essay'
  const taskWidth = Math.max(3.5, Math.min(12, shown.length * 0.42 + 0.8))

  const recentTasks = [
    ...new Set(stats.recent.map((s) => s.task).filter(Boolean)),
  ].filter((t) => t !== task)

  return (
    <form ref={formRef} className={styles.form} onSubmit={onSubmit}>
      <p className={styles.madlib}>
        {OPENERS[partOfDay]} I&rsquo;m working on{' '}
        <label className="sr-only" htmlFor="task">
          What are you working on?
        </label>
        <input
          id="task"
          className={styles.blank}
          style={{ '--w': `${taskWidth}em` } as React.CSSProperties}
          value={task}
          onChange={(e) => setTask(e.target.value)}
          maxLength={42}
          placeholder="the essay"
          autoComplete="off"
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          data-gramm="false"
          data-enable-grammarly="false"
          autoFocus
        />{' '}
        for{' '}
        <label className="sr-only" htmlFor="minutes">
          Minutes
        </label>
        <input
          id="minutes"
          className={cx(styles.blank, styles.minutes)}
          value={minutesText}
          onChange={(e) => onMinutesChange(e.target.value)}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!isValid}
        />
        &nbsp;min.
      </p>

      <div className={styles.presets} role="group" aria-label="Session length">
        {PRESETS.map((m) => (
          <button
            key={m}
            type="button"
            className={styles.chip}
            aria-pressed={minutes === m}
            onClick={() => setMinutesText(`${m}`)}
          >
            {m} min
          </button>
        ))}
      </div>

      <Button
        variant="hero"
        disabled={!isValid}
        ga={{ category: 'Session', action: 'startSession' }}
      >
        <BulbIcon />
        Light it up
      </Button>

      <p className={pomoStyles.hint}>
        <span className={styles.explain}>
          While you focus, a tower in the city fills with light, floor by floor.
          Finish and it shines all night.{' '}
        </span>
        <b>
          {stats.todayCount
            ? `${stats.todayCount} session${stats.todayCount === 1 ? '' : 's'} today, ${stats.todayMinutes} min.`
            : `First session this ${partOfDay === 'night' ? 'evening' : partOfDay}.`}
          {stats.streak > 1 && ` ${stats.streak} day streak.`}
        </b>
      </p>

      {recentTasks.length > 0 && (
        <div className={styles.recent}>
          <span>Pick up again:</span>
          {recentTasks.map((t) => (
            <button
              key={t}
              type="button"
              className={styles.recentTask}
              onClick={() => setTask(t)}
            >
              {t}
            </button>
          ))}
        </div>
      )}
    </form>
  )
}

export { Form }
