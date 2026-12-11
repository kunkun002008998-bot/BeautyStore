const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");

const db = require("../db");
const { sendVerificationEmail } = require("../services/email");

const router = express.Router();

const OTP_EXPIRES_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

// =====================================================
// HÀM TIỆN ÍCH
// =====================================================

function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
}

function normalizeRole(value) {
    return String(value || "").trim().toLowerCase() === "admin"
        ? "admin"
        : "customer";
}

function generateInternalUsername() {
    return "user_" + crypto.randomBytes(12).toString("hex");
}

function hashOTP(otp) {
    return crypto
        .createHash("sha256")
        .update(String(otp))
        .digest("hex");
}

function generateOTP() {
    return crypto.randomInt(100000, 1000000).toString();
}

function createSession(req, user) {
    return new Promise((resolve, reject) => {
        req.session.regenerate((error) => {
            if (error) {
                return reject(error);
            }

            req.session.user = {
                id: user.id,
                full_name: user.full_name,
                email: user.email,
                role: user.role
            };

            req.session.save((saveError) => {
                if (saveError) {
                    return reject(saveError);
                }

                resolve(req.session.user);
            });
        });
    });
}

function isValidEmail(email) {
    return /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email);
}

function sendError(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

// =====================================================
// 1. ĐĂNG KÝ VÀ GỬI OTP (KHÁCH / QUẢN TRỊ)
// POST /api/auth/register
// =====================================================

router.post("/register", async (req, res) => {
    try {
        const fullName = String(req.body.fullName || "").trim();
        const email = normalizeEmail(req.body.email);
        const password = String(req.body.password || "");
        const confirmPassword = String(req.body.confirmPassword || "");
        const role = normalizeRole(req.body.role);
        const adminCode = String(req.body.adminCode || "").trim();

        // Username chỉ được tạo nội bộ
        const username = generateInternalUsername();

        // Kiểm tra thông tin cơ bản
        if (!fullName || !email || !password || !confirmPassword) {
            return sendError(res, 400, "Vui lòng nhập đầy đủ thông tin đăng ký.");
        }

        if (fullName.length > 150) {
            return sendError(res, 400, "Họ tên không được vượt quá 150 ký tự.");
        }

        // Chỉ chấp nhận Gmail
        if (!isValidEmail(email)) {
            return sendError(res, 400, "Vui lòng sử dụng địa chỉ Gmail hợp lệ.");
        }

        if (password.length < 8 || password.length > 128) {
            return sendError(res, 400, "Mật khẩu phải từ 8 đến 128 ký tự.");
        }

        if (password !== confirmPassword) {
            return sendError(res, 400, "Mật khẩu xác nhận không khớp.");
        }

        // Kiểm tra mã xác thực nếu chọn nhãn "Quản trị"
        if (role === "admin") {
            const expectedAdminCode = String(
                process.env.ADMIN_REGISTER_CODE || "ADMIN2026"
            ).trim();

            if (!adminCode || adminCode !== expectedAdminCode) {
                return sendError(
                    res,
                    403,
                    "Mã xác thực Quản trị không chính xác."
                );
            }
        }

        // Kiểm tra Gmail đã tồn tại
        const [existingUsers] = await db.query(
            `SELECT TOP 1 id
             FROM dbo.Users
             WHERE LOWER(email) = ?`,
            [email]
        );

        if (existingUsers.length > 0) {
            return sendError(res, 409, "Gmail đã được sử dụng.");
        }

        // Mã hóa mật khẩu
        const passwordHash = await bcrypt.hash(password, 12);

        // Tạo OTP
        const otp = generateOTP();
        const otpHash = hashOTP(otp);

        // Xóa yêu cầu đăng ký cũ cùng Gmail
        await db.query(
            `DELETE FROM dbo.PendingRegistrations
             WHERE email = ?`,
            [email]
        );

        // Lưu thông tin đăng ký chờ xác minh kèm vai trò (customer / admin)
        await db.query(
            `INSERT INTO dbo.PendingRegistrations
            (
                email,
                username,
                full_name,
                password_hash,
                role,
                otp_hash,
                otp_expires_at,
                attempts,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, DATEADD(MINUTE, ?, SYSUTCDATETIME()), 0, SYSUTCDATETIME())`,
            [
                email,
                username,
                fullName,
                passwordHash,
                role,
                otpHash,
                OTP_EXPIRES_MINUTES
            ]
        );

        // Gửi OTP
        try {
            await sendVerificationEmail(email, fullName, otp);
        } catch (mailError) {
            console.error("SEND OTP ERROR:", mailError);

            await db.query(
                `DELETE FROM dbo.PendingRegistrations
                 WHERE email = ?`,
                [email]
            );

            return sendError(
                res,
                500,
                "Không gửi được email xác minh. Vui lòng thử lại."
            );
        }

        return res.status(200).json({
            success: true,
            requiresVerification: true,
            email,
            role,
            expiresIn: OTP_EXPIRES_MINUTES * 60,
            message: "Mã OTP đã được gửi đến Gmail của bạn."
        });
    } catch (error) {
        console.error("REGISTER ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể thực hiện đăng ký.",
            error: process.env.NODE_ENV === "development"
                ? error.message
                : undefined
        });
    }
});

