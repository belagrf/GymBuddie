<script setup lang="ts">
import { focusById, focusScreen } from '@/composables/focus'
import { useTransientMessage } from '@/composables/useTransientMessage'
import { formatDuration } from '@/domain/format'
import { useRestTimerStore } from '@/stores/restTimerStore'
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const restTimer = useRestTimerStore()
const {
  message: announcement,
  show: announce,
  clear: clearAnnouncement,
} = useTransientMessage(10_000)
const bar = ref<HTMLElement | null>(null)

const visible = computed(() => restTimer.running || restTimer.finishedAt !== null)

// Everything else at the bottom of the screen (set logger, messages, page end) makes room for the
// bar through --timer-height; its height depends on text size and safe area, so it is measured.
let resizeObserver: ResizeObserver | null = null

function publishHeight() {
  const height = bar.value?.offsetHeight ?? 0
  document.documentElement.style.setProperty('--timer-height', `${height}px`)
}

watch(
  bar,
  (element) => {
    resizeObserver?.disconnect()
    resizeObserver = null
    publishHeight()
    if (!element || typeof ResizeObserver === 'undefined') return
    resizeObserver = new ResizeObserver(publishHeight)
    resizeObserver.observe(element)
  },
  { flush: 'post' },
)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  document.documentElement.style.removeProperty('--timer-height')
})

function spokenDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return [minutes ? `${minutes} Min.` : '', rest ? `${rest} Sek.` : ''].filter(Boolean).join(' ')
}

function focusIsInside() {
  return Boolean(bar.value?.contains(document.activeElement))
}

// Announce only the start and the end; role="timer" keeps the countdown itself silent.
watch(
  () => restTimer.endsAt,
  (endsAt, previous) => {
    if (endsAt === null || previous !== null) return
    announce(`Pause läuft: ${spokenDuration(restTimer.remainingSeconds)}`)
  },
)

// These run before the DOM changes, so they can tell whether focus was inside the bar.
watch(
  () => restTimer.running,
  (running, wasRunning) => {
    if (running || !wasRunning) return
    const hadFocus = focusIsInside()
    if (restTimer.finishedAt !== null) {
      announce('Pause vorbei, nächster Satz!')
      if (hadFocus) void focusById('rest-timer-close')
    } else {
      clearAnnouncement()
    }
  },
  { flush: 'pre' },
)

watch(
  visible,
  (isVisible, wasVisible) => {
    if (isVisible || !wasVisible || !focusIsInside()) return
    // Back to logging sets, without scrolling away from what is being read.
    void focusScreen('save-set', 'screen-title')
  },
  { flush: 'pre' },
)
</script>

<template>
  <div>
    <p class="sr-only" aria-live="polite">{{ announcement }}</p>
    <section
      v-if="visible"
      ref="bar"
      class="on-rubber fixed inset-x-0 bottom-0 z-40 border-t border-line-strong pb-[env(safe-area-inset-bottom)]"
      aria-label="Pausentimer"
    >
      <!-- The bar drains along its top edge, readable from a distance. -->
      <div v-if="restTimer.running" class="h-1 bg-line" aria-hidden="true">
        <div
          class="h-full bg-accent-fg"
          :style="{ width: `${100 - Math.round(restTimer.progress * 100)}%` }"
        />
      </div>
      <div class="screen flex min-h-16 flex-wrap items-center gap-x-2 gap-y-1 py-2">
        <template v-if="restTimer.running">
          <p class="flex flex-1 items-baseline gap-2">
            <span class="hidden text-fg-muted min-[22.5rem]:inline">Pause</span>
            <span
              class="font-display text-4xl leading-none font-semibold tabular-nums"
              role="timer"
              :aria-label="`Verbleibende Pause: ${spokenDuration(restTimer.remainingSeconds)}`"
            >
              {{ formatDuration(restTimer.remainingSeconds) }}
            </span>
          </p>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="btn btn-secondary px-3 tabular-nums"
              aria-label="Pause um 15 Sekunden verkürzen"
              @click="restTimer.adjust(-15)"
            >
              −15
            </button>
            <button
              type="button"
              class="btn btn-secondary px-3 tabular-nums"
              aria-label="Pause um 30 Sekunden verlängern"
              @click="restTimer.adjust(30)"
            >
              +30
            </button>
            <button type="button" class="btn btn-secondary px-3" @click="restTimer.stop()">
              Stopp
            </button>
          </div>
        </template>
        <template v-else>
          <p class="min-w-0 flex-1 text-lg font-semibold text-success-fg">
            Pause vorbei, nächster Satz!
          </p>
          <button
            id="rest-timer-close"
            type="button"
            class="btn btn-secondary"
            @click="restTimer.dismissFinished()"
          >
            Schließen
          </button>
        </template>
      </div>
    </section>
  </div>
</template>
