export interface Scene {
  name: string
  /** Night sky, top to horizon. */
  sky: [string, string, string]
  /** The same sky just before sunrise, used during breaks. */
  dawn: [string, string, string]
  far: string
  mid: string
  near: string
  edge: string
  off: string
  lit: string[]
  moon: string
  ground: string
  cloud: string
  weather: 'rain' | 'snow'
}

export const SCENES: Scene[] = [
  {
    name: 'Rainy night',
    sky: ['#07061a', '#1d1640', '#4a2a5e'],
    dawn: ['#1b1a46', '#6b4a86', '#f29a7a'],
    far: '#1c1636',
    mid: '#120e28',
    near: '#0a0818',
    edge: '#3a3266',
    off: '#1a1533',
    lit: ['#b9a27c', '#8aa9c9', '#c7b48c', '#6d8fb8'],
    moon: '#f6efd8',
    ground: '#08070f',
    cloud: '#2b2350',
    weather: 'rain',
  },
  {
    name: 'Neon dusk',
    sky: ['#120624', '#3c0f4a', '#c2386b'],
    dawn: ['#24104a', '#8a3a7a', '#ffb36b'],
    far: '#2a0f3e',
    mid: '#1b0a2c',
    near: '#10061c',
    edge: '#6a2a7a',
    off: '#24103a',
    lit: ['#c27ab0', '#5fb6c4', '#b99a6a', '#c26a8c'],
    moon: '#ffe6f2',
    ground: '#0b0414',
    cloud: '#4a1a5a',
    weather: 'rain',
  },
  {
    name: 'Snow city',
    sky: ['#0a1426', '#1d3456', '#5d7ea6'],
    dawn: ['#1d3456', '#7b97c2', '#ffd9c2'],
    far: '#1b2a44',
    mid: '#122036',
    near: '#0b1526',
    edge: '#4a6a96',
    off: '#17263e',
    lit: ['#c9b590', '#a9bccf', '#d6cdb4', '#86a7c4'],
    moon: '#f2f6ff',
    ground: '#c9d6ea',
    cloud: '#3a5276',
    weather: 'snow',
  },
]
