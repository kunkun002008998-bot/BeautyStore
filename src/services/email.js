const nodemailer = require("nodemailer");

let transporter = null;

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

    if (
        !GMAIL_USER ||
        !GMAIL_OAUTH_CLIENT_ID ||
        !GMAIL_OAUTH_CLIENT_SECRET ||
        !GMAIL_OAUTH_REFRESH_TOKEN
    ) {
        throw new Error(
            "Chưa cấu hình đầy đủ Gmail OAuth2 trong file .env."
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
        }
    });

    return transporter;
}

async function sendVerificationEmail(email, fullName, otp) {
    const mailer = getTransporter();

    const html = `
        <!DOCTYPE html>
        <html lang="vi">
        <head>
            <meta charset="UTF-8">
            <title>Xác minh tài khoản MakeupStoreBeauty</title>
        </head>

        <body style="
            margin:0;
            padding:30px;
            background:#f8f5f3;
            font-family:Arial,sans-serif;
        ">

            <div style="
                max-width:520px;
                margin:auto;
                padding:35px;
                background:#ffffff;
                border:1px solid #eee;
            ">

                <h2 style="
                    text-align:center;
                    letter-spacing:3px;
                    color:#111;
                ">
                    MAKEUPSTORE BEAUTY
                </h2>

                <div style="
                    height:1px;
                    background:#eee;
                    margin:25px 0;
                "></div>

                <h3>Xin chào ${escapeHtml(fullName)}!</h3>

                <p>
                    Cảm ơn bạn đã đăng ký tài khoản
                    tại MakeupStoreBeauty.
                </p>

                <p>
                    Vui lòng sử dụng mã xác minh bên dưới
                    để hoàn tất quá trình đăng ký:
                </p>

                <div style="
                    padding:22px;
                    margin:25px 0;
                    text-align:center;
                    background:#f5eeeb;
                    font-size:32px;
                    font-weight:bold;
                    letter-spacing:10px;
                    color:#222;
                ">
                    ${otp}
                </div>

                <p>
                    Mã xác minh có hiệu lực trong
                    <b>10 phút</b>.
                </p>

                <p>
                    Không chia sẻ mã này với bất kỳ ai.
                    Nếu bạn không thực hiện đăng ký,
                    vui lòng bỏ qua email này.
                </p>

                <div style="
                    margin-top:35px;
                    color:#888;
                    font-size:12px;
                    text-align:center;
                ">
                    MakeupStoreBeauty
                    <br>
                    Beauty begins with you.
                </div>

            </div>
        </body>
        </html>
    `;

    await mailer.sendMail({
        from: `"MakeupStoreBeauty" <${process.env.GMAIL_USER}>`,
        to: email,
        subject: "Mã xác minh tài khoản MakeupStoreBeauty",
        html
    });
}

function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

module.exports = {
    sendVerificationEmail
};