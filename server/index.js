import express from "express";
import path from "node:path";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";
import admin from "./admin.js";
import { getCatalog } from "./github.js";
import { setupRooms } from "./rooms.js";

const dir = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(dir, "..", "dist");
const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "4mb" }));

app.get("/health", (_req, res) => res.send("ok"));
app.get("/api/cards", async (_req, res) => {
  try {
    res.json(await getCatalog());
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});
app.use("/api/admin", admin);

app.use(express.static(dist));
app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));

const http = createServer(app);
const io = new Server(http, { maxHttpBufferSize: 5e6 });
setupRooms(io);

const port = process.env.PORT || 3000;
http.listen(port, () => console.log(`Relíquia no ar na porta ${port}`));
