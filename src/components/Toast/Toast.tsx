import { useContext } from 'react'
import cx from 'classnames'

import { AppContext } from 'contexts/App.context'

import styles from './Toast.module.scss'

export const Toast = () => {
  const { toastMessage } = useContext(AppContext)
  return (
    <div
      className={cx(styles.toast, { [styles.on]: toastMessage })}
      role="status"
      aria-live="polite"
    >
      {toastMessage}
    </div>
  )
}
