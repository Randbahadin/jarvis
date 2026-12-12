"use client"

import { useMemo, useSyncExternalStore } from "react"
import { EMPTY_MEMORY_RAW, MEMORY_KEY, memoryFrom, saveMemory, storedRaw, type Memory } from "@/lib/memory"

const EVENT = "jarvis-memory"
let cached = ""

function getSnapshot() {
  if (!cached) cached = storedRaw()
  return cached
}

function subscribe(onChange: () => void) {
  const onLocal = () => onChange()
  const onStorage = (event: StorageEvent) => {
    if (event.key !== MEMORY_KEY) return
    cached = event.newValue ?? EMPTY_MEMORY_RAW
    onChange()
  }
  window.addEventListener(EVENT, onLocal)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(EVENT, onLocal)
    window.removeEventListener("storage", onStorage)
  }
}

export function readMemory() {
  return memoryFrom(getSnapshot())
}

export function updateMemory(updater: (current: Memory) => Memory) {
  const current = readMemory()
  const next = updater(current)
  if (next === current) return
  cached = JSON.stringify(next)
  saveMemory(next)
  window.dispatchEvent(new Event(EVENT))
}

export function useLabMemory() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_MEMORY_RAW)
  return useMemo(() => memoryFrom(raw), [raw])
}

let clock = 0

function getClock() {
  if (clock === 0) clock = Date.now()
  return clock
}

function subscribeClock(onChange: () => void) {
  const id = window.setInterval(() => {
    clock = Date.now()
    onChange()
  }, 5000)
  return () => window.clearInterval(id)
}

export function useClock() {
  return useSyncExternalStore(subscribeClock, getClock, () => 0)
}

export function useCanHear(supported: () => boolean) {
  return useSyncExternalStore(
    () => () => {},
    () => supported(),
    () => true,
  )
}
