import { Client } from "@colyseus/sdk";

const endpoint = process.env.GAME_SERVER_URL ?? "ws://localhost:2567";
const room = await new Client(endpoint).joinOrCreate("lobby");
const welcome = await new Promise<unknown>((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("timeout chờ welcome")), 5000);
  room.onMessage("welcome", (message: unknown) => {
    clearTimeout(timer);
    resolve(message);
  });
});
console.log("SMOKE OK", JSON.stringify(welcome));
await room.leave();
process.exit(0);
