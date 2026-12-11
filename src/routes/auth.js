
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

function normalizeUsername(value) {
    return String(value || "").trim().toLowerCase();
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
        if (!req.session) {
            return reject(new Error("Session chưa được cấu hình."));
        }

        req.session.regenerate((error) => {
            if (error) return reject(error);

            req.session.user = {
                id: user.id,
                full_name: user.full_name,
                username: user.username,
                email: user.email,
                role: user.role
            };

            req.session.save((saveError) => {
                if (saveError) return reject(saveError);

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
// 1. ĐĂNG KÝ VÀ GỬI OTP
// POST /api/auth/register
// =====================================================

router.post("/register", async (req, res) => {
    try {
        const fullName = String(req.body.fullName || "").trim();
        const username = normalizeUsername(req.body.username);
        const email = normalizeEmail(req.body.email);
        const password = String(req.body.password || "");
        const confirmPassword = String(
            req.body.confirmPassword || ""
        );

        // Kiểm tra dữ liệu
        if (!fullName || !username || !email || !password) {
            return sendError(
                res,
                400,
                "Vui lòng nhập đầy đủ thông tin đăng ký."
            );
        }

        if (fullName.length > 150) {
            return sendError(
                res,
                400,
                "Họ tên không được vượt quá 150 ký tự."
            );
        }

        if (!/^[a-z0-9_]{3,30}$/.test(username)) {
            return sendError(
                res,
                400,
                "Username phải có 3-30 ký tự, chỉ gồm chữ không dấu, số và dấu gạch dưới."
            );
        }

        if (!isValidEmail(email)) {
            return sendError(
                res,
                400,
                "Vui lòng nhập địa chỉ Gmail hợp lệ."
            );
        }

        if (password.length < 8 || password.length > 128) {
            return sendError(
                res,
                400,
                "Mật khẩu phải từ 8 đến 128 ký tự."
            );
        }

        if (confirmPassword && password !== confirmPassword) {
            return sendError(
                res,
                400,
                "Mật khẩu xác nhận không khớp."
            );
        }

        // Kiểm tra tài khoản đã tồn tại
        const [existingUsers] = await db.query(
            `SELECT TOP 1 id
             FROM dbo.Users
             WHERE LOWER(email) = ?
                OR LOWER(username) = ?`,
            [email, username]
        );

        if (existingUsers.length > 0) {
            return sendError(
                res,
                409,
                "Gmail hoặc username đã được sử dụng."
            );
        }

        // Kiểm tra username trong danh sách đăng ký chờ
        const [pendingUsers] = await db.query(
            `SELECT TOP 1 email
             FROM dbo.PendingRegistrations
             WHERE LOWER(username) = ?
               AND LOWER(email) <> ?`,
            [username, email]
        );

        if (pendingUsers.length > 0) {
            return sendError(
                res,
                409,
                "Username đang được sử dụng bởi yêu cầu đăng ký khác."
            );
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

        // Lưu thông tin đăng ký tạm thời
        await db.query(
            `INSERT INTO dbo.PendingRegistrations
            (
                email,
                username,
                full_name,
                password_hash,
                otp_hash,
                otp_expires_at,
                attempts,
                created_at
            )
            VALUES
            (
                ?, ?, ?, ?, ?,
                DATEADD(MINUTE, ?, SYSUTCDATETIME()),
                0,
                SYSUTCDATETIME()
            )`,
            [
                email,
                username,
                fullName,
                passwordHash,
                otpHash,
                OTP_EXPIRES_MINUTES
            ]
        );

        // Gửi OTP đến Gmail
        try {
            await sendVerificationEmail(
                email,
                fullName,
                otp
            );
        } catch (mailError) {
            console.error("SEND EMAIL ERROR:", mailError);

            await db.query(
                `DELETE FROM dbo.PendingRegistrations
                 WHERE email = ?`,
                [email]
            );

            return sendError(
                res,
                500,
                "Không gửi được mã OTP. Vui lòng kiểm tra cấu hình Gmail."
            );
        }

        return res.status(200).json({
            success: true,
            requiresVerification: true,
            email,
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
            return sendError(
                res,
                400,
                "Gmail hoặc mã OTP không hợp lệ."
            );
        }

        // Tìm yêu cầu đăng ký
        const [pendingRows] = await db.query(
            `SELECT
                email,
                username,
                full_name,
                password_hash,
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

        const expected = Buffer.from(
            pending.otp_hash,
            "hex"
        );

        const submitted = Buffer.from(
            submittedHash,
            "hex"
        );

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

            return sendError(
                res,
                400,
                "Mã OTP không chính xác."
            );
        }

        // Bắt đầu transaction
        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // Kiểm tra trùng lần cuối
        const [existingUsers] = await connection.query(
            `SELECT TOP 1 id
             FROM dbo.Users
             WHERE LOWER(email) = ?
                OR LOWER(username) = ?`,
            [email, pending.username]
        );

        if (existingUsers.length > 0) {
            await connection.rollback();
            transactionStarted = false;

            return sendError(
                res,
                409,
                "Gmail hoặc username đã được sử dụng."
            );
        }

        // Tạo tài khoản chính thức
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
                N'customer',
                1,
                1,
                SYSUTCDATETIME()
            )`,
            [
                pending.full_name,
                pending.username,
                pending.email,
                pending.password_hash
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
                username,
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

        // TỰ ĐỘNG ĐĂNG NHẬP SAU KHI XÁC MINH
        const user = await createSession(
            req,
            createdUsers[0]
        );

        return res.status(201).json({
            success: true,
            authenticated: true,
            message: "Đăng ký và xác minh Gmail thành công!",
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
            return sendError(
                res,
                400,
                "Vui lòng nhập Gmail hợp lệ."
            );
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

        // Cập nhật OTP mới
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
            [
                otpHash,
                OTP_EXPIRES_MINUTES,
                email
            ]
        );

        // Gửi OTP mới
        try {
            await sendVerificationEmail(
                email,
                pending.full_name,
                otp
            );
        } catch (error) {
            console.error("RESEND EMAIL ERROR:", error);

            return sendError(
                res,
                500,
                "Không thể gửi lại mã OTP."
            );
        }

        return res.json({
            success: true,
            email,
            expiresIn: OTP_EXPIRES_MINUTES * 60,
            message: "Mã OTP mới đã được gửi đến Gmail."
        });

    } catch (error) {
        console.error("RESEND OTP ERROR:", error);

        return sendError(
            res,
            500,
            "Không thể gửi lại OTP."
        );
    }
});

// =====================================================
// 4. ĐĂNG NHẬP
// POST /api/auth/login
// =====================================================

router.post("/login", async (req, res) => {
    try {
        const email = normalizeEmail(
            req.body.email || req.body.login
        );

        const password = String(req.body.password || "");

        if (!email || !password) {
            return sendError(
                res,
                400,
                "Vui lòng nhập Gmail và mật khẩu."
            );
        }

        if (!isValidEmail(email)) {
            return sendError(
                res,
                400,
                "Địa chỉ Gmail không hợp lệ."
            );
        }

        // Tìm tài khoản
        const [users] = await db.query(
            `SELECT TOP 1
                id,
                full_name,
                username,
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
            return sendError(
                res,
                401,
                "Gmail hoặc mật khẩu không chính xác."
            );
        }

        const user = users[0];

        // Kiểm tra trạng thái tài khoản
        if (!user.is_active) {
            return sendError(
                res,
                403,
                "Tài khoản của bạn đã bị khóa."
            );
        }

        // Kiểm tra xác minh Gmail
        if (!user.email_verified) {
            return sendError(
                res,
                403,
                "Gmail của bạn chưa được xác minh."
            );
        }

        // Kiểm tra mật khẩu
        let passwordValid = false;

        try {
            passwordValid = await bcrypt.compare(
                password,
                user.password_hash
            );
        } catch (error) {
            passwordValid = false;
        }

        if (!passwordValid) {
            return sendError(
                res,
                401,
                "Gmail hoặc mật khẩu không chính xác."
            );
        }

        // Tạo Session
        const sessionUser = await createSession(
            req,
            user
        );

        return res.json({
            success: true,
            authenticated: true,
            message: "Đăng nhập thành công!",
            user: sessionUser
        });

    } catch (error) {
        console.error("LOGIN ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể đăng nhập.",
            error: process.env.NODE_ENV === "development"
                ? error.message
                : undefined
        });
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

            return sendError(
                res,
                500,
                "Không thể đăng xuất."
            );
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
