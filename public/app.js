
"use strict";

/* =====================================================
   1. CẤU HÌNH CHUNG
===================================================== */

const $ = (selector) => document.querySelector(selector);

const money = (amount) => {
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0
    }).format(Number(amount) || 0);
};

const placeholder =
    "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=700&q=80";

const AUTH_API = {
    login: "/api/auth/login",
    register: "/api/auth/register",
    verify: "/api/auth/verify-otp",
    resend: "/api/auth/resend-otp",
    me: "/api/auth/me",
    logout: "/api/auth/logout"
};

const OTP_DURATION_SECONDS = 10 * 60;

let otpCountdownInterval = null;
let otpExpiresAt = 0;
let isResendingOtp = false;

/* =====================================================
   2. TRẠNG THÁI WEBSITE
===================================================== */

function readStorage(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : fallback;
    } catch {
        return fallback;
    }
}

const state = {
    products: [],
    page: 1,
    hasMore: true,
    loadingProducts: false,

    cart: readStorage("ms_cart", []),

    // Đăng nhập bằng Express Session
    user: null,

    // Gmail đang chờ xác minh OTP
    pendingEmail: "",

    meta: {
        categories: [],
        brands: []
    }
};

/* =====================================================
   3. HÀM TIỆN ÍCH
===================================================== */

function toast(message) {
    const element = $("#toast");

    if (!element) {
        console.log(message);
        return;
    }

    element.textContent = message;
    element.classList.add("show");

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
        element.classList.remove("show");
    }, 3000);
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[character];
    });
}

function normalizeId(value) {
    return Number(value);
}

function getUserName(user) {
    return (
        user?.fullName ||
        user?.full_name ||
        user?.email ||
        "Tài khoản"
    );
}

function unwrapResult(result) {
    return result?.data || result;
}

