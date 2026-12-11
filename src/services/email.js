
const nodemailer = require("nodemailer");

let transporter = null;

// =====================================================
// 1. KHỞI TẠO GMAIL OAUTH2
// =====================================================

function getTransporter() {
    if (transporter) {
        return transporter;
    }

    const {
        GMAIL_USER,
        GMAIL_OAUTH_CLIENT_ID,
        GMAIL_OAUTH_CLIENT_SECRET,
        GMAIL_OAUTH_REFRESH_TOKEN
    } = process.env;

    const requiredSettings = {
        GMAIL_USER,
        GMAIL_OAUTH_CLIENT_ID,
        GMAIL_OAUTH_CLIENT_SECRET,
        GMAIL_OAUTH_REFRESH_TOKEN
    };

    const missingSettings = Object.entries(requiredSettings)
        .filter(([, value]) => !value || !value.trim())
        .map(([key]) => key);

    if (missingSettings.length > 0) {
        throw new Error(
            `Thiếu cấu hình Gmail OAuth2: ${missingSettings.join(", ")}`
        );
    }

    transporter = nodemailer.createTransport({
        service: "gmail",

        auth: {
            type: "OAuth2",
            user: GMAIL_USER,
            clientId: GMAIL_OAUTH_CLIENT_ID,
            clientSecret: GMAIL_OAUTH_CLIENT_SECRET,
            refreshToken: GMAIL_OAUTH_REFRESH_TOKEN
        },

        pool: true,
        maxConnections: 3,
        maxMessages: 100
    });

    return transporter;
}

// =====================================================
// 2. LÀM SẠCH HTML
// =====================================================

function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (char) => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[char];
    });
}

// =====================================================
// 3. GỬI EMAIL XÁC MINH OTP
// =====================================================

async function sendVerificationEmail(email, fullName, otp) {
    if (!email || !otp) {
        throw new Error("Thiếu Gmail hoặc mã OTP.");
    }

    if (!/^\d{6}$/.test(String(otp))) {
        throw new Error("Mã OTP phải gồm 6 chữ số.");
    }

    const mailer = getTransporter();

    const safeName = escapeHtml(fullName);
    const safeOTP = escapeHtml(otp);

    const html = `
    <!DOCTYPE html>
    <html lang="vi">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport"
              content="width=device-width, initial-scale=1.0">
        <title>Xác minh tài khoản</title>
    </head>

    <body style="
        margin: 0;
        padding: 30px 15px;
        background-color: #f8f5f3;
        font-family: Arial, sans-serif;
    ">

        <div style="
            max-width: 520px;
            margin: auto;
            padding: 35px;
            background: #ffffff;
            border: 1px solid #eee;
            border-radius: 10px;
        ">

            <h2 style="
                text-align: center;
                letter-spacing: 3px;
                color: #222;
            ">
                MAKEUPSTORE BEAUTY
            </h2>

            <div style="
                height: 1px;
                background: #eee;
                margin: 25px 0;
            "></div>

            <h3 style="color: #333;">
                Xin chào ${safeName}!
            </h3>

            <p style="
                color: #555;
                line-height: 1.7;
            ">
                Cảm ơn bạn đã đăng ký tài khoản
                tại MakeupStoreBeauty.
            </p>

            <p style="
                color: #555;
                line-height: 1.7;
            ">
                Để hoàn tất quá trình đăng ký,
                vui lòng nhập mã xác minh bên dưới:
            </p>

            <div style="
                padding: 25px;
                margin: 25px 0;
                text-align: center;
                background: #f5eeeb;
                border-radius: 8px;
            ">

                <div style="
                    font-size: 13px;
                    color: #777;
                    margin-bottom: 12px;
                ">
                    MÃ XÁC MINH OTP
                </div>

                <div style="
                    font-size: 34px;
                    font-weight: bold;
                    letter-spacing: 10px;
                    color: #222;
                ">
                    ${safeOTP}
                </div>

            </div>

            <p style="
                color: #555;
                line-height: 1.7;
            ">
                Mã OTP có hiệu lực trong
                <b>10 phút</b>.
            </p>

            <p style="
                color: #777;
                font-size: 13px;
                line-height: 1.7;
            ">
                Không chia sẻ mã xác minh này với bất kỳ ai.
                Nếu bạn không thực hiện đăng ký,
                vui lòng bỏ qua email này.
            </p>

            <div style="
                margin-top: 35px;
                padding-top: 20px;
                border-top: 1px solid #eee;
                color: #999;
                font-size: 12px;
                text-align: center;
            ">
                MakeupStoreBeauty
                <br>
                Beauty begins with you.
            </div>

        </div>

    </body>
    </html>
    `;

    const result = await mailer.sendMail({
        from: {
            name: "MakeupStoreBeauty",
            address: process.env.GMAIL_USER
        },

        to: email,

        subject: "Mã xác minh tài khoản MakeupStoreBeauty",

        text:
            `Xin chào ${fullName}!\n\n` +
            `Mã OTP của bạn là: ${otp}\n` +
            `Mã có hiệu lực trong 10 phút.\n\n` +
            `Không chia sẻ mã này với bất kỳ ai.`,

        html
    });

    console.log(
        `OTP email sent successfully to ${email}. Message ID: ${result.messageId}`
    );

    return result;
}

// =====================================================
// 4. KIỂM TRA KẾT NỐI GMAIL
// =====================================================

async function verifyEmailConnection() {
    try {
        const mailer = getTransporter();

        await mailer.verify();

        console.log("Gmail OAuth2 connection successful.");

        return true;

    } catch (error) {
        console.error(
            "Gmail connection failed:",
            error.message
        );

        throw error;
    }
}

// =====================================================
// 5. EXPORT
// =====================================================

module.exports = {
    sendVerificationEmail,
    verifyEmailConnection
};
