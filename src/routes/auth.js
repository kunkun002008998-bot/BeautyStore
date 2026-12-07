
const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { v4: uuid } = require("uuid");

const { sql, getPool } = require("../db");
const { sendVerificationEmail } = require("../services/email");

const router = express.Router();

const OTP_EXPIRES_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

const OTP_SECRET =
    process.env.OTP_SECRET ||
    process.env.SESSION_SECRET ||
    "makeupstore-local-otp-secret-change-this";


// =====================================================
// 1. HÀM HỖ TRỢ
// =====================================================

function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
}

function normalizeUsername(username) {
    return String(username || "").trim().toLowerCase();
}

function isValidGmail(email) {
    return /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email);
}

function hashOtp(otp) {
    return crypto
        .createHmac("sha256", OTP_SECRET)
        .update(String(otp))
        .digest("hex");
}

function verifyOtpHash(otp, storedHash) {
    if (!storedHash || !/^[a-f0-9]{64}$/i.test(storedHash)) {
        return false;
    }

    const actual = Buffer.from(hashOtp(otp), "hex");
    const expected = Buffer.from(storedHash, "hex");

    return (
        actual.length === expected.length &&
        crypto.timingSafeEqual(actual, expected)
    );
}

function publicUser(user) {
    return {
        id: user.id,
        fullName: user.full_name,
        username: user.username,
        email: user.email,
        role: user.role
    };
}

async function deletePendingRegistration(pool, email) {
    await pool.request()
        .input("email", sql.NVarChar(255), email)
        .query(`
            DELETE FROM dbo.PendingRegistrations
            WHERE email = @email
        `);
}

// Tạo session sau khi đăng nhập
function createUserSession(req, user) {
    return new Promise((resolve, reject) => {
        if (!req.session) {
            return reject(
                new Error("Express Session chưa được cấu hình.")
            );
        }

        req.session.regenerate((error) => {
            if (error) {
                return reject(error);
            }

            req.session.user = publicUser(user);

            req.session.save((saveError) => {
                if (saveError) {
                    return reject(saveError);
                }

                resolve(req.session.user);
            });
        });
    });
}


// =====================================================
// 2. ĐĂNG KÝ VÀ GỬI OTP GMAIL
// POST /api/auth/register
// =====================================================

router.post("/register", async (req, res, next) => {
    try {
        const fullName = String(
            req.body.fullName || ""
        ).trim();

        const username = normalizeUsername(
            req.body.username
        );

        const email = normalizeEmail(
            req.body.email
        );

        const password = String(
            req.body.password || ""
        );

        // Không yêu cầu số điện thoại khi đăng ký.
        // Dùng chuỗi rỗng để tương thích với cấu trúc DB cũ.
        const phone = "";

        if (!fullName || !username || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng nhập đầy đủ thông tin đăng ký."
            });
        }

        if (fullName.length > 150) {
            return res.status(400).json({
                success: false,
                message: "Họ tên không được vượt quá 150 ký tự."
            });
        }

        if (!isValidGmail(email)) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng sử dụng địa chỉ Gmail hợp lệ."
            });
        }

        if (!/^[a-zA-Z0-9_.]{3,30}$/.test(username)) {
            return res.status(400).json({
                success: false,
                message:
                    "Tên đăng nhập phải từ 3 đến 30 ký tự, chỉ gồm chữ, số, dấu chấm và dấu gạch dưới."
            });
        }

        if (password.length < 8 || password.length > 128) {
            return res.status(400).json({
                success: false,
                message: "Mật khẩu phải từ 8 đến 128 ký tự."
            });
        }

        const pool = await getPool();

        // Kiểm tra email hoặc username đã tồn tại
        const exists = await pool.request()
            .input("email", sql.NVarChar(255), email)
            .input("username", sql.NVarChar(50), username)
            .query(`
                SELECT TOP 1 id
                FROM dbo.Users
                WHERE LOWER(email) = @email
                   OR LOWER(username) = @username
            `);

        if (exists.recordset.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email hoặc tên đăng nhập đã được sử dụng."
            });
        }

        // Mã hóa mật khẩu
        const passwordHash = await bcrypt.hash(password, 12);

        // Tạo OTP ngẫu nhiên gồm 6 chữ số
        const otp = crypto
            .randomInt(100000, 1000000)
            .toString();

        const otpHash = hashOtp(otp);

        const expiresAt = new Date(
            Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000
        );

        // Xóa đăng ký chờ cũ nếu có
        await pool.request()
            .input("email", sql.NVarChar(255), email)
            .input("username", sql.NVarChar(50), username)
            .query(`
                DELETE FROM dbo.PendingRegistrations
                WHERE email = @email
                   OR username = @username
            `);

        // Lưu thông tin đăng ký tạm thời
        await pool.request()
            .input("email", sql.NVarChar(255), email)
            .input("username", sql.NVarChar(50), username)
            .input("fullName", sql.NVarChar(150), fullName)
            .input("passwordHash", sql.NVarChar(255), passwordHash)
            .input("phone", sql.NVarChar(30), phone)
            .input("otpHash", sql.NVarChar(64), otpHash)
            .input("expiresAt", sql.DateTime2, expiresAt)
            .query(`
                INSERT INTO dbo.PendingRegistrations (
                    email,
                    username,
                    full_name,
                    password_hash,
                    phone,
                    otp_hash,
                    otp_expires_at,
                    attempts
                )
                VALUES (
                    @email,
                    @username,
                    @fullName,
                    @passwordHash,
                    @phone,
                    @otpHash,
                    @expiresAt,
                    0
                )
            `);

        // Gửi OTP tới Gmail
        try {
            await sendVerificationEmail(
                email,
                fullName,
                otp
            );

        } catch (mailError) {
            console.error("GỬI EMAIL THẤT BẠI:", mailError);

            await deletePendingRegistration(pool, email);

            return res.status(503).json({
                success: false,
                message:
                    "Không thể gửi email xác minh. Vui lòng kiểm tra cấu hình Gmail và thử lại."
            });
        }

        return res.status(200).json({
            success: true,
            requireVerification: true,
            email,
            message:
                "Mã xác minh đã được gửi đến Gmail của bạn. Vui lòng kiểm tra hộp thư."
        });

    } catch (error) {
        console.error("REGISTER ERROR:", error);
        next(error);
    }
});


