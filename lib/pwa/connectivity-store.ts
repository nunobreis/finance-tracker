/** Connection state for this page load. Lives outside React so handlers read it at tap time. */
export type Connectivity = {
  offline: boolean
  /** When the data on screen was fetched. */
  dataTime: Date | null
}

export const INITIAL: Connectivity = { offline: false, dataTime: null }

let state = INITIAL
const listeners = new Set<() => void>()

export const getConnectivity = () => state
export const isOffline = () => state.offline

export function setConnectivity(next: Partial<Connectivity>) {
  state = { ...state, ...next }
  listeners.forEach(listener => listener())
}

export function subscribeConnectivity(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
