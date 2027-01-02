<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000

const props = defineProps<{
  /** Holds messages back while the screen's own controls matter more. */
  paused?: boolean
}>()

const registrationError = ref('')
let serviceWorkerRegistration: ServiceWorkerRegistration | undefined
let updateTimer: number | undefined
let offlineReadyTimer: number | undefined

function checkForUpdate() {
  if (!serviceWorkerRegistration || !navigator.onLine) return
  // A failed check (flaky gym Wi-Fi) is harmless; the next interval or resume retries.
  serviceWorkerRegistration.update().catch(() => undefined)
}

function handleVisibilityChange() {
  if (document.visibilityState !== 'visible') return
  // Bring back an update the user postponed with "Später".
  if (serviceWorkerRegistration?.waiting) needRefresh.value = true
  checkForUpdate()
}

const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW({
  onRegisteredSW(_serviceWorkerUrl, registration) {
    if (!registration) return

    serviceWorkerRegistration = registration
    updateTimer = window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS)
    document.addEventListener('visibilitychange', handleVisibilityChange)
  },
  onRegisterError(error) {
    registrationError.value = error instanceof Error ? error.message : String(error)
  },
})

const isVisible = computed(
  () =>
    !props.paused && (offlineReady.value || needRefresh.value || Boolean(registrationError.value)),
)

watch([offlineReady, needRefresh, registrationError], ([isOfflineReady, refreshNeeded, error]) => {
  if (offlineReadyTimer !== undefined) {
    window.clearTimeout(offlineReadyTimer)
    offlineReadyTimer = undefined
  }

  if (isOfflineReady && !refreshNeeded && !error) {
    offlineReadyTimer = window.setTimeout(() => {
      offlineReady.value = false
      offlineReadyTimer = undefined
    }, 6_000)
  }
})

function dismiss() {
  offlineReady.value = false
  needRefresh.value = false
  registrationError.value = ''
}

onBeforeUnmount(() => {
  if (updateTimer !== undefined) window.clearInterval(updateTimer)
  if (offlineReadyTimer !== undefined) window.clearTimeout(offlineReadyTimer)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})
</script>

<template>
  <!-- The live region stays in the DOM so its messages are announced when they appear. -->
  <div
    class="pointer-events-none fixed inset-x-4 bottom-[calc(var(--timer-height)+env(safe-area-inset-bottom)+1rem)] z-50 mx-auto max-w-lg"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >
    <Transition name="pwa-message">
      <div
        v-if="isVisible"
        class="toast pointer-events-auto flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[1.75rem] bg-black py-4 pr-3 pl-5 text-white shadow-2xl"
      >
        <div class="min-w-0 flex-[1_1_10rem]">
          <p class="font-bold">
            <template v-if="needRefresh">Eine neue Version ist verfügbar.</template>
            <template v-else-if="offlineReady">GymBuddie ist jetzt offline verfügbar.</template>
            <template v-else>Der Offline-Modus konnte nicht aktiviert werden.</template>
          </p>
          <p v-if="registrationError" class="mt-1">
            Bitte lade die App mit einer aktiven Internetverbindung erneut.
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            v-if="needRefresh"
            type="button"
            class="btn bg-white text-black hover:bg-[#e3e3e9]"
            @click="updateServiceWorker(true)"
          >
            Jetzt aktualisieren
          </button>
          <button type="button" class="btn hover:bg-white/20" @click="dismiss">
            {{ needRefresh ? 'Später' : 'Schließen' }}
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.toast {
  --gb-focus: #fff;
}

:root.dark .toast {
  background: #2e2e35;
}

.pwa-message-enter-active,
.pwa-message-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.pwa-message-enter-from,
.pwa-message-leave-to {
  opacity: 0;
  transform: translateY(1rem);
}
</style>
