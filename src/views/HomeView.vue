<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import BackupReminder from '@/components/BackupReminder.vue'
import CategoryBand from '@/components/CategoryBand.vue'
import CategoryForm from '@/components/CategoryForm.vue'
import StorageNotice from '@/components/StorageNotice.vue'
import WeekStrip from '@/components/WeekStrip.vue'
import { focusById } from '@/composables/focus'
import { useDocumentTitle } from '@/composables/useDocumentTitle'
import { useOpenCategory } from '@/composables/useOpenCategory'
import { useToday } from '@/composables/useToday'
import { weekOverview } from '@/domain/overview'
import { useGymStore } from '@/stores/gymStore'
import { useUiStore } from '@/stores/uiStore'
import { computed, ref } from 'vue'

const gymStore = useGymStore()
const uiStore = useUiStore()
const today = useToday()
const openCategory = useOpenCategory()

const addingCategory = ref(false)
/** The category created last; it opens with the exercise form. */
const newCategoryId = ref<string | null>(null)

const week = computed(() => weekOverview(gymStore.categories, today.value))
const headline = computed(() => {
  if (gymStore.categories.length === 0) return 'GymBuddie'
  const days = week.value.filter(({ category }) => category).length
  if (days === 0) return 'Diese Woche noch kein Training'
  return `${days} ${days === 1 ? 'Training' : 'Trainings'} diese Woche`
})

useDocumentTitle(() => '')

function toggle(categoryId: string) {
  uiStore.openCategoryId = openCategory.value?.id === categoryId ? null : categoryId
}

function addCategory(name: string) {
  const result = gymStore.addCategory(name)
  if (!result.ok) return result.error
  newCategoryId.value = result.id ?? null
  uiStore.openCategoryId = newCategoryId.value
  addingCategory.value = false
  return ''
}

function closeCategoryForm() {
  addingCategory.value = false
  void focusById('add-category')
}
</script>

<template>
  <div class="flex flex-1 flex-col pt-[max(1rem,env(safe-area-inset-top))]">
    <header class="screen flex max-w-2xl flex-wrap items-start justify-between gap-x-4">
      <h1
        id="screen-title"
        class="display min-w-0 flex-[1_1_9rem] pt-1 text-3xl text-balance"
        tabindex="-1"
      >
        {{ headline }}
      </h1>
      <RouterLink
        :to="{ name: 'settings' }"
        class="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface hover:bg-surface-hover"
        aria-label="Einstellungen"
      >
        <AppIcon name="sliders" class="size-6" />
      </RouterLink>
    </header>

    <div class="screen max-w-2xl">
      <StorageNotice />
      <BackupReminder :today="today" />
    </div>

    <section
      v-if="gymStore.categories.length === 0"
      class="first-run on-day mt-6 flex flex-1 flex-col"
    >
      <div class="screen max-w-2xl pt-8 pb-10">
        <h2 class="display text-4xl hyphens-auto">Was trainierst du zuerst?</h2>
        <p class="mt-3 mb-7 max-w-md text-lg">
          Leg eine Kategorie für deinen ersten Trainingstag an, zum Beispiel Push, Beine oder
          Ganzkörper. Danach kommen die Übungen dazu.
        </p>
        <CategoryForm
          class="max-w-md"
          form-id="new-category"
          label="Name der ersten Kategorie"
          submit-label="Kategorie anlegen"
          :save="addCategory"
        />
        <p class="mt-8">
          Du hast schon ein Backup?
          <RouterLink :to="{ name: 'settings' }" class="font-bold underline underline-offset-4"
            >Backup importieren</RouterLink
          >
        </p>
      </div>
    </section>

    <template v-else>
      <WeekStrip class="mx-auto w-full max-w-2xl px-3 pt-5 pb-7" :days="week" />

      <div class="bands flex flex-1 flex-col">
        <CategoryBand
          v-for="category in gymStore.categories"
          :key="category.id"
          :category="category"
          :today="today"
          :open="category.id === openCategory?.id"
          :start-adding="category.id === newCategoryId"
          @toggle="toggle(category.id)"
        />

        <div class="plan-foot flex-1 bg-surface">
          <div class="screen pt-6 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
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
                class="btn flex-1 bg-page hover:bg-surface-hover"
                @click="addingCategory = true"
              >
                Neue Kategorie
              </button>
              <RouterLink :to="{ name: 'plan' }" class="btn flex-1 bg-page hover:bg-surface-hover">
                Plan bearbeiten
              </RouterLink>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.first-run {
  border-radius: 1.875rem 1.875rem 0 0;
  view-transition-name: day;
}

.plan-foot {
  position: relative;
  margin-top: -1.875rem;
  border-radius: 1.875rem 1.875rem 0 0;
}

/* The stack fills a phone from edge to edge; on wider screens it keeps a readable width. */
.bands {
  width: 100%;
  max-width: 42rem;
  margin-inline: auto;
}
</style>
