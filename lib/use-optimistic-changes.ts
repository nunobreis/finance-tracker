'use client'

/*
 * Like React's useOptimistic, without holding back navigation.
 *
 * useOptimistic needs the server action to run inside an async transition, and
 * React won't commit any other transition, page changes included, until that one
 * finishes. On a slow connection the tab bar looks frozen while something saves.
 * Here the pending changes are ordinary state, and the action runs outside any
 * transition.
 */
import { startTransition, useCallback, useMemo, useRef, useState } from 'react'

/**
 * `add` applies a change on top of `base` and returns `done`. Call `done` once the
 * action settles: after a success the server's data already includes the change,
 * after a failure removing it is the rollback.
 */
export function useOptimisticChanges<S, C>(base: S, reducer: (state: S, change: C) => S) {
  const [changes, setChanges] = useState<Array<{ key: number; change: C }>>([])
  const nextKey = useRef(0)

  const add = useCallback((change: C) => {
    const key = ++nextKey.current
    setChanges(list => [...list, { key, change }])
    // In a transition, so it renders together with the refreshed server data and
    // the old value never shows in between
    return () => startTransition(() => setChanges(list => list.filter(c => c.key !== key)))
  }, [])

  const value = useMemo(() => changes.reduce((state, c) => reducer(state, c.change), base), [base, changes, reducer])

  return [value, add] as const
}
