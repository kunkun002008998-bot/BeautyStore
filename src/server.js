const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const path = require("path");
const config = require("./config");
const { getPool } = require("./db");

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: config.baseUrl, credentials: false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));

app.get("/api/health", async (req, res) => {
  try { await getPool(); res.json({ status: "ok", database: "connected" }); }
  catch (e) { res.status(503).json({ status: "error", database: "disconnected", message: e.message }); }
});
app.use("/api/products", require("./routes/products"));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api/payments", require("./routes/payments"));
app.use("/api/ai", require("./routes/ai"));
app.use(express.static(path.join(__dirname, "../public")));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "../public/index.html")));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: err.message || "Lỗi máy chủ." });
});
const PORT = 3001;
app.listen(PORT, () => console.log(`MakeupStore Beauty running: http://localhost:${PORT}`));