function scrollChatToBottom() {
    const chatMessages = $("#chatMessages");

    if (chatMessages) {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
}

/* =====================================================
   4. GỌI API BACKEND - EXPRESS SESSION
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

        // Gửi Session Cookie cùng request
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
   5. QUẢN LÝ SẢN PHẨM
===================================================== */

function productCard(product) {
    const image = product.image_url || placeholder;

    return `
        <article
            class="product-card"
            data-product="${normalizeId(product.id)}"
        >
            <div class="product-image">
                <img
                    loading="lazy"
                    src="${escapeHtml(image)}"
                    onerror="this.onerror=null;this.src='${placeholder}'"
                    alt="${escapeHtml(product.name)}"
                >

                <span class="tag">
                    ${product.is_featured ? "BESTSELLER" : "BEAUTY PICK"}
                </span>

                <button
                    class="add-quick"
                    data-add="${normalizeId(product.id)}"
                    type="button"
                >
                    + THÊM VÀO TÚI
                </button>
            </div>

            <div class="brand">
                ${escapeHtml(product.brand_name || "")}
            </div>

            <h3>
                ${escapeHtml(product.name)}
            </h3>

            <div class="price">
                ${money(product.price)}
            </div>
        </article>
    `;
}

// Tải danh mục và thương hiệu
async function loadMeta() {
    const result = await api("/api/products/meta");
    const data = unwrapResult(result);

    state.meta = {
        categories: data.categories || [],
        brands: data.brands || []
    };

    const categoryFilter = $("#categoryFilter");
    const brandFilter = $("#brandFilter");
    const brandList = $("#brandList");

    if (categoryFilter) {
        categoryFilter.innerHTML = `
            <option value="">Tất cả danh mục</option>

            ${state.meta.categories.map(category => `
                <option value="${escapeHtml(category.id)}">
                    ${escapeHtml(category.name)}
                </option>
            `).join("")}
        `;
    }

    if (brandFilter) {
        brandFilter.innerHTML = `
            <option value="">Tất cả thương hiệu</option>

            ${state.meta.brands.map(brand => `
                <option value="${escapeHtml(brand.id)}">
                    ${escapeHtml(brand.name)}
                </option>
            `).join("")}
        `;
    }

    if (brandList) {
        brandList.innerHTML = state.meta.brands
            .slice(0, 8)
            .map(brand => `
                <span>${escapeHtml(brand.name)}</span>
            `)
            .join("");
    }
}

// Tải sản phẩm
async function loadProducts(reset = true) {
    if (state.loadingProducts) return;
    if (!reset && !state.hasMore) return;

    const productGrid = $("#productGrid");
    const loadMoreButton = $("#loadMore");

    if (!productGrid) return;

    state.loadingProducts = true;

    if (reset) {
        state.page = 1;
        state.products = [];
        state.hasMore = true;

        productGrid.innerHTML = `
            <div class="loading">
                Đang tải sản phẩm...
            </div>
        `;
    } else if (loadMoreButton) {
        loadMoreButton.disabled = true;
        loadMoreButton.textContent = "ĐANG TẢI...";
    }

    try {
        const params = new URLSearchParams({
            page: String(state.page),
            limit: "24",
            search: $("#productSearch")?.value.trim() || "",
            category: $("#categoryFilter")?.value || "",
            brand: $("#brandFilter")?.value || ""
        });

        const result = await api("/api/products?" + params);
        const data = unwrapResult(result);

        const products = Array.isArray(data.items)
            ? data.items
            : Array.isArray(data.products)
                ? data.products
                : [];

        state.products = [
            ...state.products,
            ...products
        ];

        let displayProducts = [...products];

        const sortType = $("#sortFilter")?.value;

        if (sortType === "price-asc") {
            displayProducts.sort(
                (a, b) => Number(a.price) - Number(b.price)
            );
        }

        if (sortType === "price-desc") {
            displayProducts.sort(
                (a, b) => Number(b.price) - Number(a.price)
            );
        }

        if (displayProducts.length > 0) {
            productGrid.insertAdjacentHTML(
                "beforeend",
                displayProducts.map(productCard).join("")
            );
        }

        if ($("#resultCount")) {
            $("#resultCount").textContent =
                `Hiển thị ${state.products.length} sản phẩm`;
        }

        state.hasMore = products.length === 24;

        if (loadMoreButton) {
            loadMoreButton.style.display =
                state.hasMore ? "flex" : "none";
        }

        if (reset && products.length === 0) {
            productGrid.innerHTML = `
                <p class="loading">
                    Không tìm thấy sản phẩm phù hợp.
                </p>
            `;
        }

    } catch (error) {
        console.error("LOAD PRODUCTS ERROR:", error);

        if (reset) {
            productGrid.innerHTML = `
                <p class="loading">
                    Không tải được sản phẩm:
                    ${escapeHtml(error.message)}
                </p>
            `;
        }

        toast(error.message);

    } finally {
        state.loadingProducts = false;

        if (loadMoreButton) {
            loadMoreButton.disabled = false;
            loadMoreButton.textContent = "XEM THÊM";
        }
    }
}

// Xem chi tiết sản phẩm
async function showProduct(id) {
    try {
        const result = await api(
            "/api/products/" + encodeURIComponent(id)
        );

        const data = unwrapResult(result);
        const product = data.product || data;

        if (!product || !product.id) {
            throw new Error("Không tìm thấy sản phẩm.");
        }

        const image = product.image_url || placeholder;

        $("#productDetail").innerHTML = `
            <div class="detail">
                <img
                    src="${escapeHtml(image)}"
                    onerror="this.onerror=null;this.src='${placeholder}'"
                    alt="${escapeHtml(product.name)}"
                >

                <div>
                    <p class="eyebrow">
                        ${escapeHtml(product.brand_name || "")}
                    </p>

                    <h2>
                        ${escapeHtml(product.name)}
                    </h2>

                    <h3>
                        ${money(product.price)}
                    </h3>

                    <p>
                        ${escapeHtml(product.description || "")}
                    </p>

                    <p>
                        ${
                            Number(product.stock_quantity) > 0
                                ? `Còn ${product.stock_quantity} sản phẩm`
                                : "Tạm hết hàng"
                        }
                    </p>

                    <button
                        class="button dark full"
                        id="detailAdd"
                        type="button"
                        ${Number(product.stock_quantity) <= 0 ? "disabled" : ""}
                    >
                        THÊM VÀO TÚI
                    </button>
                </div>
            </div>
        `;

        $("#detailAdd").onclick = () => {
            addCart(product);
            closeAll();
        };

        openModal("productModal");

    } catch (error) {
        toast(error.message);
    }
}

/* =====================================================
   6. QUẢN LÝ GIỎ HÀNG
===================================================== */

function saveCart() {
    localStorage.setItem(
        "ms_cart",
        JSON.stringify(state.cart)
    );

    renderCart();
}

function addCart(product) {
    const productId = normalizeId(product.id);

    if (!Number.isInteger(productId) || productId <= 0) {
        return toast("Sản phẩm không hợp lệ.");
    }

    const stock = Number(
        product.stock_quantity ?? product.stock ?? 0
    );

    if (stock <= 0) {
        return toast("Sản phẩm hiện đã hết hàng.");
    }

    const found = state.cart.find(
        item => normalizeId(item.id) === productId
    );

    if (found) {
        if (found.quantity >= stock) {
            return toast("Số lượng vượt quá tồn kho.");
        }

        found.quantity++;

    } else {
        state.cart.push({
            id: productId,
            name: product.name,

            brand_name:
                product.brand_name ||
                product.brand ||
                "",

            price: Number(product.price) || 0,

            image_url:
                product.image_url ||
                product.image ||
                placeholder,

            quantity: 1
        });
    }

    saveCart();
    toast("Đã thêm vào túi hàng.");
}

function renderCart() {
    const cartCount = $("#cartCount");
    const cartItems = $("#cartItems");
    const cartTotal = $("#cartTotal");

    if (!cartCount || !cartItems || !cartTotal) return;

    const count = state.cart.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
    );

    cartCount.textContent = count;

    cartItems.innerHTML = state.cart.map(item => `
        <div class="cart-line">
            <img
                src="${escapeHtml(item.image_url || placeholder)}"
                onerror="this.onerror=null;this.src='${placeholder}'"
                alt="${escapeHtml(item.name)}"
            >

            <div>
                <b>${escapeHtml(item.name)}</b>

                <p>
                    ${escapeHtml(item.brand_name || "")}
                </p>

                <p>
                    ${money(item.price)}
                </p>

                <button
                    data-dec="${normalizeId(item.id)}"
                    type="button"
                >
                    −
                </button>

                ${Number(item.quantity)}

                <button
                    data-inc="${normalizeId(item.id)}"
                    type="button"
                >
                    +
                </button>
            </div>

            <button
                data-remove="${normalizeId(item.id)}"
                type="button"
            >
                ×
            </button>
        </div>
    `).join("") || "<p>Túi hàng đang trống.</p>";

    const total = state.cart.reduce(
        (sum, item) => {
            return sum +
                Number(item.price) * Number(item.quantity);
        },
        0
    );

    cartTotal.textContent = money(total);
}

