<script setup lang="ts">
import BackupReminder from '@/components/BackupReminder.vue'
import CategoryForm from '@/components/CategoryForm.vue'
import CategorySection from '@/components/CategorySection.vue'
import StorageNotice from '@/components/StorageNotice.vue'
import { focusById } from '@/composables/focus'
import { useToday } from '@/composables/useToday'
import { useGymStore } from '@/stores/gymStore'
import { useUiStore } from '@/stores/uiStore'
import { computed, onMounted, ref, watch } from 'vue'

const gymStore = useGymStore()
const uiStore = useUiStore()
const today = useToday()

const addingCategory = ref(false)
/** The category created last; its section opens with the exercise form. */
const newCategoryId = ref<string | null>(null)

const todaySummary = computed(() => {
  let sets = 0
  let exercises = 0
  for (const category of gymStore.categories) {
    for (const { history } of category.exercises) {
      const count = history.find((session) => session.date === today.value)?.sets.length ?? 0
      sets += count
      if (count > 0) exercises += 1
    }
  }
  if (sets === 0) return ''
  return `Heute ${sets} ${sets === 1 ? 'Satz' : 'Sätze'} in ${exercises} ${exercises === 1 ? 'Übung' : 'Übungen'}`
})

// Forget view state of deleted categories.
watch(
  () => gymStore.categories.map((category) => category.id),
  (ids) => {
    // Data hidden by a load error or a write block is not "deleted": keep its view state.
    if (gymStore.writeBlock !== null || gymStore.persistenceStatus === 'error') return
    uiStore.prune(new Set(ids))
  },
  { immediate: true },
)

onMounted(() => {
  document.title = 'GymBuddie'
})

function addCategory(name: string) {
  const result = gymStore.addCategory(name)
  if (!result.ok) return result.error
  newCategoryId.value = result.id ?? null
  addingCategory.value = false
  return ''
}

function closeCategoryForm() {
  addingCategory.value = false
  void focusById('add-category')
}
</script>

<template>
  <div class="screen pt-[max(0.5rem,env(safe-area-inset-top))]">
    <header class="flex min-h-14 flex-wrap items-center justify-between gap-x-4">
      <h1 id="screen-title" class="text-lg font-semibold" tabindex="-1">GymBuddie</h1>
      <RouterLink :to="{ name: 'settings' }" class="btn btn-quiet -mr-4">Einstellungen</RouterLink>
    </header>

    <StorageNotice />
    <BackupReminder :today="today" />
    <p v-if="todaySummary" class="text-lg font-semibold text-success-fg">{{ todaySummary }}</p>

    <section v-if="gymStore.categories.length === 0" class="max-w-md pt-6">
      <h2 class="font-display text-4xl font-semibold">Stell deinen Trainingsplan zusammen</h2>
      <p class="mt-2 mb-5 text-lg text-fg-muted">
        Eine Kategorie bündelt die Übungen eines Trainingstags, zum Beispiel Push, Beine oder
        Ganzkörper.
      </p>
      <CategoryForm
        form-id="new-category"
        label="Name der ersten Kategorie"
        submit-label="Kategorie anlegen"
        :save="addCategory"
      />
      <p class="mt-6 text-fg-muted">
        Du hast schon ein Backup?
        <RouterLink
          :to="{ name: 'settings' }"
          class="font-semibold text-accent-fg underline underline-offset-4"
          >Backup importieren</RouterLink
        >
      </p>
    </section>

    <template v-else>
      <div class="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-12">
        <CategorySection
          v-for="category in gymStore.categories"
          :key="category.id"
          :category="category"
          :today="today"
          :start-adding="category.id === newCategoryId"
        />
      </div>

      <div class="mt-10 max-w-md">
        <CategoryForm
          v-if="addingCategory"
          form-id="new-category"
          label="Name der neuen Kategorie"
          submit-label="Kategorie anlegen"
          cancelable
          focus-on-open
          :save="addCategory"
          @cancel="closeCategoryForm"
        />
        <div v-else class="flex flex-wrap gap-2">
          <button
            id="add-category"
            type="button"
            class="btn btn-secondary"
            @click="addingCategory = true"
          >
            Neue Kategorie
          </button>
          <RouterLink :to="{ name: 'plan' }" class="btn btn-secondary">Plan bearbeiten</RouterLink>
        </div>
      </div>
    </template>
  </div>
</template>