// =====================================================
// 3. XÁC MINH OTP VÀ TẠO TÀI KHOẢN
// POST /api/auth/verify-otp
// =====================================================

router.post("/verify-otp", async (req, res, next) => {
    try {
        const email = normalizeEmail(req.body.email);
        const otp = String(req.body.otp || "").trim();

        if (!email || !/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng nhập Gmail và mã OTP gồm 6 chữ số."
            });
        }

        const pool = await getPool();

        // Tìm yêu cầu đăng ký đang chờ
        const pendingResult = await pool.request()
            .input("email", sql.NVarChar(255), email)
            .query(`
                SELECT TOP 1 *
                FROM dbo.PendingRegistrations
                WHERE email = @email
            `);

        const pending = pendingResult.recordset[0];

        if (!pending) {
            return res.status(404).json({
                success: false,
                message:
                    "Không tìm thấy yêu cầu đăng ký. Vui lòng đăng ký lại."
            });
        }

        // Kiểm tra thời hạn OTP
        if (
            !pending.otp_expires_at ||
            new Date(pending.otp_expires_at).getTime() < Date.now()
        ) {
            await deletePendingRegistration(pool, email);

            return res.status(400).json({
                success: false,
                message: "Mã OTP đã hết hạn. Vui lòng đăng ký lại."
            });
        }

        // Kiểm tra số lần nhập sai
        const attempts = Number(pending.attempts || 0);

        if (attempts >= MAX_OTP_ATTEMPTS) {
            return res.status(429).json({
                success: false,
                message:
                    "Bạn đã nhập sai OTP quá số lần cho phép. Vui lòng đăng ký lại."
            });
        }

        // Kiểm tra mã OTP
        const otpCorrect = verifyOtpHash(
            otp,
            pending.otp_hash
        );

        if (!otpCorrect) {
            const nextAttempts = attempts + 1;

            await pool.request()
                .input("email", sql.NVarChar(255), email)
                .query(`
                    UPDATE dbo.PendingRegistrations
                    SET attempts = attempts + 1
                    WHERE email = @email
                `);

            if (nextAttempts >= MAX_OTP_ATTEMPTS) {
                return res.status(429).json({
                    success: false,
                    message:
                        "Bạn đã nhập sai OTP quá số lần cho phép. Vui lòng đăng ký lại."
                });
            }

            return res.status(400).json({
                success: false,
                message: "Mã xác minh không chính xác."
            });
        }

        // =================================================
        // TẠO TÀI KHOẢN TRONG SQL SERVER
        // =================================================

        const transaction = new sql.Transaction(pool);

        await transaction.begin();

        try {
            // Kiểm tra tài khoản trùng lặp
            const exists = await new sql.Request(transaction)
                .input("email", sql.NVarChar(255), email)
                .input("username", sql.NVarChar(50), pending.username)
                .query(`
                    SELECT TOP 1 id
                    FROM dbo.Users
                    WHERE LOWER(email) = @email
                       OR LOWER(username) = @username
                `);

            if (exists.recordset.length > 0) {
                await transaction.rollback();

                await deletePendingRegistration(pool, email);

                return res.status(409).json({
                    success: false,
                    message:
                        "Email hoặc tên đăng nhập đã được sử dụng. Vui lòng đăng ký lại."
                });
            }

            const id = uuid();

            // Tạo tài khoản chính thức
            await new sql.Request(transaction)
                .input("id", sql.UniqueIdentifier, id)
                .input("fullName", sql.NVarChar(150), pending.full_name)
                .input("username", sql.NVarChar(50), pending.username)
                .input("email", sql.NVarChar(255), pending.email)
                .input("passwordHash", sql.NVarChar(255), pending.password_hash)
                .input("phone", sql.NVarChar(30), pending.phone || "")
                .query(`
                    INSERT INTO dbo.Users (
                        id,
                        full_name,
                        username,
                        email,
                        password_hash,
                        phone,
                        role,
                        is_active,
                        email_verified
                    )
                    VALUES (
                        @id,
                        @fullName,
                        @username,
                        @email,
                        @passwordHash,
                        @phone,
                        'customer',
                        1,
                        1
                    )
                `);

            // Xóa dữ liệu đăng ký chờ
            await new sql.Request(transaction)
                .input("email", sql.NVarChar(255), email)
                .query(`
                    DELETE FROM dbo.PendingRegistrations
                    WHERE email = @email
                `);

            await transaction.commit();

        } catch (databaseError) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error("ROLLBACK ERROR:", rollbackError);
            }

            throw databaseError;
        }

        // Xác minh thành công.
        // Người dùng sẽ tự đăng nhập bằng Gmail và mật khẩu.
        return res.status(201).json({
            success: true,
            verified: true,
            email,
            message:
                "Xác minh Gmail thành công. Tài khoản đã được tạo. Bạn có thể đăng nhập."
        });

    } catch (error) {
        console.error("VERIFY OTP ERROR:", error);
        next(error);
    }
});


