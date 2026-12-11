
require("dotenv").config();

const jwtSecret =
    process.env.JWT_SECRET ||
    process.env.JWT_SECRET_KEY;

if (!jwtSecret) {
    throw new Error(
        "Thiếu JWT_SECRET trong file .env"
    );
}

module.exports = {
    port: Number(process.env.PORT || 3001),

    baseUrl:
        process.env.BASE_URL ||
        "http://localhost:3001",

    jwtSecret,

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