// Tăng, giảm và xóa sản phẩm
$("#cartItems")?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    const id = normalizeId(
        button.dataset.inc ||
        button.dataset.dec ||
        button.dataset.remove
    );

    const item = state.cart.find(
        product => normalizeId(product.id) === id
    );

    if (!item) return;

    if (button.dataset.inc) {
        const product = state.products.find(
            p => normalizeId(p.id) === id
        );

        const stock = Number(
            product?.stock_quantity ?? product?.stock ?? 999999
        );

        if (item.quantity >= stock) {
            return toast("Số lượng vượt quá tồn kho.");
        }

        item.quantity++;
    }

    if (button.dataset.dec) {
        item.quantity--;
    }

    if (button.dataset.remove || item.quantity <= 0) {
        state.cart = state.cart.filter(
            product => normalizeId(product.id) !== id
        );
    }

    saveCart();
});

/* =====================================================
   7. SỰ KIỆN SẢN PHẨM
===================================================== */

$("#productGrid")?.addEventListener("click", (event) => {
    const addButton = event.target.closest("[data-add]");

    if (addButton) {
        event.stopPropagation();

        const id = normalizeId(addButton.dataset.add);

        const product = state.products.find(
            item => normalizeId(item.id) === id
        );

        if (product) {
            addCart(product);
        }

        return;
    }

    const card = event.target.closest("[data-product]");

    if (card) {
        showProduct(card.dataset.product);
    }
});

/* =====================================================
   8. TÌM KIẾM, LỌC VÀ SẮP XẾP
===================================================== */

$("#searchToggle")?.addEventListener("click", () => {
    $("#searchBar")?.classList.toggle("hidden");

    if (!$("#searchBar")?.classList.contains("hidden")) {
        $("#searchInput")?.focus();
    }
});

function searchProducts() {
    const productSearch = $("#productSearch");
    const searchInput = $("#searchInput");

    if (productSearch && searchInput) {
        productSearch.value = searchInput.value.trim();
    }

    loadProducts();

    $("#products")?.scrollIntoView({
        behavior: "smooth"
    });
}

$("#searchGo")?.addEventListener("click", searchProducts);

$("#searchInput")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        searchProducts();
    }
});

$("#productSearch")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        loadProducts();
    }
});

[
    "categoryFilter",
    "brandFilter",
    "sortFilter"
].forEach(id => {
    $("#" + id)?.addEventListener("change", () => {
        loadProducts();
    });
});

