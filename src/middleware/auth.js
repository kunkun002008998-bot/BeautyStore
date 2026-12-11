const jwt = require("jsonwebtoken");
const { jwtSecret } = require("../config");
const { getPool, sql } = require("../db");

// =====================================================
// MIDDLEWARE XÁC THỰC (HỖ TRỢ SESSION & JWT)
// =====================================================

function auth(required = true) {
  return async (req, res, next) => {
    try {
      let candidate = null;

      // 1. Lấy thông tin từ Session (luồng chính của routes/auth.js)
      if (req.session && req.session.user && req.session.user.id) {
        candidate = req.session.user;
      } else {
        // 2. Dự phòng: Lấy Token từ Header Authorization
        const authorization = req.headers.authorization || "";
        const token = authorization.startsWith("Bearer ")
          ? authorization.slice(7).trim()
          : null;

        if (token) {
          const decoded = jwt.verify(token, jwtSecret);
          if (decoded && decoded.id && decoded.email) {
            candidate = {
              id: decoded.id,
              email: decoded.email,
              role: decoded.role || "customer"
            };
          }
        }
      }

      if (!candidate) {
        if (!required) {
          req.user = null;
          return next();
        }
        return res.status(401).json({
          success: false,
          message: "Vui lòng đăng nhập để tiếp tục."
        });
      }

      // 3. Đối chiếu trạng thái và role mới nhất từ bảng dbo.Users
      const pool = await getPool();
      const result = await pool
        .request()
        .input("id", sql.UniqueIdentifier, candidate.id)
        .query("SELECT TOP 1 id, full_name, email, role, is_active FROM dbo.Users WHERE id = @id");

      const dbUser = result.recordset[0];
      if (!dbUser || !dbUser.is_active) {
        if (req.session) req.session.user = null;
        return res.status(401).json({
          success: false,
          message: "Tài khoản không tồn tại hoặc đã bị khóa."
        });
      }

      const currentUser = {
        id: dbUser.id,
        full_name: dbUser.full_name,
        email: dbUser.email,
        role: dbUser.role
      };

      if (req.session && req.session.user) {
        req.session.user = currentUser;
      }

      req.user = currentUser;
      return next();
    } catch (error) {
      if (error.name === "TokenExpiredError") {
        return res.status(401).json({
          success: false,
          message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
        });
      }
      return res.status(401).json({
        success: false,
        message: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại."
      });
    }
  };
}

// =====================================================
// MIDDLEWARE KIỂM TRA QUYỀN ADMIN
// =====================================================

auth.admin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Vui lòng đăng nhập."
    });
  }

  if (String(req.user.role || "").toLowerCase() !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Bạn không có quyền truy cập chức năng quản trị."
    });
  }

  return next();
};

module.exports = auth;
