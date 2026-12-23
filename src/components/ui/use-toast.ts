"use client"

import { useSyncExternalStore } from "react"

export type ToastAction = { label: string; run: () => void }
type Message = { text: string; action?: ToastAction }

/** How long a delete can still be taken back. */
export const undoMs = 5000

// One shared message, so any component can raise a toast that the single <Toaster /> shows.
let message: Message | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(next: Message | null) {
  message = next
  listeners.forEach((listener) => listener())
}

export function toast(text: string, action?: ToastAction) {
  clearTimeout(timer)
  set({ text, action })
  timer = setTimeout(() => set(null), action ? undoMs : 3000)
}

export const dismissToast = () => set(null)

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useToast() {
  return { message: useSyncExternalStore(subscribe, () => message, () => null), toast }
}
