import { useContext, useEffect, useRef, useState } from 'react'
import ReactGA from 'react-ga4'

import { Button, SkipIcon } from 'components/common'
import { PomoContext } from 'contexts/Pomo.context'
import { useSpaceKey } from 'hooks'

import pomoStyles from '../Pomo.module.scss'
import styles from './Breathe.module.scss'

const BREATHE_IN_DURATION = 5000

/** One slow breath before the clock starts. The moon swells and settles with it. */
export const Breathe = () => {
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const { dispatch } = useContext(PomoContext)
  const [isBreatheOut, setIsBreatheOut] = useState(false)

  const onNext = (skip?: boolean) => {
    ReactGA.event({
      category: 'Breathe',
      action: skip ? 'skipBreathe' : 'completeBreathe',
    })
    dispatch({ type: 'STARTED' })
  }
  const onNextRef = useRef(onNext)
  onNextRef.current = onNext

  useEffect(() => {
    timerRef.current = setTimeout(() => {
      setIsBreatheOut(true)
      timerRef.current = setTimeout(
        () => onNextRef.current(),
        BREATHE_IN_DURATION
      )
    }, BREATHE_IN_DURATION)
    return () => clearTimeout(timerRef.current)
  }, [])

  useSpaceKey(() => onNext(true))

  return (
    <>
      <h2 className={styles.breath} aria-live="polite">
        Breathe <em>{isBreatheOut ? 'out' : 'in'}</em>
      </h2>
      <p className={pomoStyles.meta}>Follow the moon</p>
      <div className={pomoStyles.controls}>
        <Button onClick={() => onNext(true)}>
          <SkipIcon />
          Skip to focus
        </Button>
      </div>
    </>
  )
}
