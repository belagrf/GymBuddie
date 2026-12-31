import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref, watch } from 'vue'

import { useSettingsStore } from '@/stores/settingsStore'

export const REST_TIMER_KEY = 'gymbuddie:rest-timer:v1'

const TICK_MS = 250
const FINISHED_NOTICE_MS = 15_000
/** How close to its end a timer removed by another tab counts as finished rather than stopped. */
const FINISH_TOLERANCE_MS = 1_000
const SIGNAL_MS = 1_000
const MIN_SECONDS = 5
const MAX_SECONDS = 15 * 60

type AudioContextConstructor = typeof AudioContext

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

/**
 * The rest timer between sets. It counts down to a timestamp rather than counting ticks, so it
 * stays right when the browser throttles timers in the background, and it survives a reload.
 */
export const useRestTimerStore = defineStore('restTimer', () => {
  const settingsStore = useSettingsStore()

  const endsAt = ref<number | null>(null)
  const totalMs = ref(0)
  const finishedAt = ref<number | null>(null)
  const now = ref(Date.now())

  let interval: ReturnType<typeof setInterval> | undefined
  let finishedTimeout: ReturnType<typeof setTimeout> | undefined
  let wakeLock: WakeLockSentinel | null = null
  let wakeLockPending = false
  let gestureListener: (() => void) | null = null
  let audio: AudioContext | null = null
  let audioTimeout: ReturnType<typeof setTimeout> | undefined
  // The tab that started the rest also signals its end while hidden; other tabs only when visible.
  let startedHere = false

  const running = computed(() => endsAt.value !== null)
  const remainingMs = computed(() =>
    endsAt.value === null ? 0 : Math.max(0, endsAt.value - now.value),
  )
  const remainingSeconds = computed(() => Math.ceil(remainingMs.value / 1000))
  const progress = computed(() =>
    totalMs.value > 0 ? Math.min(1, 1 - remainingMs.value / totalMs.value) : 0,
  )

  function persist() {
    try {
      if (endsAt.value === null) storage()?.removeItem(REST_TIMER_KEY)
      else
        storage()?.setItem(
          REST_TIMER_KEY,
          JSON.stringify({ endsAt: endsAt.value, totalMs: totalMs.value }),
        )
    } catch {
      // The timer still runs for this page.
    }
  }

  async function requestWakeLock() {
    if (!settingsStore.settings.keepAwake || wakeLock || wakeLockPending) return
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return
    if (document.visibilityState !== 'visible') return
    wakeLockPending = true
    try {
      const sentinel = await navigator.wakeLock.request('screen')
      // The rest may have ended, or keepAwake switched off, while the request was pending.
      if (endsAt.value === null || !settingsStore.settings.keepAwake) {
        void sentinel.release().catch(() => undefined)
        return
      }
      wakeLock = sentinel
      sentinel.addEventListener('release', () => {
        if (wakeLock === sentinel) wakeLock = null
      })
    } catch {
      // Denied (e.g. battery saver); the timer works without it.
    } finally {
      wakeLockPending = false
    }
  }

  function releaseWakeLock() {
    void wakeLock?.release().catch(() => undefined)
    wakeLock = null
  }

  /**
   * A timer resumed after a reload has no user gesture behind it, so audio and vibration are not
   * allowed yet. The next tap or key press anywhere unlocks them for the end signal.
   */
  function primeOnNextGesture() {
    if (typeof window === 'undefined') return
    removeGestureListeners()
    gestureListener = () => {
      removeGestureListeners()
      primeAudio()
    }
    window.addEventListener('pointerdown', gestureListener, { once: true })
    window.addEventListener('keydown', gestureListener, { once: true })
  }

  function removeGestureListeners() {
    if (!gestureListener) return
    window.removeEventListener('pointerdown', gestureListener)
    window.removeEventListener('keydown', gestureListener)
    gestureListener = null
  }

  /** Creates or wakes the audio context while we are inside the user's tap. */
  function primeAudio() {
    if (!settingsStore.settings.restAlert || typeof window === 'undefined') return
    const AudioContextClass: AudioContextConstructor | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext
    if (!AudioContextClass) return
    if (audioTimeout !== undefined) clearTimeout(audioTimeout)
    audioTimeout = undefined
    try {
      audio ??= new AudioContextClass()
      void audio.resume().catch(() => undefined)
    } catch {
      audio = null
    }
  }

  /** A running audio context keeps the audio hardware awake, so it only runs during a rest. */
  function restAudio(afterMs = 0) {
    if (audioTimeout !== undefined) clearTimeout(audioTimeout)
    audioTimeout = setTimeout(() => {
      audioTimeout = undefined
      void audio?.suspend?.().catch(() => undefined)
    }, afterMs)
  }

  function signalEnd() {
    if (!settingsStore.settings.restAlert) return
    if (document.visibilityState !== 'visible' && !startedHere) return
    try {
      navigator.vibrate?.([200, 100, 200])
    } catch {
      // Vibration is not available everywhere (iOS has none).
    }
    if (!audio) return
    try {
      // Three short, soft beeps.
      const start = audio.currentTime + 0.05
      for (let beep = 0; beep < 3; beep += 1) {
        const oscillator = audio.createOscillator()
        const gain = audio.createGain()
        const at = start + beep * 0.25
        oscillator.frequency.value = 880
        gain.gain.setValueAtTime(0.0001, at)
        gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.15)
        oscillator.connect(gain).connect(audio.destination)
        oscillator.start(at)
        oscillator.stop(at + 0.16)
      }
    } catch {
      // Sound is a bonus; vibration and the visible notice remain.
    }
  }

  function stopTicking() {
    if (interval !== undefined) clearInterval(interval)
    interval = undefined
  }

  function tick() {
    now.value = Date.now()
    if (endsAt.value !== null && now.value >= endsAt.value) finish()
  }

  function startTicking() {
    stopTicking()
    tick()
    interval = setInterval(tick, TICK_MS)
  }

  function finish() {
    endsAt.value = null
    totalMs.value = 0
    stopTicking()
    persist()
    releaseWakeLock()
    removeGestureListeners()
    signalEnd()
    restAudio(SIGNAL_MS)
    startedHere = false
    finishedAt.value = Date.now()
    // Nobody sees the notice while the app is in the background; it waits for the return.
    if (document.visibilityState === 'visible') hideFinishedLater()
  }

  function hideFinishedLater() {
    cancelFinishedTimeout()
    finishedTimeout = setTimeout(dismissFinished, FINISHED_NOTICE_MS)
  }

  function cancelFinishedTimeout() {
    if (finishedTimeout !== undefined) clearTimeout(finishedTimeout)
    finishedTimeout = undefined
  }

  function start(seconds = settingsStore.settings.restSeconds) {
    const clamped = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(seconds)))
    primeAudio()
    startedHere = true
    dismissFinished()
    totalMs.value = clamped * 1000
    endsAt.value = Date.now() + totalMs.value
    persist()
    startTicking()
    void requestWakeLock()
  }

  function adjust(seconds: number) {
    if (endsAt.value === null) return
    const remaining = Math.max(0, endsAt.value - Date.now()) / 1000 + seconds
    if (remaining <= 0) {
      finish()
      return
    }
    const clamped = Math.min(MAX_SECONDS, remaining)
    endsAt.value = Date.now() + clamped * 1000
    totalMs.value = Math.max(totalMs.value, clamped * 1000)
    persist()
    tick()
  }

  function stop({ silentlyFromOtherTab = false } = {}) {
    endsAt.value = null
    totalMs.value = 0
    startedHere = false
    dismissFinished()
    stopTicking()
    restAudio()
    if (!silentlyFromOtherTab) persist()
    releaseWakeLock()
    removeGestureListeners()
  }

  function adopt(savedEnd: number, savedTotal: number) {
    endsAt.value = savedEnd
    totalMs.value = savedTotal
    startedHere = false
    dismissFinished()
    startTicking()
    void requestWakeLock()
    primeOnNextGesture()
  }

  function readSaved(raw: string | null): { endsAt: number; totalMs: number } | null {
    try {
      const saved: unknown = JSON.parse(raw ?? 'null')
      if (typeof saved !== 'object' || saved === null) return null
      const { endsAt: savedEnd, totalMs: savedTotal } = saved as Record<string, unknown>
      if (
        typeof savedEnd === 'number' &&
        typeof savedTotal === 'number' &&
        savedEnd > Date.now() &&
        savedEnd - Date.now() <= MAX_SECONDS * 1000
      ) {
        return { endsAt: savedEnd, totalMs: savedTotal }
      }
    } catch {
      // Unreadable: treated as no timer.
    }
    return null
  }

  function dismissFinished() {
    cancelFinishedTimeout()
    finishedAt.value = null
  }

  // Resume a timer that was running before a reload; one that ended meanwhile is dropped.
  const resumed = readSaved(storage()?.getItem(REST_TIMER_KEY) ?? null)
  if (resumed) adopt(resumed.endsAt, resumed.totalMs)
  else {
    try {
      storage()?.removeItem(REST_TIMER_KEY)
    } catch {
      // Nothing to clean up.
    }
  }

  // Switching "Bildschirm anlassen" off mid-rest releases the lock right away, and vice versa.
  watch(
    () => settingsStore.settings.keepAwake,
    (keepAwake) => {
      if (!keepAwake) releaseWakeLock()
      else if (endsAt.value !== null) void requestWakeLock()
    },
  )

  if (typeof document !== 'undefined') {
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return
      if (finishedAt.value !== null) hideFinishedLater()
      if (endsAt.value === null) return
      tick()
      // The browser releases wake locks when the page is hidden; take it again.
      if (endsAt.value !== null) void requestWakeLock()
    }
    // Keep tabs in step: a rest started or stopped in another tab applies here too.
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== REST_TIMER_KEY && event.key !== null) return
      const saved = readSaved(event.key === null ? null : event.newValue)
      if (saved) adopt(saved.endsAt, saved.totalMs)
      else if (endsAt.value !== null) {
        // Another tab reached the end a moment earlier: this one finishes as well.
        if (endsAt.value - Date.now() <= FINISH_TOLERANCE_MS) finish()
        else stop({ silentlyFromOtherTab: true })
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('storage', handleStorage)
    onScopeDispose(() => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('storage', handleStorage)
      removeGestureListeners()
      stopTicking()
      cancelFinishedTimeout()
      if (audioTimeout !== undefined) clearTimeout(audioTimeout)
      releaseWakeLock()
      void audio?.close().catch(() => undefined)
    })
  }

  return {
    endsAt,
    finishedAt,
    running,
    remainingMs,
    remainingSeconds,
    progress,
    start,
    adjust,
    stop,
    dismissFinished,
  }
})