$("#loadMore")?.addEventListener("click", () => {
    if (!state.loadingProducts && state.hasMore) {
        state.page++;
        loadProducts(false);
    }
});

/* =====================================================
   9. MODAL VÀ DRAWER
===================================================== */

function closeAll() {
    document.querySelectorAll(".modal").forEach(element => {
        element.classList.remove("show");
    });

    $("#overlay")?.classList.remove("show");
    $("#cartDrawer")?.classList.remove("open");
}

function openModal(id) {
    closeAll();

    const modal = $("#" + id);

    if (!modal) {
        console.error("Không tìm thấy modal:", id);
        return;
    }

    $("#overlay")?.classList.add("show");
    modal.classList.add("show");
}

$("#cartBtn")?.addEventListener("click", () => {
    closeAll();

    $("#overlay")?.classList.add("show");
    $("#cartDrawer")?.classList.add("open");
});

$("#overlay")?.addEventListener("click", closeAll);

document.querySelectorAll("[data-close]").forEach(element => {
    element.addEventListener("click", closeAll);
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeAll();
    }
});

/* =====================================================
   10. ĐẾM NGƯỢC OTP
===================================================== */

function stopOtpCountdown() {
    if (otpCountdownInterval) {
        clearInterval(otpCountdownInterval);
        otpCountdownInterval = null;
    }

    otpExpiresAt = 0;
}

function startOtpCountdown(durationSeconds = OTP_DURATION_SECONDS) {
    stopOtpCountdown();

    const countdown = $("#otpCountdown");
    const resendButton = $("#resendOtpBtn");

    if (!countdown || !resendButton) {
        console.warn(
            "Thiếu #otpCountdown hoặc #resendOtpBtn trong index.html."
        );
        return;
    }

    const duration = Math.max(
        0,
        Number(durationSeconds) || OTP_DURATION_SECONDS
    );

    otpExpiresAt = Date.now() + duration * 1000;

    resendButton.classList.add("hidden");
    resendButton.disabled = true;
    resendButton.textContent = "GỬI LẠI MÃ OTP";

    function updateCountdown() {
        const remaining = Math.max(
            0,
            Math.ceil((otpExpiresAt - Date.now()) / 1000)
        );

        const minutes = String(
            Math.floor(remaining / 60)
        ).padStart(2, "0");

        const seconds = String(
            remaining % 60
        ).padStart(2, "0");

        if (remaining > 0) {
            countdown.textContent =
                `Mã OTP còn hiệu lực: ${minutes}:${seconds}`;

            resendButton.classList.add("hidden");
            resendButton.disabled = true;

            return;
        }

        countdown.textContent =
            "Mã OTP đã hết hạn. Bạn có thể gửi lại mã mới.";

        stopOtpCountdown();

        resendButton.classList.remove("hidden");
        resendButton.disabled = false;
    }

    updateCountdown();

    otpCountdownInterval = setInterval(
        updateCountdown,
        1000
    );
}

/* =====================================================
   11. GỬI LẠI OTP
===================================================== */

$("#resendOtpBtn")?.addEventListener("click", async () => {
    const email = (
        state.pendingEmail ||
        $("#verifyEmail")?.value ||
        ""
    ).trim().toLowerCase();

    if (!email) {
        return toast("Không tìm thấy địa chỉ Gmail.");
    }

    if (otpExpiresAt && Date.now() < otpExpiresAt) {
        return toast("Mã OTP hiện tại vẫn còn hiệu lực.");
    }

    if (isResendingOtp) return;

    const button = $("#resendOtpBtn");

    isResendingOtp = true;

    button.disabled = true;
    button.textContent = "ĐANG GỬI MÃ MỚI...";

    try {
        const result = await api(AUTH_API.resend, {
            method: "POST",
            body: JSON.stringify({ email })
        });

        const data = unwrapResult(result);

        startOtpCountdown();

        if ($("#verifyOtp")) {
            $("#verifyOtp").value = "";
            $("#verifyOtp").focus();
        }

        toast(
            data.message ||
            "Mã OTP mới đã được gửi đến Gmail của bạn."
        );

    } catch (error) {
        console.error("RESEND OTP ERROR:", error);

        button.disabled = false;
        button.classList.remove("hidden");
        button.textContent = "GỬI LẠI MÃ OTP";

        if (
            otpExpiresAt === 0 &&
            error.message.toLowerCase().includes("vẫn còn hiệu lực")
        ) {
            startOtpCountdown(30);
        }

        toast(error.message);

    } finally {
        isResendingOtp = false;
    }
});

