import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import transcribeHandler from "./api/transcribe.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "20mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/transcribe", transcribeHandler);

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "SnapNote" });
});

app.listen(PORT, () => {
  console.log(`SnapNote running at http://localhost:${PORT}`);
});