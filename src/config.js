
require("dotenv").config();

module.exports = {
  port: Number(process.env.PORT || 3001),
  baseUrl: process.env.BASE_URL || "http://localhost:3001",

  db: {
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    driver: "msnodesqlv8",
    options: {
      trustedConnection: true,
      trustServerCertificate: true
    }
  }
};