/* =====================================================
   12. GIAO DIỆN ĐĂNG NHẬP / ĐĂNG KÝ
===================================================== */

function hideAuthForms() {
    stopOtpCountdown();

    $("#loginForm")?.classList.add("hidden");
    $("#registerForm")?.classList.add("hidden");
    $("#verifyForm")?.classList.add("hidden");

    $("#registerLink")?.classList.add("hidden");
    $("#backToLogin")?.classList.add("hidden");
}

function showLoginForm() {
    hideAuthForms();

    if ($("#authTitle")) {
        $("#authTitle").textContent = "Welcome back";
    }

    if ($("#authDescription")) {
        $("#authDescription").textContent =
            "Đăng nhập để tiếp tục mua sắm.";
    }

    $("#loginForm")?.classList.remove("hidden");
    $("#registerLink")?.classList.remove("hidden");
}

function showRegisterForm() {
    hideAuthForms();

    if ($("#authTitle")) {
        $("#authTitle").textContent = "Create account";
    }

    if ($("#authDescription")) {
        $("#authDescription").textContent =
            "Tạo tài khoản MakeupStore Beauty của bạn.";
    }

    $("#registerForm")?.classList.remove("hidden");
    $("#backToLogin")?.classList.remove("hidden");
}

function showVerifyForm(email) {
    hideAuthForms();

    state.pendingEmail = email;

    if ($("#authTitle")) {
        $("#authTitle").textContent = "Verify your email";
    }

    if ($("#authDescription")) {
        $("#authDescription").textContent =
            "Kiểm tra Gmail và nhập mã xác minh gồm 6 chữ số.";
    }

    if ($("#verifyEmail")) {
        $("#verifyEmail").value = email;
    }

    if ($("#verifyEmailText")) {
        $("#verifyEmailText").textContent = email;
    }

    if ($("#verifyOtp")) {
        $("#verifyOtp").value = "";
    }

    $("#verifyForm")?.classList.remove("hidden");
    $("#backToLogin")?.classList.remove("hidden");

    startOtpCountdown();

    $("#verifyOtp")?.focus();
}

// Mở cửa sổ tài khoản
$("#accountBtn")?.addEventListener("click", () => {
    if (state.user) {
        const logout = confirm(
            `Bạn đang đăng nhập với tài khoản ${getUserName(state.user)}.\nBạn có muốn đăng xuất không?`
        );

        if (logout) {
            logoutUser();
        }

        return;
    }

    showLoginForm();
    openModal("authModal");

    $("#loginInput")?.focus();
});

// Chuyển sang đăng ký
$("#showRegister")?.addEventListener("click", (event) => {
    event.preventDefault();

    showRegisterForm();

    $("#registerFullName")?.focus();
});

// Chuyển về đăng nhập
$("#showLogin")?.addEventListener("click", (event) => {
    event.preventDefault();

    showLoginForm();

    $("#loginInput")?.focus();
});

/* =====================================================
   13. ĐĂNG KÝ BẰNG GMAIL
   Không sử dụng số điện thoại
===================================================== */


$("#registerForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    const formData = Object.fromEntries(
        new FormData(form)
    );

    const fullName = (formData.fullName || "").trim();

    const email = (formData.email || "")
        .trim()
        .toLowerCase();

    const password = formData.password || "";
    const confirmPassword = formData.confirmPassword || "";

    // Kiểm tra họ tên
    if (!fullName) {
        return toast("Vui lòng nhập họ và tên.");
    }

    if (fullName.length > 150) {
        return toast("Họ tên không được vượt quá 150 ký tự.");
    }

    // Kiểm tra Gmail
    if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email)) {
        return toast("Vui lòng sử dụng địa chỉ Gmail hợp lệ.");
    }

    // Kiểm tra mật khẩu
    if (password.length < 8 || password.length > 128) {
        return toast("Mật khẩu phải từ 8 đến 128 ký tự.");
    }

    // Kiểm tra xác nhận mật khẩu
    if (password !== confirmPassword) {
        return toast("Mật khẩu xác nhận không khớp.");
    }

    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "ĐANG GỬI MÃ OTP...";
    }

    try {
        // Không gửi username
        // Không gửi phone
        const payload = {
            fullName,
            email,
            password,
            confirmPassword
        };

        const result = await api(AUTH_API.register, {
            method: "POST",
            body: JSON.stringify(payload)
        });

        const data = unwrapResult(result);

        const verificationEmail =
            data.email ||
            data.user?.email ||
            email;

        // Chuyển sang màn hình nhập OTP
        showVerifyForm(verificationEmail);

        toast(
            data.message ||
            "Mã xác minh đã được gửi đến Gmail của bạn."
        );

    } catch (error) {
        console.error("REGISTER ERROR:", error);
        toast(error.message || "Đăng ký thất bại.");

    } finally {
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent =
                "ĐĂNG KÝ VÀ GỬI MÃ XÁC MINH";
        }
    }
});