// =====================================================
// 2. XÁC MINH OTP VÀ TẠO TÀI KHOẢN
// POST /api/auth/verify-otp
// =====================================================

router.post("/verify-otp", async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        const email = normalizeEmail(req.body.email);
        const otp = String(req.body.otp || "").trim();

        if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
            return sendError(res, 400, "Gmail hoặc mã OTP không hợp lệ.");
        }

        // Tìm yêu cầu đăng ký
        const [pendingRows] = await db.query(
            `SELECT
                email,
                username,
                full_name,
                password_hash,
                role,
                otp_hash,
                attempts,
                CASE
                    WHEN otp_expires_at > SYSUTCDATETIME()
                    THEN 1
                    ELSE 0
                END AS otp_valid
             FROM dbo.PendingRegistrations
             WHERE email = ?`,
            [email]
        );

        if (!pendingRows || pendingRows.length === 0) {
            return sendError(
                res,
                404,
                "Không tìm thấy yêu cầu đăng ký. Vui lòng đăng ký lại."
            );
        }

        const pending = pendingRows[0];

        // Giới hạn số lần nhập OTP
        if (Number(pending.attempts) >= MAX_OTP_ATTEMPTS) {
            return sendError(
                res,
                429,
                "Bạn đã nhập sai OTP quá 5 lần. Vui lòng gửi lại mã."
            );
        }

        // Kiểm tra thời hạn OTP bằng thời gian SQL Server
        if (!pending.otp_valid) {
            return sendError(
                res,
                400,
                "Mã OTP đã hết hạn. Vui lòng gửi lại mã."
            );
        }

        // So sánh OTP bằng hash
        const submittedHash = hashOTP(otp);
        const expected = Buffer.from(pending.otp_hash, "hex");
        const submitted = Buffer.from(submittedHash, "hex");

        const validOTP =
            expected.length === submitted.length &&
            crypto.timingSafeEqual(expected, submitted);

        if (!validOTP) {
            await db.query(
                `UPDATE dbo.PendingRegistrations
                 SET attempts = attempts + 1
                 WHERE email = ?`,
                [email]
            );

            return sendError(res, 400, "Mã OTP không chính xác.");
        }

        // Bắt đầu transaction
        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        // Kiểm tra trùng lần cuối
        const [existingUsers] = await connection.query(
            `SELECT TOP 1 id
             FROM dbo.Users
             WHERE LOWER(email) = ?`,
            [email]
        );

        if (existingUsers.length > 0) {
            await connection.rollback();
            transactionStarted = false;

            return sendError(res, 409, "Gmail hoặc username đã được sử dụng.");
        }

        const assignedRole = normalizeRole(pending.role);

        // Tạo tài khoản chính thức với đúng vai trò (customer hoặc admin)
        await connection.query(
            `INSERT INTO dbo.Users
            (
                id,
                full_name,
                username,
                email,
                password_hash,
                role,
                is_active,
                email_verified,
                created_at
            )
            VALUES
            (
                NEWID(),
                ?, ?, ?, ?,
                ?,
                1,
                1,
                SYSUTCDATETIME()
            )`,
            [
                pending.full_name,
                pending.username,
                pending.email,
                pending.password_hash,
                assignedRole
            ]
        );

        // Xóa thông tin đăng ký tạm thời
        await connection.query(
            `DELETE FROM dbo.PendingRegistrations
             WHERE email = ?`,
            [email]
        );

        await connection.commit();
        transactionStarted = false;

        // Lấy thông tin tài khoản vừa tạo
        const [createdUsers] = await db.query(
            `SELECT TOP 1
                id,
                full_name,
                email,
                role
             FROM dbo.Users
             WHERE email = ?`,
            [email]
        );

        if (!createdUsers || createdUsers.length === 0) {
            return sendError(
                res,
                500,
                "Tài khoản đã được tạo nhưng không thể tải thông tin."
            );
        }

        // Tự động tạo session sau khi xác minh
        const user = await createSession(req, createdUsers[0]);

        return res.status(201).json({
            success: true,
            authenticated: true,
            message: assignedRole === "admin"
                ? "Đăng ký tài khoản Quản trị thành công!"
                : "Đăng ký và xác minh Gmail thành công!",
            user
        });
    } catch (error) {
        if (connection && transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("ROLLBACK ERROR:", rollbackError);
            }
        }

        console.error("VERIFY OTP ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể xác minh OTP và tạo tài khoản.",
            error: process.env.NODE_ENV === "development"
                ? error.message
                : undefined
        });
    } finally {
        if (connection) {
            connection.release();
        }
    }
});

