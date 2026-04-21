import "dotenv/config";

import { createServer } from "node:http";
import { Server } from "colyseus";

import { createApp } from "./app/create-app.js";
import { env } from "./config/env.js";
import { MatchRoom } from "./rooms/match-room.js";

const app = createApp();
const httpServer = createServer(app);
const gameServer = new Server({ server: httpServer });

gameServer.define("match", MatchRoom).filterBy(["roomCode"]);
gameServer.define("matchmaking", MatchRoom);

httpServer.listen(env.port, () => {
  console.log(`[server] CunningCard server listening on :${env.port}`);
});
