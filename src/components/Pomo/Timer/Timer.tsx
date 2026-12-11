import { useCallback, useContext, useEffect, useRef } from 'react'
import ReactGA from 'react-ga4'
import { useBeforeUnload } from 'react-use'

import { Button, PauseIcon, PlayIcon, StopIcon } from 'components/common'
import { AppContext } from 'contexts/App.context'
import { CityContext } from 'contexts/City.context'
import { PomoContext, SESSIONS_BEFORE_LONG_BREAK } from 'contexts/Pomo.context'
import {
  useCountdown,
  useNotification,
  useSessionHistory,
  useSpaceKey,
} from 'hooks'
import { formatClock, numberWord } from 'utils/time'

import { Clock } from '../Clock'

import pomoStyles from '../Pomo.module.scss'

export const Timer = () => {
  const { remainingSecs, task, minutes, completedSessions, dispatch } =
    useContext(PomoContext)
  const { engineRef, progress } = useContext(CityContext)
  const { toast } = useContext(AppContext)
  const { seconds, paused, togglePause, stop } = useCountdown(remainingSecs)
  const { displayNotification } = useNotification()
  const { addSession } = useSessionHistory()
  useBeforeUnload(true, 'Do you want to quit?')

  // Guards against the completion effect firing twice before Timer unmounts.
  const hasCompleted = useRef(false)
  const towerNumber = progress.towers + 1

  useEffect(() => {
    engineRef.current?.beginTower()
  }, [engineRef])

  // Each passing second lights the tower a little higher.
  const total = minutes * 60
  useEffect(() => {
    engineRef.current?.setFocusProgress(1 - seconds / total)
  }, [engineRef, seconds, total])

  useEffect(() => {
    document.title = `${formatClock(seconds)} · lololo.fi`
  }, [seconds])
  useEffect(() => () => void (document.title = 'lololo.fi'), [])

  const onStop = useCallback(
    (completed?: boolean) => {
      stop()
      if (completed) {
        engineRef.current?.completeTower()
        dispatch({ type: 'COMPLETED' })
        return
      }
      const lit = engineRef.current?.endTowerEarly() ?? 0
      toast(
        lit
          ? `Tower ${numberWord(towerNumber)} keeps the ${lit} window${lit === 1 ? '' : 's'} you lit`
          : 'Session ended'
      )
      dispatch({ type: 'READY' })
    },
    [dispatch, engineRef, stop, toast, towerNumber]
  )

  useEffect(() => {
    if (seconds <= 0 && !hasCompleted.current) {
      hasCompleted.current = true
      addSession({ task, minutes, completedAt: Date.now() })
      onStop(true)
      ReactGA.event({
        category: 'Session',
        action: 'completeSession',
      })
      displayNotification({
        title: 'lololo.fi',
        body: 'Tower lit. Time for a break!',
      })
    }
  }, [addSession, displayNotification, minutes, onStop, seconds, task])

  const onPause = () => {
    ReactGA.event({ category: 'Session', action: 'pauseSession' })
    togglePause()
  }
  useSpaceKey(onPause)

  const fill = Math.round((engineRef.current?.towerFill() ?? 0) * 100)
  const sessionInCycle = (completedSessions % SESSIONS_BEFORE_LONG_BREAK) + 1

  return (
    <>
      <h2 className={pomoStyles.intent}>{task || 'Deep work'}</h2>
      <Clock seconds={Math.max(0, seconds)} paused={paused} />
      <p className={pomoStyles.meta}>
        Tower {numberWord(towerNumber)} is <i>{fill}%</i> lit · session{' '}
        {sessionInCycle} of {SESSIONS_BEFORE_LONG_BREAK}
      </p>
      <div className={pomoStyles.controls}>
        <Button onClick={onPause}>
          {paused ? <PlayIcon /> : <PauseIcon />}
          {paused ? 'Resume' : 'Pause'}
        </Button>
        <Button
          ga={{ category: 'Session', action: 'stopSession' }}
          onClick={() => onStop(false)}
        >
          <StopIcon />
          End session
        </Button>
      </div>
    </>
  )
}