/* =====================================================
   14. XÁC MINH EMAIL BẰNG OTP
===================================================== */

$("#verifyForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    const formData = Object.fromEntries(
        new FormData(form)
    );

    const email = (
        formData.email ||
        state.pendingEmail ||
        ""
    ).trim().toLowerCase();

    const otp = String(formData.otp || "").trim();

    if (!email) {
        return toast("Không tìm thấy Gmail cần xác minh.");
    }

    if (!/^[0-9]{6}$/.test(otp)) {
        return toast("Mã OTP phải gồm đúng 6 chữ số.");
    }

    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;
    submitButton.textContent = "ĐANG XÁC MINH...";

    try {
        const result = await api(AUTH_API.verify, {
            method: "POST",
            body: JSON.stringify({
                email,
                otp
            })
        });

        const data = unwrapResult(result);

        toast(
            data.message ||
            "Xác minh Gmail thành công. Bạn có thể đăng nhập."
        );

        stopOtpCountdown();

        $("#loginForm")?.reset();
        $("#registerForm")?.reset();
        $("#verifyForm")?.reset();

        state.pendingEmail = "";

        // Chuyển về đăng nhập
        showLoginForm();

        // Điền sẵn Gmail vừa xác minh
        if ($("#loginInput")) {
            $("#loginInput").value = email;
        }

        $("#loginPassword")?.focus();

    } catch (error) {
        console.error("OTP VERIFICATION ERROR:", error);
        toast(error.message);

    } finally {
        submitButton.disabled = false;
        submitButton.textContent =
            "XÁC MINH VÀ TẠO TÀI KHOẢN";
    }
});

/* =====================================================
   15. ĐĂNG NHẬP BẰNG GMAIL VÀ SESSION
===================================================== */

function setUser(result) {
    const data = unwrapResult(result);

    const user = data.user || data.account;

    if (!user) {
        throw new Error(
            "Backend chưa trả về thông tin người dùng."
        );
    }

    state.user = user;

    localStorage.setItem(
        "ms_user",
        JSON.stringify(user)
    );

    // Không sử dụng JWT
    localStorage.removeItem("ms_token");

    updateAccountButton();
}

function updateAccountButton() {
    const accountButton = $("#accountBtn");
    const cartButton = $("#cartBtn");

    if (accountButton) {
        if (state.user) {
            accountButton.textContent =
                getUserName(state.user).split(" ")[0];
        } else {
            accountButton.textContent = "Tài khoản";
        }
    }

    // Chỉ hiển thị Túi hàng khi đã đăng nhập
    if (cartButton) {
        cartButton.classList.toggle("hidden", !state.user);
    }
}

// Xử lý đăng nhập

$("#loginForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    const formData = Object.fromEntries(
        new FormData(form)
    );

    const email = (formData.email || "")
        .trim()
        .toLowerCase();

    const password = formData.password || "";

    if (!email || !password) {
        return toast("Vui lòng nhập Gmail và mật khẩu.");
    }

    if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email)) {
        return toast("Vui lòng nhập địa chỉ Gmail hợp lệ.");
    }

    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;
    submitButton.textContent = "ĐANG ĐĂNG NHẬP...";

    try {
        const result = await api(AUTH_API.login, {
            method: "POST",
            body: JSON.stringify({
                email,
                password
            })
        });

        // Backend tạo Session
        setUser(result);

        form.reset();

        closeAll();

        toast(
            "Xin chào " + getUserName(state.user) + "!"
        );

    } catch (error) {
        console.error("LOGIN ERROR:", error);
        toast(error.message || "Đăng nhập thất bại.");

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "ĐĂNG NHẬP";
    }
});


/* =====================================================
   16. KIỂM TRA SESSION VÀ ĐĂNG XUẤT
===================================================== */

async function checkLoginSession() {
    localStorage.removeItem("ms_token");

    try {
        const result = await api(AUTH_API.me);
        const data = unwrapResult(result);

        state.user = data.user || null;

        if (state.user) {
            localStorage.setItem(
                "ms_user",
                JSON.stringify(state.user)
            );
        } else {
            localStorage.removeItem("ms_user");
        }

    } catch (error) {
        state.user = null;
        localStorage.removeItem("ms_user");

    } finally {
        updateAccountButton();
    }
}

