const NETWORK_FAILED = 'norte:network-failed'

/** Something couldn't reach the server; ConnectivityProvider checks whether we're offline. */
export function reportNetworkFailure() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(NETWORK_FAILED))
}

export function onNetworkFailure(listener: () => void) {
  window.addEventListener(NETWORK_FAILED, listener)
  return () => window.removeEventListener(NETWORK_FAILED, listener)
}
