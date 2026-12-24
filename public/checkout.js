"use strict";

(() => {
    const CART_KEY = "ms_cart";

    // Ảnh QR MoMo cá nhân.
    const MOMO_QR_IMAGE = "/images/momo-receive-qr.jpg";

    const PLACEHOLDER =
        "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=700&q=80";

    const $ = (selector) => document.querySelector(selector);

    let currentUser = null;
    let isSubmitting = false;

    const money = (amount) =>
        new Intl.NumberFormat("vi-VN", {
            style: "currency",
            currency: "VND",
            maximumFractionDigits: 0
        }).format(Number(amount) || 0);

    const escapeHtml = (value) =>
        String(value ?? "").replace(/[&<>"']/g, (ch) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[ch]);

    const unwrapResult = (result) => result?.data || result;

    const isAdminUser = (user) =>
        String(user?.role || "").toLowerCase() === "admin";

    /* =====================================================
       GIỎ HÀNG
    ===================================================== */

    function readCart() {
        try {
            const raw = localStorage.getItem(CART_KEY);
            const parsed = raw ? JSON.parse(raw) : [];

            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function clearCart() {
        localStorage.setItem(CART_KEY, "[]");
    }

    function validateCart(cart) {
        if (!Array.isArray(cart) || cart.length === 0) {
            return false;
        }

        return cart.every((item) => {
            const quantity = Number(item.quantity);
            const price = Number(item.price);

            return (
                item.id !== undefined &&
                item.id !== null &&
                Number.isInteger(quantity) &&
                quantity > 0 &&
                Number.isFinite(price) &&
                price >= 0
            );
        });
    }

    /* =====================================================
       API
    ===================================================== */

    async function api(url, options = {}) {
        const headers = {
            ...(options.body
                ? { "Content-Type": "application/json" }
                : {}),
            ...(options.headers || {})
        };

        const response = await fetch(url, {
            ...options,
            headers,
            credentials: "same-origin"
        });

        const responseText = await response.text();

        let data = {};

        if (responseText) {
            try {
                data = JSON.parse(responseText);
            } catch {
                data = {
                    message: responseText
                };
            }
        }

        if (!response.ok || data.success === false) {
            throw new Error(
                data.message ||
                data.error ||
                `Lỗi máy chủ (${response.status})`
            );
        }

        return data;
    }

    /* =====================================================
       HIỂN THỊ THÔNG BÁO
    ===================================================== */

    function showAlert(message) {
        const el = $("#co-alert");

        if (!el) return;

        if (!message) {
            el.hidden = true;
            el.textContent = "";
            return;
        }

        el.textContent = message;
        el.hidden = false;

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    /* =====================================================
       CHUYỂN ĐỔI MÀN HÌNH
    ===================================================== */

    function showSection(activeId) {
        [
            "co-loading",
            "co-auth-notice",
            "co-empty",
            "co-momo",
            "co-result",
            "co-layout"
        ].forEach((id) => {
            const el = $("#" + id);

            if (el) {
                el.hidden = id !== activeId;
            }
        });
    }

    /* =====================================================
       MÀN HÌNH KẾT QUẢ
    ===================================================== */

    function showResult({
        eyebrow,
        title,
        description,
        orderId,
        method,
        total
    }) {
        showAlert("");

        const eyebrowEl = $("#co-result-eyebrow");
        const titleEl = $("#co-result-title");
        const descEl = $("#co-result-desc");
        const meta = $("#co-result-meta");

        if (eyebrowEl) {
            eyebrowEl.textContent =
                eyebrow || "XÁC NHẬN ĐƠN HÀNG";
        }

        if (titleEl) {
            titleEl.textContent = title || "";
        }

        if (descEl) {
            descEl.textContent = description || "";
        }

        if (orderId && meta) {
            meta.hidden = false;

            const orderIdEl = $("#co-result-order-id");
            const methodEl = $("#co-result-method");
            const totalEl = $("#co-result-total");

            if (orderIdEl) {
                orderIdEl.textContent =
                    "#" + String(orderId).slice(0, 8);
            }

            if (methodEl) {
                methodEl.textContent = method || "COD";
            }

            if (totalEl) {
                totalEl.textContent = money(total);
            }
        } else if (meta) {
            meta.hidden = true;
        }

        showSection("co-result");
    }

    /* =====================================================
       TÍNH TIỀN
    ===================================================== */

    function calcTotals(cart) {
        const count = cart.reduce(
            (sum, item) =>
                sum + Number(item.quantity || 0),
            0
        );

        const total = cart.reduce(
            (sum, item) =>
                sum +
                Number(item.price || 0) *
                Number(item.quantity || 0),
            0
        );

        return {
            count,
            total
        };
    }

    /* =====================================================
       HIỂN THỊ GIỎ HÀNG
    ===================================================== */

    function renderCart(cart) {
        const { count, total } = calcTotals(cart);

        const countEl = $("#co-subtitle-count");
        const subtitleTotalEl = $("#co-subtitle-total");
        const subtotalEl = $("#co-subtotal");
        const grandTotalEl = $("#co-grand-total");
        const itemsEl = $("#co-items");

        if (countEl) {
            countEl.textContent = String(count);
        }

        if (subtitleTotalEl) {
            subtitleTotalEl.textContent = money(total);
        }

        if (subtotalEl) {
            subtotalEl.textContent = money(total);
        }

        if (grandTotalEl) {
            grandTotalEl.textContent = money(total);
        }

        if (!itemsEl) return;

        itemsEl.innerHTML = cart.map((item) => {
            const qty = Number(item.quantity || 0);

            const lineTotal =
                Number(item.price || 0) * qty;

            const imgSrc =
                item.image_url || PLACEHOLDER;

            return `
                <div class="co-item">
                    <img
                        src="${escapeHtml(imgSrc)}"
                        onerror="this.onerror=null;this.src='${PLACEHOLDER}'"
                        alt="${escapeHtml(item.name)}"
                    />

                    <div class="co-item-info">
                        <div class="co-item-brand">
                            ${escapeHtml(item.brand_name || "")}
                        </div>

                        <div class="co-item-name">
                            ${escapeHtml(item.name)}
                        </div>

                        <div class="co-item-qty">
                            Số lượng: ${qty}
                        </div>
                    </div>

                    <div class="co-item-price">
                        ${money(lineTotal)}
                    </div>
                </div>
            `;
        }).join("");
    }

    /* =====================================================
       PHƯƠNG THỨC THANH TOÁN
    ===================================================== */

    function getSelectedMethod() {
        return (
            document.querySelector(
                'input[name="paymentMethod"]:checked'
            )?.value === "momo"
                ? "momo"
                : "cod"
        );
    }

    function updatePaymentUI() {
        const method = getSelectedMethod();
        const isMoMo = method === "momo";

        document.querySelectorAll(
            "[data-payment-card]"
        ).forEach((card) => {
            const active =
                card.dataset.paymentCard === method;

            card.classList.toggle(
                "is-selected",
                active && !isMoMo
            );

            card.classList.toggle(
                "is-momo-selected",
                active && isMoMo
            );
        });

        const btn = $("#checkoutSubmitBtn");

        if (btn && !isSubmitting) {
            btn.textContent = isMoMo
                ? "ĐẶT HÀNG & THANH TOÁN QUA MOMO"
                : "ĐẶT HÀNG COD";

            btn.classList.toggle("is-momo", isMoMo);
        }
    }

    /* =====================================================
       HIỂN THỊ QR MOMO CÁ NHÂN

       Không gọi MoMo Sandbox.
       Không tự xác nhận thanh toán.
    ===================================================== */

    function showMoMoPayment({ orderId, amount }) {
        showAlert("");

        const orderIdText =
            "#" + String(orderId).slice(0, 8);

        const orderIdEl = $("#co-momo-order-id");
        const amountEl = $("#co-momo-amount");
        const qrImage = $("#co-momo-qr-img");

        // HTML hiện tại dùng class co-momo-pending,
        // chưa có id co-momo-timer.
        // Vì vậy phải lấy phần tử dự phòng bằng class.
        const timer =
            $("#co-momo-timer") ||
            $(".co-momo-pending");

        const transferContent =
            $("#co-momo-transfer-content");

        const actions = $("#co-momo-actions");

        if (orderIdEl) {
            orderIdEl.textContent = orderIdText;
        }

        if (amountEl) {
            amountEl.textContent = money(amount);
        }

        if (transferContent) {
            transferContent.textContent =
                "MAKEUPSTORE " + String(orderId).slice(0, 8);
        }

        // Hiện màn hình QR trước khi tải ảnh.
        showSection("co-momo");

        if (timer) {
            timer.textContent = "Đang tải mã QR MoMo...";
        }

        if (actions) {
            actions.innerHTML = `
                <a href="/?open=orders" class="co-btn-secondary">
                    XEM ĐƠN HÀNG CỦA TÔI
                </a>
            `;
        }

        if (!qrImage) {
            if (timer) {
                timer.textContent =
                    "Không tìm thấy phần tử ảnh QR trong checkout.html. " +
                    "Vui lòng kiểm tra id co-momo-qr-img.";
            }

            console.error(
                "Không tìm thấy #co-momo-qr-img trong checkout.html"
            );

            return;
        }

        qrImage.hidden = false;
        qrImage.alt = "Mã QR nhận tiền MoMo";

        // Xóa sự kiện cũ trước khi gắn sự kiện mới.
        qrImage.onload = () => {
            qrImage.hidden = false;

            if (timer) {
                timer.textContent =
                    "Vui lòng quét mã QR bằng MoMo. " +
                    "Kiểm tra đúng tên người nhận và số tiền trước khi chuyển khoản.";
            };
        };

        qrImage.onerror = () => {
            qrImage.hidden = true;

            if (timer) {
                timer.textContent =
                    "Không tải được ảnh QR. Hãy kiểm tra file " +
                    "public/images/momo-receive-qr.jpg và cấu hình express.static.";
            }

            console.error(
                "Không tải được ảnh QR:",
                MOMO_QR_IMAGE
            );
        };

        // Tải ảnh QR từ thư mục public/images.
        qrImage.src = MOMO_QR_IMAGE;
    }

    /* =====================================================
       KHỞI TẠO TRANG CHECKOUT
    ===================================================== */

    async function initCheckout() {
        showSection("co-loading");

        try {
            const result = await api("/api/auth/me");
            const data = unwrapResult(result);

            currentUser = data.user || null;
        } catch {
            currentUser = null;
        }

        // Chưa đăng nhập.
        if (!currentUser) {
            const eyebrow = $("#co-auth-eyebrow");
            const title = $("#co-auth-title");
            const desc = $("#co-auth-desc");
            const action = $("#co-auth-action");

            if (eyebrow) {
                eyebrow.textContent = "CHƯA ĐĂNG NHẬP";
            }

            if (title) {
                title.textContent = "Vui lòng đăng nhập";
            }

            if (desc) {
                desc.textContent =
                    "Bạn cần đăng nhập tài khoản khách hàng trước khi thanh toán.";
            }

            if (action) {
                action.href = "/?open=login";
                action.textContent = "ĐĂNG NHẬP NGAY";
            }

            showSection("co-auth-notice");
            return;
        }

        // Không cho tài khoản Admin đặt hàng.
        if (isAdminUser(currentUser)) {
            const eyebrow = $("#co-auth-eyebrow");
            const title = $("#co-auth-title");
            const desc = $("#co-auth-desc");
            const action = $("#co-auth-action");

            if (eyebrow) {
                eyebrow.textContent = "QUẢN TRỊ VIÊN";
            }

            if (title) {
                title.textContent = "Không thể đặt hàng";
            }

            if (desc) {
                desc.textContent =
                    "Tài khoản Quản trị không sử dụng chức năng mua hàng.";
            }

            if (action) {
                action.href = "/";
                action.textContent = "VỀ TRANG CHỦ";
            }

            showSection("co-auth-notice");
            return;
        }

        const cart = readCart();

        if (!cart.length) {
            showSection("co-empty");
            return;
        }

        if (!validateCart(cart)) {
            showAlert(
                "Giỏ hàng có dữ liệu không hợp lệ. Vui lòng kiểm tra lại."
            );

            showSection("co-layout");
            return;
        }

        renderCart(cart);

        const nameInput = $("#shippingName");
        const phoneInput = $("#shippingPhone");

        const userName =
            currentUser.fullName ||
            currentUser.full_name ||
            "";

        if (
            nameInput &&
            !nameInput.value &&
            userName
        ) {
            nameInput.value = userName;
        }

        if (
            phoneInput &&
            !phoneInput.value &&
            currentUser.phone
        ) {
            phoneInput.value = currentUser.phone;
        }

        updatePaymentUI();

        showSection("co-layout");
    }

    /* =====================================================
       ĐỔI PHƯƠNG THỨC THANH TOÁN
    ===================================================== */

    $("#checkoutForm")?.addEventListener(
        "change",
        (event) => {
            if (event.target.name === "paymentMethod") {
                updatePaymentUI();
            }
        }
    );

    /* =====================================================
       GỬI ĐƠN HÀNG
    ===================================================== */

    $("#checkoutForm")?.addEventListener(
        "submit",
        async (event) => {
            event.preventDefault();

            if (isSubmitting) return;

            showAlert("");

            if (!currentUser) {
                showAlert(
                    "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
                );
                return;
            }

            const cart = readCart();

            if (!cart.length) {
                showSection("co-empty");
                return;
            }

            if (!validateCart(cart)) {
                showAlert(
                    "Giỏ hàng không hợp lệ. Vui lòng tải lại trang và kiểm tra."
                );
                return;
            }

            const shippingName =
                $("#shippingName")?.value.trim() || "";

            const shippingPhone =
                $("#shippingPhone")?.value.trim() || "";

            const shippingAddress =
                $("#shippingAddress")?.value.trim() || "";

            const paymentMethod = getSelectedMethod();

            if (!shippingName) {
                showAlert(
                    "Vui lòng nhập họ và tên người nhận."
                );

                $("#shippingName")?.focus();
                return;
            }

            if (
                !shippingPhone ||
                !/^[\d\s+\-().]{8,30}$/.test(shippingPhone)
            ) {
                showAlert(
                    "Vui lòng nhập số điện thoại nhận hàng hợp lệ."
                );

                $("#shippingPhone")?.focus();
                return;
            }

            if (!shippingAddress) {
                showAlert(
                    "Vui lòng nhập địa chỉ giao hàng."
                );

                $("#shippingAddress")?.focus();
                return;
            }

            const submitBtn = $("#checkoutSubmitBtn");

            if (!submitBtn) {
                showAlert(
                    "Không tìm thấy nút đặt hàng."
                );
                return;
            }

            isSubmitting = true;

            submitBtn.disabled = true;
            submitBtn.textContent = "ĐANG TẠO ĐƠN HÀNG...";

            let createdOrderId = null;
            let finalAmount = calcTotals(cart).total;

            try {
                const payload = {
                    shippingName,
                    shippingPhone,
                    shippingAddress,
                    paymentMethod,

                    items: cart.map((item) => ({
                        productId: item.id,
                        quantity: Number(item.quantity)
                    }))
                };

                // 1. Tạo đơn hàng qua backend/SOAP.
                const orderResult = await api(
                    "/api/orders",
                    {
                        method: "POST",
                        body: JSON.stringify(payload)
                    }
                );

                const orderData = unwrapResult(orderResult);

                const orderId =
                    orderData.orderId ||
                    orderData.order?.id ||
                    orderData.id;

                if (!orderId) {
                    throw new Error(
                        "Không nhận được mã đơn hàng từ máy chủ."
                    );
                }

                createdOrderId = orderId;

                finalAmount =
                    orderData.totalAmount ??
                    orderData.order?.total_amount ??
                    finalAmount;

                // 2. COD: hoàn tất đặt hàng.
                if (paymentMethod === "cod") {
                    clearCart();

                    showResult({
                        eyebrow: "ĐẶT HÀNG THÀNH CÔNG",
                        title: "Cảm ơn bạn đã đặt hàng!",
                        description:
                            "Đặt hàng COD thành công! Bạn sẽ thanh toán tiền mặt khi nhận hàng.",
                        orderId,
                        method: "COD (Khi nhận hàng)",
                        total: finalAmount
                    });

                    return;
                }

                // 3. MoMo: hiển thị QR cá nhân.
                // Không gọi MoMo Sandbox.
                // Không gọi mock-confirm.
                // Không tự đánh dấu đã thanh toán.

                clearCart();

                showMoMoPayment({
                    orderId,
                    amount: finalAmount
                });

            } catch (error) {
                console.error("CHECKOUT ERROR:", error);

                // Nếu đơn MoMo đã được tạo nhưng có lỗi hiển thị,
                // không tạo đơn lần thứ hai.
                if (
                    createdOrderId &&
                    paymentMethod === "momo"
                ) {
                    clearCart();

                    showResult({
                        eyebrow: "CHỜ THANH TOÁN MOMO",
                        title: "Đơn hàng đã được tạo",
                        description:
                            "Đơn hàng đã được tạo nhưng chưa hiển thị được mã QR. " +
                            "Bạn có thể kiểm tra đơn hàng trong mục Đơn hàng của tôi.",
                        orderId: createdOrderId,
                        method: "Ví MoMo",
                        total: finalAmount
                    });

                    return;
                }

                showAlert(
                    error.message ||
                    "Không thể tạo đơn hàng. Vui lòng thử lại."
                );

            } finally {
                isSubmitting = false;

                submitBtn.disabled = false;

                updatePaymentUI();
            }
        }
    );

    /* =====================================================
       CHẠY TRANG
    ===================================================== */

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initCheckout
        );
    } else {
        initCheckout();
    }
})();