async function logoutUser() {
    try {
        await api(AUTH_API.logout, {
            method: "POST"
        });

    } catch (error) {
        console.error("LOGOUT ERROR:", error);

    } finally {
    state.user = null;

    localStorage.removeItem("ms_user");
    localStorage.removeItem("ms_token");

    // Ẩn Túi hàng sau khi đăng xuất
    updateAccountButton();

    closeAll();

    toast("Bạn đã đăng xuất.");
}
}

/* =====================================================
   17. THANH TOÁN VÀ ĐẶT HÀNG MOMO
===================================================== */

// Mở thanh toán
$("#checkoutBtn")?.addEventListener("click", () => {
    if (!state.cart.length) {
        return toast("Túi hàng đang trống.");
    }

    if (!state.user) {
        closeAll();

        showLoginForm();
        openModal("authModal");

        toast("Vui lòng đăng nhập trước khi thanh toán.");
        return;
    }

    closeAll();
    openModal("checkoutModal");
});

// Tạo đơn hàng và thanh toán MoMo
$("#checkoutForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    if (!state.cart.length) {
        return toast("Túi hàng đang trống.");
    }

    if (!state.user) {
        return toast(
            "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
        );
    }

    submitButton.disabled = true;
    submitButton.textContent = "ĐANG TẠO ĐƠN...";

    try {
        const payload = {
            ...Object.fromEntries(
                new FormData(form)
            ),

            items: state.cart.map(item => ({
                productId: item.id,
                quantity: item.quantity
            }))
        };

        // Tạo đơn hàng
        const orderResult = await api("/api/orders", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        const orderData = unwrapResult(orderResult);

        const orderId =
            orderData.orderId ||
            orderData.order?.id ||
            orderData.id;

        if (!orderId) {
            throw new Error("Không nhận được mã đơn hàng.");
        }

        // Tạo thanh toán MoMo
        const paymentResult = await api(
            "/api/payments/momo/create",
            {
                method: "POST",
                body: JSON.stringify({
                    orderId
                })
            }
        );

        const paymentData = unwrapResult(paymentResult);

        if (!paymentData.payUrl) {
            throw new Error(
                "MoMo không trả về đường dẫn thanh toán."
            );
        }

        state.cart = [];
        saveCart();

        location.href = paymentData.payUrl;

    } catch (error) {
        console.error("CHECKOUT ERROR:", error);
        toast(error.message);

    } finally {
        submitButton.disabled = false;
        submitButton.textContent =
            "TẠO ĐƠN & THANH TOÁN MOMO";
    }
});

/* =====================================================
   18. BEAUTY AI - GEMINI
===================================================== */

// Mở AI
$("#aiOpen")?.addEventListener("click", () => {
    $("#aiPanel")?.classList.add("open");
    $("#chatInput")?.focus();
});

// Đóng AI
$("#aiClose")?.addEventListener("click", () => {
    $("#aiPanel")?.classList.remove("open");
});

// Chuẩn hóa sản phẩm AI
function normalizeAIProduct(product) {
    return {
        id: Number(product.id ?? product.productId),

        name: product.name || "Sản phẩm mỹ phẩm",

        brand_name:
            product.brand_name ||
            product.brand ||
            "",

        price: Number(product.price) || 0,

        image_url:
            product.image_url ||
            product.image ||
            placeholder,

        description: product.description || "",

        stock_quantity: Number(
            product.stock_quantity ??
            product.stock ??
            0
        ),

        reason: product.reason || ""
    };
}

