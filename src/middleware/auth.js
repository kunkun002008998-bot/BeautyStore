
/*
=====================================================
 AUTH MIDDLEWARE - EXPRESS SESSION

 Đã loại bỏ hoàn toàn:
 - jsonwebtoken
 - jwt.verify()
 - jwtSecret
 - Bearer Token

 Sử dụng:
 - req.session.user

 Cách sử dụng:

 auth()       : Bắt buộc đăng nhập
 auth(false)  : Không bắt buộc đăng nhập
=====================================================
*/

function auth(required = true) {

    return (req, res, next) => {

        // 1. Kiểm tra Session đã được cấu hình
        if (!req.session) {
            console.error(
                "AUTH ERROR: Express Session chưa được cấu hình trong server.js."
            );

            return res.status(500).json({
                success: false,
                message: "Hệ thống xác thực chưa được cấu hình."
            });
        }


        // 2. Lấy thông tin người dùng từ Session
        const user = req.session.user || null;


        // 3. Nếu người dùng đã đăng nhập
        if (user) {

            // Gắn thông tin người dùng vào request
            req.user = user;

            // Cho phép tiếp tục
            return next();
        }


        // 4. Nếu route không yêu cầu đăng nhập
        if (!required) {

            req.user = null;

            return next();
        }


        // 5. Nếu bắt buộc đăng nhập nhưng chưa có Session
        return res.status(401).json({
            success: false,
            message: "Vui lòng đăng nhập để tiếp tục."
        });

    };
}


// =====================================================
// EXPORT MIDDLEWARE
// =====================================================

module.exports = auth;
