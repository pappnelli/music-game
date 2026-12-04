"use client"

import { useSyncExternalStore } from "react"

// One shared message, so any component can raise a toast that the single <Toaster /> shows.
let message: string | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(next: string | null) {
  message = next
  listeners.forEach((listener) => listener())
}

export function toast(text: string) {
  clearTimeout(timer)
  set(text)
  timer = setTimeout(() => set(null), 3000)
}

export const dismissToast = () => set(null)

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useToast() {
  return { message: useSyncExternalStore(subscribe, () => message, () => null), toast }
}
