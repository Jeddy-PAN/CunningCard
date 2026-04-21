import { createRouter, createWebHistory } from "vue-router";

import GamePage from "../pages/GamePage.vue";
import LandingPage from "../pages/LandingPage.vue";
import RoomPage from "../pages/RoomPage.vue";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "landing",
      component: LandingPage,
    },
    {
      path: "/room/:roomCode?",
      name: "room",
      component: RoomPage,
    },
    {
      path: "/game/:matchId?",
      name: "game",
      component: GamePage,
    },
  ],
});
