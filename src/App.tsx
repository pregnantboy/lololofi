import { City } from 'components/City'
import { Lofi } from 'components/Lofi'
import { Pomo } from 'components/Pomo'
import { Toast } from 'components/Toast'
import { TopBar } from 'components/TopBar'
import { AppContextProvider } from 'contexts/App.context'
import { CityContextProvider } from 'contexts/City.context'
import { LofiContextProvider } from 'contexts/Lofi.context'
import { PomoContextProvider } from 'contexts/Pomo.context'

import styles from './App.module.scss'

function App() {
  return (
    <AppContextProvider>
      <PomoContextProvider>
        <LofiContextProvider>
          <CityContextProvider>
            <div className={styles.container}>
              <City />
              <TopBar />
              <Pomo />
              <Toast />
              <Lofi />
            </div>
          </CityContextProvider>
        </LofiContextProvider>
      </PomoContextProvider>
    </AppContextProvider>
  )
}

export default App
