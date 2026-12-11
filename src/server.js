
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const session = require("express-session");
const path = require("path");

const config = require("./config");
const { getPool } = require("./db");

const app = express();

app.set("trust proxy", 1);

app.use(helmet({
    contentSecurityPolicy: false
}));

app.use(cors({
    origin: config.baseUrl,
    credentials: true
}));

app.use(express.json({
    limit: "1mb"
}));

app.use(express.urlencoded({
    extended: false
}));

// SESSION PHẢI ĐỨNG TRƯỚC CÁC API ROUTES
if (!process.env.SESSION_SECRET) {
    throw new Error("Thiếu SESSION_SECRET trong file .env");
}

app.use(session({
    name: "makeupstore.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// Kiểm tra kết nối SQL Server
app.get("/api/health", async (req, res) => {
    try {
        await getPool();

        res.json({
            success: true,
            status: "ok",
            database: "connected",
            session: Boolean(req.session)
        });

    } catch (error) {
        console.error(error);

        res.status(503).json({
            success: false,
            status: "error",
            database: "disconnected",
            message: error.message
        });
    }
});

// API ROUTES
app.use("/api/products", require("./routes/products"));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api/payments", require("./routes/payments"));
app.use("/api/ai", require("./routes/ai"));

// FRONTEND
app.use(express.static(path.join(__dirname, "../public")));

app.get("*", (req, res) => {
    res.sendFile(
        path.join(__dirname, "../public/index.html")
    );
});

// Xử lý lỗi
app.use((err, req, res, next) => {
    console.error("SERVER ERROR:", err);

    res.status(500).json({
        success: false,
        message: err.message || "Lỗi máy chủ."
    });
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
    console.log(
        `MakeupStore Beauty running: http://localhost:${PORT}`
    );
});
