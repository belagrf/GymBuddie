import { START_LOCATION, createRouter, createWebHashHistory } from 'vue-router'

import { focusScreen } from '@/composables/focus'
import { animateScreens } from '@/router/transition'
import ExerciseView from '@/views/ExerciseView.vue'
import HomeView from '@/views/HomeView.vue'
import PlanView from '@/views/PlanView.vue'
import SettingsView from '@/views/SettingsView.vue'

const router = createRouter({
  // GitHub Pages only serves real files, so screens live behind the "#". Opening or reloading
  // any of them works without the service worker, too.
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/uebung/:exerciseId', name: 'exercise', component: ExerciseView, props: true },
    { path: '/plan', name: 'plan', component: PlanView },
    { path: '/einstellungen', name: 'settings', component: SettingsView },
    { path: '/:pathMatch(.*)*', redirect: { name: 'home' } },
  ],
  scrollBehavior: (_to, _from, savedPosition) => savedPosition ?? { top: 0 },
})

animateScreens(router)

router.afterEach((to, from) => {
  if (from === START_LOCATION) return
  // Screen readers and the keyboard continue at the new screen, or at the exercise just left.
  const returnTo =
    to.name === 'home' && from.name === 'exercise'
      ? [`exercise-link-${String(from.params.exerciseId)}`]
      : []
  void focusScreen(...returnTo, 'screen-title')
})

export default router
