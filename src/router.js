import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import CatalogView from './views/CatalogView.vue'
import LessonsView from './views/LessonsView.vue'
import ReviewView from './views/ReviewView.vue'
import SwipeView from './views/SwipeView.vue'
import { titles } from './data.js'
const positions = new Map()
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {path:'/home',component:HomeView},
    {path:'/lessons/:id?',component:LessonsView},
    ...['words','patterns'].map(tab => ({
      path:'/'+tab+'/:id?', component:CatalogView, props:{tab}
    })),
    {path:'/review',component:ReviewView},
    {path:'/swipe',component:SwipeView},
    {path:'/:pathMatch(.*)*',redirect:'/home'}
  ],
  scrollBehavior(to,from,saved) {
    positions.set(from.fullPath,{top:window.scrollY})
    if (!saved && to.path.startsWith('/lessons') && from.path.startsWith('/lessons')) return false
    if (to.params.id && ['words','patterns'].includes(to.path.split('/')[1])) return false
    return saved || positions.get(to.fullPath) || {top:0}
  }
})
router.afterEach(to => { document.title=(titles[to.path.split('/')[1]] || 'Главная')+' · Английский Яны' })
export default router
