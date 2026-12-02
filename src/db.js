
const sql = require("mssql/msnodesqlv8");

// Đọc cấu hình từ file .env
require("dotenv").config();

const server = process.env.DB_SERVER || "localhost";
const database = process.env.DB_NAME || "MakeupStoreBeauty";
const driver =
  process.env.DB_ODBC_DRIVER || "ODBC Driver 18 for SQL Server";

const authMode = String(process.env.DB_AUTH || "windows").toLowerCase();
const trusted = authMode === "windows";

const asBoolean = (value) =>
  ["1", "true", "yes", "on"].includes(
    String(value).toLowerCase()
  );

const encrypt = asBoolean(process.env.DB_ENCRYPT || "yes");
const trustServerCertificate = asBoolean(
  process.env.DB_TRUST_SERVER_CERTIFICATE || "yes"
);

const brace = (value) =>
  `{${String(value).replace(/}/g, "}}")}}`;

// Tạo chuỗi kết nối ODBC
const odbcParts = [
  `Driver=${brace(driver)}`,
  `Server=${brace(server)}`,
  `Database=${brace(database)}`
];

if (trusted) {
  odbcParts.push("Trusted_Connection=Yes");
} else {
  odbcParts.push(`UID=${brace(process.env.DB_USER || "")}`);
  odbcParts.push(`PWD=${brace(process.env.DB_PASSWORD || "")}`);
}

odbcParts.push(`Encrypt=${encrypt ? "Yes" : "No"}`);
odbcParts.push(
  `TrustServerCertificate=${trustServerCertificate ? "Yes" : "No"}`
);

const config = {
  connectionString: `${odbcParts.join(";")};`,
  options: {
    useUTC: false
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  },
  connectionTimeout: Number(
    process.env.DB_CONNECTION_TIMEOUT || 15000
  ),
  requestTimeout: Number(
    process.env.DB_REQUEST_TIMEOUT || 30000
  )
};

// Quản lý kết nối SQL Server
let poolPromise = null;

async function getPool() {
  if (!poolPromise) {
    const pool = new sql.ConnectionPool(config);

    pool.on("error", (error) => {
      console.error("SQL Server pool error:", error);
    });

    poolPromise = pool.connect().catch((error) => {
      poolPromise = null;

      console.error("SQL Server connection failed:");
      console.dir(error, { depth: 10 });

      throw error;
    });
  }

  return poolPromise;
}

// Chuyển dấu ? thành tham số SQL an toàn
function parameterize(statement, values = []) {
  let index = 0;
  let inSingle = false;
  let inDouble = false;
  let output = "";

  for (let i = 0; i < statement.length; i++) {
    const char = statement[i];

    if (char === "'" && !inDouble) {
      if (inSingle && statement[i + 1] === "'") {
        output += "''";
        i++;
        continue;
      }

      inSingle = !inSingle;
    } else if (char === '"' && !inSingle) {
      inDouble = !inDouble;
    }

    if (char === "?" && !inSingle && !inDouble) {
      if (index >= values.length) {
        throw new Error(
          "SQL parameter count mismatch: not enough values supplied."
        );
      }

      output += `@appParam${index}`;
      index++;
    } else {
      output += char;
    }
  }

  if (index !== values.length) {
    throw new Error(
      `SQL parameter count mismatch: expected ${index}, received ${values.length}.`
    );
  }

  return output;
}

// Gắn tham số vào SQL Request
function bindParameters(request, values = []) {
  values.forEach((value, index) => {
    if (value === null || value === undefined) {
      request.input(
        `appParam${index}`,
        sql.NVarChar(sql.MAX),
        null
      );
    } else if (typeof value === "string") {
      request.input(
        `appParam${index}`,
        sql.NVarChar(sql.MAX),
        value
      );
    } else {
      request.input(`appParam${index}`, value);
    }
  });
}

// Thực thi truy vấn
async function run(statement, values = [], transaction = null) {
  const pool = transaction ? null : await getPool();

  const request = transaction
    ? new sql.Request(transaction)
    : pool.request();

  bindParameters(request, values);

  const queryText = parameterize(statement, values);

  const isInsert = /^\s*INSERT\s+INTO\b/i.test(queryText);

  const finalText = isInsert
    ? `${queryText.replace(/;\s*$/, "")}; SELECT CAST(SCOPE_IDENTITY() AS BIGINT) AS insertId;`
    : queryText;

  const result = await request.query(finalText);

  if (isInsert) {
    const identityRows =
      result.recordsets?.[result.recordsets.length - 1] || [];

    const insertId =
      identityRows[0]?.insertId == null
        ? null
        : Number(identityRows[0].insertId);

    return [
      {
        insertId,
        affectedRows: (result.rowsAffected || []).reduce(
          (sum, count) => sum + count,
          0
        )
      },
      result.recordsets?.[0] || []
    ];
  }

  if (/^\s*(UPDATE|DELETE|MERGE)\b/i.test(queryText)) {
    return [
      {
        affectedRows: (result.rowsAffected || []).reduce(
          (sum, count) => sum + count,
          0
        )
      },
      result.recordset || []
    ];
  }

  return [result.recordset || [], result];
}

// Các hàm phục vụ những module khác
const db = {
  query: (statement, values = []) =>
    run(statement, values),

  execute: (statement, values = []) =>
    run(statement, values),

  connect: getPool,

  async getConnection() {
    const pool = await getPool();
    const transaction = new sql.Transaction(pool);

    return {
      beginTransaction: () =>
        transaction.begin(sql.ISOLATION_LEVEL.READ_COMMITTED),

      query: (statement, values = []) =>
        run(statement, values, transaction),

      execute: (statement, values = []) =>
        run(statement, values, transaction),

      commit: () => transaction.commit(),

      rollback: () => transaction.rollback(),

      release() {
        // Kết nối được quản lý bởi connection pool.
      }
    };
  },

  async close() {
    if (poolPromise) {
      const pool = await poolPromise.catch(() => null);

      poolPromise = null;

      if (pool) {
        await pool.close();
      }
    }
  }
};

// EXPORT ĐẦY ĐỦ: sửa lỗi getPool is not a function
module.exports = {
  ...db,
  getPool,
  sql
};
