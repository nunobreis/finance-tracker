export type OfflineGate = {
  offline: boolean
  /** True when offline, after telling the user why nothing happened. */
  blocked: () => boolean
  /** Wraps a handler so it only runs online. */
  run: <A extends unknown[]>(handler: (...args: A) => unknown) => (...args: A) => void
  /** For forms that use `action`: cancelling the submit stops the action too. */
  onSubmit: (event: { preventDefault: () => void }) => void
}

/** Stops changes that could only fail. `isOffline` is read at tap time, not render time. */
export function createOfflineGate(offline: boolean, isOffline: () => boolean, explain: () => void): OfflineGate {
  const blocked = () => {
    if (!isOffline()) return false
    explain()
    return true
  }
  return {
    offline,
    blocked,
    run: handler => (...args) => {
      if (!blocked()) handler(...args)
    },
    onSubmit: event => {
      if (blocked()) event.preventDefault()
    },
  }
}
