import { ComponentPropsWithoutRef } from 'react'
import ReactGA from 'react-ga4'
import cx from 'classnames'

import styles from './Button.module.scss'

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  /** glass: frosted pill. primary: amber pill. hero: the big start button. */
  variant?: 'glass' | 'primary' | 'hero'
  ga?: {
    category: string
    action: string
    label?: string
  }
}

const Button = (props: ButtonProps) => {
  const {
    children,
    variant = 'glass',
    className,
    ga,
    onClick,
    ...otherProps
  } = props

  function onTrackedClick(e: React.MouseEvent<HTMLButtonElement>) {
    if (ga) {
      ReactGA.event(ga)
    }
    onClick?.(e)
  }

  return (
    <button
      {...otherProps}
      onClick={onTrackedClick}
      className={cx(styles.button, styles[variant], className)}
    >
      {children}
    </button>
  )
}
export { Button }
