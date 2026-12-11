
const jwt = require("jsonwebtoken");
const { jwtSecret } = require("../config");

// =====================================================
// MIDDLEWARE XÁC THỰC JWT
// =====================================================

function auth(required = true) {
    return (req, res, next) => {
        try {
            const authorization = req.headers.authorization || "";

            // Lấy Token từ Header
            const token = authorization.startsWith("Bearer ")
                ? authorization.slice(7).trim()
                : null;

            // Không có Token
            if (!token) {
                if (!required) {
                    req.user = null;
                    return next();
                }

                return res.status(401).json({
                    success: false,
                    message: "Vui lòng đăng nhập để tiếp tục."
                });
            }

            // Kiểm tra Token
            const decoded = jwt.verify(token, jwtSecret);

            // Kiểm tra dữ liệu người dùng trong Token
            if (!decoded.id || !decoded.email || !decoded.role) {
                return res.status(401).json({
                    success: false,
                    message: "Thông tin đăng nhập không hợp lệ."
                });
            }

            // Lưu thông tin người dùng vào Request
            req.user = {
                id: decoded.id,
                email: decoded.email,
                role: decoded.role
            };

            next();

        } catch (error) {
            if (error.name === "TokenExpiredError") {
                return res.status(401).json({
                    success: false,
                    message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
                });
            }

            return res.status(401).json({
                success: false,
                message: "Token không hợp lệ. Vui lòng đăng nhập lại."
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

    if (String(req.user.role).toLowerCase() !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Bạn không có quyền truy cập chức năng này."
        });
    }

    next();
};

module.exports = auth;
