
require("dotenv").config();

const port = Number(process.env.PORT || 3001);

const baseUrl = String(
    process.env.BASE_URL ||
    process.env.APP_BASE_URL ||
    `http://localhost:${port}`
).replace(/\/$/, "");

const jwtSecret =
    process.env.JWT_SECRET ||
    process.env.JWT_SECRET_KEY;

const soapInternalToken = process.env.SOAP_INTERNAL_TOKEN;

if (!jwtSecret) {
    throw new Error("Thiếu JWT_SECRET trong file .env");
}

if (!soapInternalToken) {
    throw new Error("Thiếu SOAP_INTERNAL_TOKEN trong file .env");
}

module.exports = {
    port,
    baseUrl,
    jwtSecret,
    soapInternalToken,

    db: {
        server: process.env.DB_SERVER,

        database:
            process.env.DB_DATABASE ||
            "MakeupStoreBeauty",

        driver: "msnodesqlv8",

        options: {
            trustedConnection: true,
            trustServerCertificate: true
        }
    }
};
