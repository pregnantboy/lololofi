import { useCallback, useContext, useEffect, useRef } from 'react'
import ReactGA from 'react-ga4'

import { Button, PauseIcon, PlayIcon, SkipIcon } from 'components/common'
import { CityContext } from 'contexts/City.context'
import { LONG_BREAK_MINUTES, PomoContext } from 'contexts/Pomo.context'
import { useCountdown, useNotification, useSpaceKey } from 'hooks'
import { formatClock } from 'utils/time'

import { Clock } from '../Clock'

import pomoStyles from '../Pomo.module.scss'

/** The sky slowly turns to dawn while you rest. */
export const Break = () => {
  const { remainingSecs, breakMinutes, dispatch } = useContext(PomoContext)
  const { engineRef } = useContext(CityContext)
  const { seconds, paused, togglePause, stop } = useCountdown(remainingSecs)
  const { displayNotification } = useNotification()

  // Guards against the completion effect firing twice before Break unmounts.
  const hasEnded = useRef(false)
  const isLongBreak = breakMinutes === LONG_BREAK_MINUTES

  const total = breakMinutes * 60
  useEffect(() => {
    engineRef.current?.setDawn(1 - seconds / total)
  }, [engineRef, seconds, total])

  useEffect(() => {
    document.title = `${formatClock(seconds)} · break`
  }, [seconds])
  useEffect(() => () => void (document.title = 'lololo.fi'), [])

  const onEnd = useCallback(
    (completed?: boolean) => {
      stop()
      ReactGA.event({
        category: 'Break',
        action: completed ? 'completeBreak' : 'skipBreak',
      })
      dispatch({ type: 'READY' })
    },
    [dispatch, stop]
  )

  useEffect(() => {
    if (seconds <= 0 && !hasEnded.current) {
      hasEnded.current = true
      onEnd(true)
      displayNotification({
        title: 'lololo.fi',
        body: 'Break is over. Ready for another?',
      })
    }
  }, [displayNotification, onEnd, seconds])

  const onPause = () => {
    ReactGA.event({ category: 'Break', action: 'pauseBreak' })
    togglePause()
  }
  useSpaceKey(onPause)

  return (
    <>
      <h2 className={pomoStyles.intent}>
        {isLongBreak
          ? 'Long break. Step outside if you can.'
          : 'Stretch. Sip some water.'}
      </h2>
      <Clock seconds={Math.max(0, seconds)} paused={paused} />
      <p className={pomoStyles.meta}>The sky is getting lighter</p>
      <div className={pomoStyles.controls}>
        <Button onClick={onPause}>
          {paused ? <PlayIcon /> : <PauseIcon />}
          {paused ? 'Resume' : 'Pause'}
        </Button>
        <Button onClick={() => onEnd(false)}>
          <SkipIcon />
          Back to work
        </Button>
      </div>
    </>
  )
}
