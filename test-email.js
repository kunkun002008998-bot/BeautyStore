
require("dotenv").config();

const {
    verifyEmailConnection,
    sendVerificationEmail
} = require("./src/services/email");

async function testEmail() {
    try {
        console.log("Đang kiểm tra kết nối Gmail OAuth2...");

        await verifyEmailConnection();

        console.log("KẾT NỐI GMAIL THÀNH CÔNG!");

        // Chỉ gửi email thử khi bạn muốn kiểm tra gửi OTP thật.
        // Thay bằng Gmail của bạn.
        const email = "your_email@gmail.com";

        await sendVerificationEmail(
            email,
            "MakeupStore Test",
            "123456"
        );

        console.log("GỬI EMAIL THÀNH CÔNG!");
    } catch (error) {
        console.error("GMAIL TEST FAILED:");
        console.error("Message:", error.message);
        console.error("Code:", error.code);
        console.error("Response:", error.response);
        console.error("Response Code:", error.responseCode);
    }
}

testEmail();
