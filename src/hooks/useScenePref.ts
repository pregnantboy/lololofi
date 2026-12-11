import { useLocalStorage } from 'react-use'

import { SCENES } from 'components/City/scenes'

const SCENE_STORAGE_KEY = 'LOLOLOFI_SCENE'

export function useScenePref() {
  const [value, setValue] = useLocalStorage<number>(SCENE_STORAGE_KEY, 0)
  // Anything unexpected in storage falls back to the first scene.
  const scene =
    typeof value === 'number' && value >= 0 && value < SCENES.length ? value : 0
  return {
    scene,
    nextScene: () => setValue((scene + 1) % SCENES.length),
  }
}