// Hiển thị sản phẩm AI đề xuất
function renderAIRecommendations(products) {
    if (!Array.isArray(products) || products.length === 0) {
        return;
    }

    const container = document.createElement("div");
    container.className = "ai-recommendations";

    const title = document.createElement("div");
    title.className = "ai-recommendations-title";
    title.textContent = "SẢN PHẨM ĐƯỢC GỢI Ý";

    container.appendChild(title);

    // Tối đa 5 sản phẩm
    products.slice(0, 5).forEach(rawProduct => {
        const product = normalizeAIProduct(rawProduct);

        if (!Number.isInteger(product.id) || product.id <= 0) {
            return;
        }

        const card = document.createElement("div");
        card.className = "ai-recommendation-card";

        const image = document.createElement("img");
        image.className = "ai-recommendation-image";
        image.src = product.image_url;
        image.alt = product.name;

        image.onerror = () => {
            image.onerror = null;
            image.src = placeholder;
        };

        const info = document.createElement("div");
        info.className = "ai-recommendation-info";

        const brand = document.createElement("div");
        brand.className = "ai-recommendation-brand";
        brand.textContent = product.brand_name;

        const name = document.createElement("h4");
        name.className = "ai-recommendation-name";
        name.textContent = product.name;

        const price = document.createElement("div");
        price.className = "ai-recommendation-price";
        price.textContent = money(product.price);

        const reason = document.createElement("p");
        reason.className = "ai-recommendation-reason";
        reason.textContent = product.reason;

        const actions = document.createElement("div");
        actions.className = "ai-recommendation-actions";

        const detailButton = document.createElement("button");
        detailButton.type = "button";
        detailButton.className = "ai-detail-btn";
        detailButton.textContent = "XEM CHI TIẾT";

        detailButton.addEventListener("click", () => {
            showProduct(product.id);
        });

        const addButton = document.createElement("button");
        addButton.type = "button";
        addButton.className = "ai-add-btn";
        addButton.textContent = "THÊM VÀO TÚI";
        addButton.disabled = product.stock_quantity <= 0;

        if (product.stock_quantity <= 0) {
            addButton.textContent = "HẾT HÀNG";
        }

        addButton.addEventListener("click", () => {
            if (product.stock_quantity <= 0) return;

            addCart(product);

            addButton.textContent = "ĐÃ THÊM";

            setTimeout(() => {
                addButton.textContent = "THÊM VÀO TÚI";
            }, 1500);
        });

        actions.appendChild(detailButton);
        actions.appendChild(addButton);

        info.appendChild(brand);
        info.appendChild(name);
        info.appendChild(price);

        if (product.reason) {
            info.appendChild(reason);
        }

        info.appendChild(actions);

        card.appendChild(image);
        card.appendChild(info);

        container.appendChild(card);
    });

    if (container.querySelector(".ai-recommendation-card")) {
        $("#chatMessages")?.appendChild(container);
    }
}

// Gửi tin nhắn đến AI
$("#chatForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = $("#chatInput")?.value.trim();

    if (!message) return;

    const chatMessages = $("#chatMessages");

    if (!chatMessages) return;

    // Tin nhắn người dùng
    const userMessage = document.createElement("div");
    userMessage.className = "bubble user";
    userMessage.textContent = message;

    chatMessages.appendChild(userMessage);

    $("#chatInput").value = "";

    // Trạng thái đang xử lý
    const loading = document.createElement("div");
    loading.className = "bubble bot";
    loading.textContent = "Đang suy nghĩ...";

    chatMessages.appendChild(loading);

    const submitButton = event.currentTarget.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;

    scrollChatToBottom();

    try {
        const result = await api("/api/ai/chat", {
            method: "POST",
            body: JSON.stringify({
                message
            })
        });

        const data = unwrapResult(result);

        // Hiển thị câu trả lời
        loading.textContent =
            data.answer ||
            "Mình có thể giúp gì cho bạn?";

        // Nếu có sản phẩm thì hiển thị danh sách
        if (
            Array.isArray(data.recommendations) &&
            data.recommendations.length > 0
        ) {
            renderAIRecommendations(data.recommendations);
        }

    } catch (error) {
        console.error("AI ERROR:", error);

        loading.textContent =
            error.message ||
            "Không thể kết nối với trợ lý AI.";

    } finally {
        submitButton.disabled = false;
        scrollChatToBottom();
    }
});

/* =====================================================
   19. KHỞI TẠO WEBSITE
===================================================== */

async function initApp() {
    try {
        // Xóa JWT cũ
        localStorage.removeItem("ms_token");

        // Kiểm tra Session
        await checkLoginSession();

        // Hiển thị giỏ hàng
        renderCart();

        // Mặc định giao diện đăng nhập
        showLoginForm();

        // Tải danh mục và thương hiệu
        try {
            await loadMeta();
        } catch (error) {
            console.error("LOAD META ERROR:", error);
            toast("Không tải được danh mục và thương hiệu.");
        }

        // Tải sản phẩm
        await loadProducts();

    } catch (error) {
        console.error("INIT ERROR:", error);

        if ($("#productGrid")) {
            $("#productGrid").innerHTML = `
                <p class="loading">
                    Không tải được dữ liệu:
                    ${escapeHtml(error.message)}.
                    Hãy kiểm tra SQL Server và cấu hình .env.
                </p>
            `;
        }

        toast(error.message);
    }
}

// Chạy website sau khi DOM sẵn sàng
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
} else {
    initApp();
}
