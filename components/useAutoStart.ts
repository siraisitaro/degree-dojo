'use client'

import { useEffect, useRef } from 'react'

/** 一覧から来たときはすぐ始める。直接開いたときは、音を出す許可のためにタップが要る */
export function useAutoStart(begin: () => void) {
  const started = useRef(false)
  useEffect(() => {
    if (started.current || !navigator.userActivation?.hasBeenActive) return
    started.current = true
    begin()
  }, [begin])
}
