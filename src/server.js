"use strict";

require("dotenv").config();

const http = require("http");
const soap = require("soap");
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const session = require("express-session");
const path = require("path");

const { storeSoapService } = require("./soap/storeService");
const { createStoreWsdl } = require("./soap/store.wsdl");

const config = require("./config");
const { getPool } = require("./db");

const app = express();

/* =====================================================
   1. CẤU HÌNH CHUNG
===================================================== */

// server.js nằm trong src.
// public nằm ở thư mục gốc dự án.
const PUBLIC_DIR = path.resolve(__dirname, "../public");

const PORT = Number(
    process.env.PORT || config.port || 3001
);

const BASE_URL = String(
    config.baseUrl || `http://localhost:${PORT}`
).replace(/\/$/, "");

app.set("trust proxy", 1);

/* =====================================================
   2. SECURITY / CORS
===================================================== */

app.use(helmet({
    contentSecurityPolicy: false
}));

app.use(cors({
    origin: config.baseUrl,
    credentials: true
}));

/* =====================================================
   3. BODY PARSER
===================================================== */

app.use(express.json({
    limit: "1mb"
}));

app.use(express.urlencoded({
    extended: false
}));

/* =====================================================
   4. SESSION

   SESSION phải được đăng ký trước API routes.
===================================================== */

if (!process.env.SESSION_SECRET) {
    throw new Error(
        "Thiếu SESSION_SECRET trong file .env"
    );
}

app.use(session({
    name: "makeupstore.sid",

    secret: process.env.SESSION_SECRET,

    resave: false,

    saveUninitialized: false,

    cookie: {
        httpOnly: true,

        secure:
            process.env.NODE_ENV === "production",

        sameSite: "lax",

        maxAge: 24 * 60 * 60 * 1000
    }
}));

/* =====================================================
   5. KIỂM TRA KẾT NỐI SQL SERVER
===================================================== */

app.get("/api/health", async (req, res) => {
    try {
        await getPool();

        return res.json({
            success: true,
            status: "ok",
            database: "connected",
            session: Boolean(req.session)
        });

    } catch (error) {
        console.error("DATABASE HEALTH ERROR:", error);

        return res.status(503).json({
            success: false,
            status: "error",
            database: "disconnected",
            message: error.message
        });
    }
});

/* =====================================================
   6. PHỤC VỤ FRONTEND VÀ ẢNH

   QR:
   public/images/momo-receive-qr.jpg

   URL:
   /images/momo-receive-qr.jpg
===================================================== */

app.use(express.static(PUBLIC_DIR));

/* =====================================================
   7. API ROUTES
===================================================== */

app.use(
    "/api/products",
    require("./routes/products")
);

app.use(
    "/api/auth",
    require("./routes/auth")
);

app.use(
    "/api/orders",
    require("./routes/orders")
);

app.use(
    "/api/payments",
    require("./routes/payments")
);

app.use(
    "/api/ai",
    require("./routes/ai")
);

/* =====================================================
   8. API NOT FOUND

   Không trả index.html khi gọi nhầm API.
===================================================== */

app.use("/api", (req, res) => {
    return res.status(404).json({
        success: false,
        message: "Không tìm thấy API được yêu cầu."
    });
});

/* =====================================================
   9. FRONTEND FALLBACK
===================================================== */

app.get("*", (req, res, next) => {
    // Bỏ qua SOAP.
    if (
        req.path === "/soap" ||
        req.path.startsWith("/soap/")
    ) {
        return next();
    }

    return res.sendFile(
        path.join(PUBLIC_DIR, "index.html")
    );
});

/* =====================================================
   10. XỬ LÝ LỖI
===================================================== */

app.use((err, req, res, next) => {
    console.error("SERVER ERROR:", err);

    if (res.headersSent) {
        return next(err);
    }

    return res.status(
        Number(err.status) || 500
    ).json({
        success: false,
        message: err.message || "Lỗi máy chủ."
    });
});

/* =====================================================
   11. SOAP WEB SERVICE
===================================================== */

const soapEndpoint = `${BASE_URL}/soap`;

/*
 * Dùng chung HTTP server cho:
 * - REST API
 * - Frontend
 * - SOAP Web Service
 */

const server = http.createServer((req, res) => {
    const pathname = String(req.url || "").split("?")[0];

    // Request SOAP do node-soap xử lý.
    if (
        pathname === "/soap" ||
        pathname.startsWith("/soap/")
    ) {
        return;
    }

    // Các request khác chuyển đến Express.
    app(req, res);
});

/* =====================================================
   12. ĐĂNG KÝ SOAP
===================================================== */

soap.listen(
    server,
    "/soap",
    storeSoapService,
    createStoreWsdl(soapEndpoint)
);

/* =====================================================
   13. KHỞI ĐỘNG SERVER
===================================================== */

server.listen(PORT, () => {
    console.log(
        `MakeupStore Beauty running: http://localhost:${PORT}`
    );

    console.log(
        `Frontend directory: ${PUBLIC_DIR}`
    );

    console.log(
        `QR image URL: http://localhost:${PORT}/images/momo-receive-qr.jpg`
    );

    console.log(
        `SOAP Web Service: ${soapEndpoint}?wsdl`
    );
});