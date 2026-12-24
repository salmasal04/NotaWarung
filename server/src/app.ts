import express from "express";
import { loadProductConfig } from "./config/loadConfig.js";

const app = express();
app.use(express.json());

const productConfig = loadProductConfig();

app.get("/api/config", (_req, res) => {
  res.json(productConfig);
});

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(
    `[NotaWarung] ${productConfig.produk} berjalan di http://localhost:${PORT}`
  );
});