// =====================================================
// 3. GỬI LẠI OTP
// POST /api/auth/resend-otp
// =====================================================

router.post("/resend-otp", async (req, res) => {
    try {
        const email = normalizeEmail(req.body.email);

        if (!isValidEmail(email)) {
            return sendError(res, 400, "Vui lòng nhập Gmail hợp lệ.");
        }

        const [pendingRows] = await db.query(
            `SELECT email, full_name
             FROM dbo.PendingRegistrations
             WHERE email = ?`,
            [email]
        );

        if (!pendingRows || pendingRows.length === 0) {
            return sendError(
                res,
                404,
                "Không tìm thấy yêu cầu đăng ký. Vui lòng đăng ký lại."
            );
        }

        const pending = pendingRows[0];
        const otp = generateOTP();
        const otpHash = hashOTP(otp);

        await db.query(
            `UPDATE dbo.PendingRegistrations
             SET otp_hash = ?,
                 otp_expires_at = DATEADD(
                     MINUTE,
                     ?,
                     SYSUTCDATETIME()
                 ),
                 attempts = 0,
                 created_at = SYSUTCDATETIME()
             WHERE email = ?`,
            [otpHash, OTP_EXPIRES_MINUTES, email]
        );

        try {
            await sendVerificationEmail(email, pending.full_name, otp);
        } catch (error) {
            console.error("RESEND EMAIL ERROR:", error);
            return sendError(res, 500, "Không thể gửi lại mã OTP.");
        }

        return res.json({
            success: true,
            email,
            expiresIn: OTP_EXPIRES_MINUTES * 60,
            message: "Mã OTP mới đã được gửi đến Gmail."
        });
    } catch (error) {
        console.error("RESEND OTP ERROR:", error);
        return sendError(res, 500, "Không thể gửi lại OTP.");
    }
});

// =====================================================
// 4. ĐĂNG NHẬP (KHÁCH / QUẢN TRỊ)
// POST /api/auth/login
// =====================================================

router.post("/login", async (req, res) => {
    try {
        const email = normalizeEmail(req.body.email);
        const password = String(req.body.password || "");
        const requestedRole = String(req.body.role || "").trim().toLowerCase();

        if (!email || !password) {
            return sendError(res, 400, "Vui lòng nhập Gmail và mật khẩu.");
        }

        if (!isValidEmail(email)) {
            return sendError(res, 400, "Địa chỉ Gmail không hợp lệ.");
        }

        const [users] = await db.query(
            `SELECT TOP 1
                id,
                full_name,
                email,
                password_hash,
                role,
                is_active,
                email_verified
             FROM dbo.Users
             WHERE LOWER(email) = ?`,
            [email]
        );

        if (!users || users.length === 0) {
            return sendError(res, 401, "Gmail hoặc mật khẩu không chính xác.");
        }

        const user = users[0];

        if (!user.is_active) {
            return sendError(res, 403, "Tài khoản đã bị khóa.");
        }

        if (!user.email_verified) {
            return sendError(res, 403, "Gmail chưa được xác minh.");
        }

        let passwordValid = false;
        try {
            passwordValid = await bcrypt.compare(password, user.password_hash);
        } catch {
            passwordValid = false;
        }

        if (!passwordValid) {
            return sendError(res, 401, "Gmail hoặc mật khẩu không chính xác.");
        }

        // Chặn tài khoản khách đăng nhập ở tab Quản trị
        if (requestedRole === "admin" && normalizeRole(user.role) !== "admin") {
            return sendError(
                res,
                403,
                "Tài khoản này là tài khoản Khách, không có quyền Quản trị."
            );
        }

        const sessionUser = await createSession(req, user);

        return res.json({
            success: true,
            message: "Đăng nhập thành công.",
            user: sessionUser
        });
    } catch (error) {
        console.error("LOGIN ERROR:", error);
        return sendError(res, 500, "Không thể đăng nhập.");
    }
});

// =====================================================
// 5. KIỂM TRA SESSION
// GET /api/auth/me
// =====================================================

router.get("/me", (req, res) => {
    if (!req.session || !req.session.user) {
        return res.json({
            success: true,
            authenticated: false,
            user: null
        });
    }

    return res.json({
        success: true,
        authenticated: true,
        user: req.session.user
    });
});

// =====================================================
// 6. ĐĂNG XUẤT
// POST /api/auth/logout
// =====================================================

router.post("/logout", (req, res) => {
    if (!req.session) {
        return res.json({
            success: true,
            message: "Bạn đã đăng xuất."
        });
    }

    req.session.destroy((error) => {
        if (error) {
            console.error("LOGOUT ERROR:", error);
            return sendError(res, 500, "Không thể đăng xuất.");
        }

        res.clearCookie("makeupstore.sid", {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production"
        });

        return res.json({
            success: true,
            authenticated: false,
            message: "Đăng xuất thành công!"
        });
    });
});

module.exports = router;