// =====================================================
// 4. ĐĂNG NHẬP BẰNG GMAIL
// POST /api/auth/login
// =====================================================

router.post("/login", async (req, res, next) => {
    try {
        const login = String(
            req.body.login || req.body.email || ""
        ).trim().toLowerCase();

        const password = String(
            req.body.password || ""
        );

        if (!login || !password) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng nhập Gmail và mật khẩu."
            });
        }

        const pool = await getPool();

        const result = await pool.request()
            .input("login", sql.NVarChar(255), login)
            .query(`
                SELECT TOP 1 *
                FROM dbo.Users
                WHERE (
                    LOWER(email) = @login
                    OR LOWER(username) = @login
                )
                AND is_active = 1
            `);

        const user = result.recordset[0];

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Tài khoản hoặc mật khẩu không chính xác."
            });
        }

        const emailVerified =
            user.email_verified === true ||
            Number(user.email_verified) === 1;

        if (!emailVerified) {
            return res.status(403).json({
                success: false,
                message: "Email của bạn chưa được xác minh."
            });
        }

        // Kiểm tra mật khẩu
        const passwordCorrect = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordCorrect) {
            return res.status(401).json({
                success: false,
                message: "Tài khoản hoặc mật khẩu không chính xác."
            });
        }

        // Tạo Session thay cho JWT
        const sessionUser = await createUserSession(req, user);

        return res.status(200).json({
            success: true,
            user: sessionUser,
            message: "Đăng nhập thành công."
        });

    } catch (error) {
        console.error("LOGIN ERROR:", error);
        next(error);
    }
});


// =====================================================
// 5. KIỂM TRA PHIÊN ĐĂNG NHẬP
// GET /api/auth/me
// =====================================================

router.get("/me", (req, res) => {
    if (!req.session || !req.session.user) {
        return res.status(401).json({
            success: false,
            message: "Bạn chưa đăng nhập."
        });
    }

    return res.json({
        success: true,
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

            return res.status(500).json({
                success: false,
                message: "Không thể đăng xuất."
            });
        }

        res.clearCookie("makeupstore.sid", {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production"
        });

        return res.json({
            success: true,
            message: "Đăng xuất thành công."
        });
    });
});

module.exports = router;
