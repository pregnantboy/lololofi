import { useContext, useMemo } from 'react'

import { PomoContext } from 'contexts/Pomo.context'

import { Break } from './Break'
import { Breathe } from './Breathe'
import { Complete } from './Complete'
import { Form } from './Form'
import { Timer } from './Timer'

import styles from './Pomo.module.scss'

/** The words float in the sky above the city; each state fades in fresh. */
const Pomo = () => {
  const { state } = useContext(PomoContext)

  const component = useMemo(() => {
    switch (state) {
      case 'READY':
        return <Form />
      case 'STARTING':
        return <Breathe />
      case 'STARTED':
        return <Timer />
      case 'COMPLETED':
        return <Complete />
      case 'BREAK':
        return <Break />
      default:
        return null
    }
  }, [state])

  return (
    <div className={styles.stage}>
      <div key={state} className={styles.screen}>
        {component}
      </div>
    </div>
  )
}

export { Pomo }
