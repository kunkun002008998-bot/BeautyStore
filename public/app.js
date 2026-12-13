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
    user: null,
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
        alert(message);
        return;
    }

    element.textContent = message;
    element.classList.add("show");

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
        element.classList.remove("show");
    }, 3500);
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

function isAdminUser(user = state.user) {
    return String(user?.role || "").toLowerCase() === "admin";
}

// Chỉ khách hàng đã đăng nhập mới được mua hàng
function canPurchase() {
    return Boolean(state.user) && !isAdminUser(state.user);
}

// Cập nhật trạng thái hiển thị các nút thêm vào túi
function updatePurchaseButtons() {
    document.querySelectorAll("[data-purchase-action]").forEach(button => {
        button.classList.toggle("hidden", !canPurchase());
    });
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
        ...(options.body ? { "Content-Type": "application/json" } : {}),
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
            data = { message: responseText };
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
    class="add-quick ${canPurchase() ? "" : "hidden"}"
    data-add="${normalizeId(product.id)}"
    data-purchase-action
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
            .map(brand => `<span>${escapeHtml(brand.name)}</span>`)
            .join("");
    }
}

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

        if (reset) {
            productGrid.innerHTML = "";
        }

        state.products = [...state.products, ...products];

        let displayProducts = [...products];
        const sortType = $("#sortFilter")?.value;

        if (sortType === "price-asc") {
            displayProducts.sort((a, b) => Number(a.price) - Number(b.price));
        }

        if (sortType === "price-desc") {
            displayProducts.sort((a, b) => Number(b.price) - Number(a.price));
        }

        if (displayProducts.length > 0) {
            productGrid.insertAdjacentHTML(
                "beforeend",
                displayProducts.map(productCard).join("")
            );
        }

        if ($("#resultCount")) {
            $("#resultCount").textContent = `Hiển thị ${state.products.length} sản phẩm`;
        }

        state.hasMore = products.length === 24;

        if (loadMoreButton) {
            loadMoreButton.style.display = state.hasMore ? "flex" : "none";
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
                    Không tải được sản phẩm: ${escapeHtml(error.message)}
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

async function showProduct(id) {
    try {
        const result = await api("/api/products/" + encodeURIComponent(id));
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
                    <p class="eyebrow">${escapeHtml(product.brand_name || "")}</p>
                    <h2>${escapeHtml(product.name)}</h2>
                    <h3>${money(product.price)}</h3>
                    <p>${escapeHtml(product.description || "")}</p>
                    <p>
                        ${
                            Number(product.stock_quantity) > 0
                                ? `Còn ${product.stock_quantity} sản phẩm`
                                : "Tạm hết hàng"
                        }
                    </p>

                    <button
    class="button dark full ${canPurchase() ? "" : "hidden"}"
    id="detailAdd"
    data-purchase-action
    type="button"
    ${Number(product.stock_quantity) <= 0 ? "disabled" : ""}
>
    THÊM VÀO TÚI
</button>
                </div>
            </div>
        `;

        $("#detailAdd").onclick = () => {
    if (addCart(product)) {
        closeAll();
    }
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
    localStorage.setItem("ms_cart", JSON.stringify(state.cart));
    renderCart();
}

function addCart(product) {

    // Chưa đăng nhập
    if (!state.user) {
        setAuthRole("customer");
        showLoginForm();
        openModal("authModal");

        toast("Vui lòng đăng nhập để thêm sản phẩm vào túi.");
        return false;
    }

    // Tài khoản quản trị không được mua hàng
    if (isAdminUser(state.user)) {
        toast("Tài khoản Quản trị không sử dụng chức năng mua hàng.");
        return false;
    }

    const productId = normalizeId(product.id);

    if (!Number.isInteger(productId) || productId <= 0) {
        toast("Sản phẩm không hợp lệ.");
        return false;
    }

    const stock = Number(product.stock_quantity ?? product.stock ?? 0);

    if (stock <= 0) {
        toast("Sản phẩm hiện đã hết hàng.");
        return false;
    }

    const found = state.cart.find(
        item => normalizeId(item.id) === productId
    );

    if (found) {
        if (found.quantity >= stock) {
            toast("Số lượng vượt quá tồn kho.");
            return false;
        }

        found.quantity++;
    } else {
        state.cart.push({
            id: productId,
            name: product.name,
            brand_name: product.brand_name || product.brand || "",
            price: Number(product.price) || 0,
            image_url: product.image_url || product.image || placeholder,
            quantity: 1
        });
    }

    saveCart();
    toast("Đã thêm vào túi hàng.");

    return true;
}

function renderCart() {
    const cartCount = $("#cartCount");
    const cartItems = $("#cartItems");
    const cartTotal = $("#cartTotal");

    if (cartCount) {
        const count = state.cart.reduce((total, item) => total + Number(item.quantity || 0), 0);
        cartCount.textContent = count;
    }

    if (!cartItems || !cartTotal) return;

    cartItems.innerHTML = state.cart.map(item => `
        <div class="cart-line">
            <img
                src="${escapeHtml(item.image_url || placeholder)}"
                onerror="this.onerror=null;this.src='${placeholder}'"
                alt="${escapeHtml(item.name)}"
            >

            <div>
                <b>${escapeHtml(item.name)}</b>
                <p>${escapeHtml(item.brand_name || "")}</p>
                <p>${money(item.price)}</p>

                <button data-dec="${normalizeId(item.id)}" type="button">−</button>
                ${Number(item.quantity)}
                <button data-inc="${normalizeId(item.id)}" type="button">+</button>
            </div>

            <button data-remove="${normalizeId(item.id)}" type="button">×</button>
        </div>
    `).join("") || "<p>Túi hàng đang trống.</p>";

    const total = state.cart.reduce(
        (sum, item) => sum + Number(item.price) * Number(item.quantity),
        0
    );

    cartTotal.textContent = money(total);
}

$("#cartItems")?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    const id = normalizeId(
        button.dataset.inc || button.dataset.dec || button.dataset.remove
    );

    const item = state.cart.find(product => normalizeId(product.id) === id);
    if (!item) return;

    if (button.dataset.inc) {
        const product = state.products.find(p => normalizeId(p.id) === id);
        const stock = Number(product?.stock_quantity ?? product?.stock ?? 999999);

        if (item.quantity >= stock) {
            return toast("Số lượng vượt quá tồn kho.");
        }
        item.quantity++;
    }

    if (button.dataset.dec) {
        item.quantity--;
    }

    if (button.dataset.remove || item.quantity <= 0) {
        state.cart = state.cart.filter(product => normalizeId(product.id) !== id);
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
        const product = state.products.find(item => normalizeId(item.id) === id);
        if (product) addCart(product);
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
    $("#products")?.scrollIntoView({ behavior: "smooth" });
}

$("#searchGo")?.addEventListener("click", searchProducts);

$("#searchInput")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") searchProducts();
});

$("#productSearch")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") loadProducts();
});

["categoryFilter", "brandFilter", "sortFilter"].forEach(id => {
    $("#" + id)?.addEventListener("change", () => loadProducts());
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

/* =====================================================
   9. MODAL VÀ DRAWER
===================================================== */

let momoQrPollTimer = null;
let momoQrCountdownTimer = null;

function stopMoMoQrTimers() {
    if (momoQrPollTimer) {
        clearInterval(momoQrPollTimer);
        momoQrPollTimer = null;
    }
    if (momoQrCountdownTimer) {
        clearInterval(momoQrCountdownTimer);
        momoQrCountdownTimer = null;
    }
}

function closeAll() {
    stopMoMoQrTimers();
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

    modal.classList.remove("hidden");
    $("#overlay")?.classList.add("show");
    modal.classList.add("show");
}

$("#cartBtn")?.addEventListener("click", () => {
    closeAll();
    $("#overlay")?.classList.add("show");
    $("#cartDrawer")?.classList.add("open");
});

$("#overlay")?.addEventListener("click", closeAll);

document.addEventListener("click", (event) => {
    if (event.target.closest("[data-close]")) {
        closeAll();
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeAll();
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

    if (!countdown || !resendButton) return;

    const duration = Math.max(0, Number(durationSeconds) || OTP_DURATION_SECONDS);
    otpExpiresAt = Date.now() + duration * 1000;

    resendButton.classList.add("hidden");
    resendButton.disabled = true;
    resendButton.textContent = "GỬI LẠI MÃ OTP";

    function updateCountdown() {
        const remaining = Math.max(0, Math.ceil((otpExpiresAt - Date.now()) / 1000));
        const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
        const seconds = String(remaining % 60).padStart(2, "0");

        if (remaining > 0) {
            countdown.textContent = `Mã OTP còn hiệu lực: ${minutes}:${seconds}`;
            resendButton.classList.add("hidden");
            resendButton.disabled = true;
            return;
        }

        countdown.textContent = "Mã OTP đã hết hạn. Bạn có thể gửi lại mã mới.";
        stopOtpCountdown();
        resendButton.classList.remove("hidden");
        resendButton.disabled = false;
    }

    updateCountdown();
    otpCountdownInterval = setInterval(updateCountdown, 1000);
}

/* =====================================================
   11. GỬI LẠI OTP
===================================================== */

$("#resendOtpBtn")?.addEventListener("click", async () => {
    const email = (state.pendingEmail || $("#verifyEmail")?.value || "")
        .trim()
        .toLowerCase();

    if (!email) return toast("Không tìm thấy địa chỉ Gmail.");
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

        toast(data.message || "Mã OTP mới đã được gửi đến Gmail của bạn.");
    } catch (error) {
        console.error("RESEND OTP ERROR:", error);
        button.disabled = false;
        button.classList.remove("hidden");
        button.textContent = "GỬI LẠI MÃ OTP";

        if (otpExpiresAt === 0 && error.message.toLowerCase().includes("vẫn còn hiệu lực")) {
            startOtpCountdown(30);
        }
        toast(error.message);
    } finally {
        isResendingOtp = false;
    }
});

/* =====================================================
   12. GIAO DIỆN ĐĂNG NHẬP / ĐĂNG KÝ (KHÁCH & QUẢN TRỊ)
===================================================== */

state.authRole = "customer"; // "customer" | "admin"
state.authMode = "login";    // "login" | "register" | "verify"

function syncAuthRoleUI() {
    const isAdmin = state.authRole === "admin";

    document.querySelectorAll(".auth-role-tab").forEach(tab => {
        const active = tab.dataset.authRole === state.authRole;
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
    });

    const adminCodeGroup = $("#adminCodeGroup");
    const adminCodeInput = $("#registerAdminCode");
    if (adminCodeGroup && adminCodeInput) {
        const showAdminField = isAdmin && state.authMode === "register";
        adminCodeGroup.classList.toggle("hidden", !showAdminField);
        adminCodeInput.required = showAdminField;
        if (!showAdminField) adminCodeInput.value = "";
    }

    if (state.authMode === "login") {
        if ($("#authTitle")) {
            $("#authTitle").textContent = isAdmin
                ? "Đăng nhập Quản trị"
                : "Đăng nhập Khách hàng";
        }
        if ($("#authDescription")) {
            $("#authDescription").textContent = isAdmin
                ? "Truy cập hệ thống xác nhận đơn hàng và quản lý kho."
                : "Đăng nhập để mua sắm và theo dõi đơn hàng của bạn.";
        }
        if ($("#loginSubmitBtn")) {
            $("#loginSubmitBtn").textContent = isAdmin
                ? "ĐĂNG NHẬP QUẢN TRỊ"
                : "ĐĂNG NHẬP";
        }
    } else if (state.authMode === "register") {
        if ($("#authTitle")) {
            $("#authTitle").textContent = isAdmin
                ? "Đăng ký Quản trị viên"
                : "Đăng ký tài khoản Khách";
        }
        if ($("#authDescription")) {
            $("#authDescription").textContent = isAdmin
                ? "Tạo tài khoản quản trị với mã xác thực hệ thống."
                : "Tạo tài khoản MakeupStore Beauty của bạn.";
        }
        if ($("#registerSubmitBtn")) {
            $("#registerSubmitBtn").textContent = isAdmin
                ? "ĐĂNG KÝ QUẢN TRỊ & GỬI OTP"
                : "ĐĂNG KÝ VÀ GỬI MÃ XÁC MINH";
        }
    }
}

function setAuthRole(role) {
    state.authRole = role === "admin" ? "admin" : "customer";
    syncAuthRoleUI();
}

function hideAuthForms() {
    stopOtpCountdown();
    $("#loginForm")?.classList.add("hidden");
    $("#registerForm")?.classList.add("hidden");
    $("#verifyForm")?.classList.add("hidden");
    $("#registerLink")?.classList.add("hidden");
    $("#backToLogin")?.classList.add("hidden");
}

function showLoginForm() {
    state.authMode = "login";
    hideAuthForms();
    $("#authRoleTabs")?.classList.remove("hidden");
    $("#loginForm")?.classList.remove("hidden");
    $("#registerLink")?.classList.remove("hidden");
    syncAuthRoleUI();
}

function showRegisterForm() {
    state.authMode = "register";
    hideAuthForms();
    $("#authRoleTabs")?.classList.remove("hidden");
    $("#registerForm")?.classList.remove("hidden");
    $("#backToLogin")?.classList.remove("hidden");
    syncAuthRoleUI();
}

function showVerifyForm(email) {
    state.authMode = "verify";
    hideAuthForms();
    state.pendingEmail = email;

    $("#authRoleTabs")?.classList.add("hidden");
    if ($("#authTitle")) {
        $("#authTitle").textContent = state.authRole === "admin"
            ? "Xác minh Gmail Quản trị"
            : "Xác minh Gmail";
    }
    if ($("#authDescription")) {
        $("#authDescription").textContent = "Kiểm tra Gmail và nhập mã xác minh gồm 6 chữ số.";
    }
    if ($("#verifyEmail")) $("#verifyEmail").value = email;
    if ($("#verifyEmailText")) $("#verifyEmailText").textContent = email;
    if ($("#verifyOtp")) $("#verifyOtp").value = "";

    $("#verifyForm")?.classList.remove("hidden");
    $("#backToLogin")?.classList.remove("hidden");
    startOtpCountdown();
    $("#verifyOtp")?.focus();
}

$("#authRoleTabs")?.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-auth-role]");
    if (!tab) return;
    setAuthRole(tab.dataset.authRole);
});

$("#accountBtn")?.addEventListener("click", () => {
    if (state.user) {
        openAccountHubModal();
        return;
    }

    setAuthRole("customer");
    showLoginForm();
    openModal("authModal");
    $("#loginInput")?.focus();
});

$("#showRegister")?.addEventListener("click", (event) => {
    event.preventDefault();
    showRegisterForm();
    $("#registerFullName")?.focus();
});

$("#showLogin")?.addEventListener("click", (event) => {
    event.preventDefault();
    showLoginForm();
    $("#loginInput")?.focus();
});

/* =====================================================
   13. ĐĂNG KÝ BẰNG GMAIL (KHÁCH / QUẢN TRỊ)
===================================================== */

$("#registerForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = Object.fromEntries(new FormData(form));

    const fullName = (formData.fullName || "").trim();
    const email = (formData.email || "").trim().toLowerCase();
    const password = formData.password || "";
    const confirmPassword = formData.confirmPassword || "";
    const role = state.authRole;
    const adminCode = (formData.adminCode || "").trim();

    if (!fullName) return toast("Vui lòng nhập họ và tên.");
    if (fullName.length > 150) return toast("Họ tên không được vượt quá 150 ký tự.");
    if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email)) {
        return toast("Vui lòng sử dụng địa chỉ Gmail hợp lệ.");
    }
    if (password.length < 8 || password.length > 128) {
        return toast("Mật khẩu phải từ 8 đến 128 ký tự.");
    }
    if (password !== confirmPassword) {
        return toast("Mật khẩu xác nhận không khớp.");
    }
    if (role === "admin" && !adminCode) {
        return toast("Vui lòng nhập Mã xác thực Quản trị.");
    }

    const submitButton = form.querySelector('button[type="submit"]');
    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "ĐANG GỬI MÃ OTP...";
    }

    try {
        const result = await api(AUTH_API.register, {
            method: "POST",
            body: JSON.stringify({
                fullName,
                email,
                password,
                confirmPassword,
                role,
                adminCode
            })
        });

        const data = unwrapResult(result);
        const verificationEmail = data.email || data.user?.email || email;

        showVerifyForm(verificationEmail);
        toast(data.message || "Mã xác minh đã được gửi đến Gmail của bạn.");
    } catch (error) {
        console.error("REGISTER ERROR:", error);
        toast(error.message || "Đăng ký thất bại.");
    } finally {
        if (submitButton) {
            submitButton.disabled = false;
            syncAuthRoleUI();
        }
    }
});

/* =====================================================
   14. XÁC MINH EMAIL BẰNG OTP
===================================================== */

$("#verifyForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = Object.fromEntries(new FormData(form));

    const email = (formData.email || state.pendingEmail || "").trim().toLowerCase();
    const otp = String(formData.otp || "").trim();

    if (!email) return toast("Không tìm thấy Gmail cần xác minh.");
    if (!/^[0-9]{6}$/.test(otp)) return toast("Mã OTP phải gồm đúng 6 chữ số.");

    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "ĐANG XÁC MINH...";

    try {
        const result = await api(AUTH_API.verify, {
            method: "POST",
            body: JSON.stringify({
                email,
                otp,
                role: state.authRole
            })
        });

        const data = unwrapResult(result);
        toast(data.message || "Xác minh Gmail thành công. Bạn có thể đăng nhập.");

        stopOtpCountdown();
        $("#loginForm")?.reset();
        $("#registerForm")?.reset();
        $("#verifyForm")?.reset();
        state.pendingEmail = "";

        showLoginForm();
        if ($("#loginInput")) $("#loginInput").value = email;
        $("#loginPassword")?.focus();
    } catch (error) {
        console.error("OTP VERIFICATION ERROR:", error);
        toast(error.message);
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "XÁC MINH VÀ TẠO TÀI KHOẢN";
    }
});

/* =====================================================
   15. ĐĂNG NHẬP BẰNG GMAIL VÀ SESSION
===================================================== */

function setUser(result) {
    const data = unwrapResult(result);
    const user = data.user || data.account;

    if (!user) {
        throw new Error("Backend chưa trả về thông tin người dùng.");
    }

    state.user = user;
    localStorage.setItem("ms_user", JSON.stringify(user));
    localStorage.removeItem("ms_token");
    updateAccountButton();
}

function updateAccountButton() {
    const accountButton = $("#accountBtn");
    const cartButton = $("#cartBtn");
    const admin = isAdminUser(state.user);

    document.body.classList.toggle("is-admin", admin);

    if (accountButton) {
        if (state.user) {
            const firstName = getUserName(state.user).split(" ")[0];
            accountButton.textContent = admin
                ? `${firstName} (Quản trị)`
                : firstName;
        } else {
            accountButton.textContent = "Tài khoản";
        }
    }

    if (cartButton) {
        cartButton.classList.toggle("hidden", !state.user || admin);
    }
    updatePurchaseButtons();

    if (admin) {
        $("#cartDrawer")?.classList.remove("open");
    }
}

// Khóa toàn bộ thao tác mở túi hàng hoặc thêm sản phẩm khi đang là Quản trị
document.addEventListener("click", (event) => {
    if (!isAdminUser(state.user)) return;

    const btn = event.target.closest("button, [data-add], [data-add-cart], [data-add-to-cart], .add-to-cart");
    if (!btn) return;

    const btnText = (btn.textContent || "").trim().toLowerCase();
    const isCartAction =
        btn.id === "cartBtn" ||
        btn.id === "checkoutBtn" ||
        btn.hasAttribute("data-add") ||
        btn.hasAttribute("data-add-cart") ||
        btn.hasAttribute("data-add-to-cart") ||
        btn.classList.contains("add-to-cart") ||
        btnText.includes("thêm vào túi") ||
        btnText.includes("thêm vào giỏ");

    if (isCartAction) {
        event.preventDefault();
        event.stopImmediatePropagation();
        toast("Tài khoản Quản trị không sử dụng chức năng mua hàng.");
    }
}, true);

$("#loginForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = Object.fromEntries(new FormData(form));

    const email = (formData.email || "").trim().toLowerCase();
    const password = formData.password || "";
    const selectedRole = state.authRole;

    if (!email || !password) return toast("Vui lòng nhập Gmail và mật khẩu.");
    if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email)) {
        return toast("Vui lòng nhập địa chỉ Gmail hợp lệ.");
    }

    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "ĐANG ĐĂNG NHẬP...";

    try {
        const result = await api(AUTH_API.login, {
            method: "POST",
            body: JSON.stringify({ email, password, role: selectedRole })
        });

        const data = unwrapResult(result);
        const loggedUser = data.user || data.account;

        // Chặn tài khoản Khách đăng nhập vào tab Quản trị
        if (selectedRole === "admin" && !isAdminUser(loggedUser)) {
            await api(AUTH_API.logout, { method: "POST" }).catch(() => {});
            throw new Error("Tài khoản này là tài khoản Khách, không có quyền Quản trị.");
        }

        setUser(result);
        form.reset();
        closeAll();

        if (selectedRole === "admin" && isAdminUser(state.user)) {
            toast("Đăng nhập Quản trị thành công!");
            openAccountHubModal();
        } else {
            toast("Xin chào " + getUserName(state.user) + "!");
        }
    } catch (error) {
        console.error("LOGIN ERROR:", error);
        toast(error.message || "Đăng nhập thất bại.");
    } finally {
        submitButton.disabled = false;
        syncAuthRoleUI();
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
            localStorage.setItem("ms_user", JSON.stringify(state.user));
        } else {
            localStorage.removeItem("ms_user");
        }
    } catch {
        state.user = null;
        localStorage.removeItem("ms_user");
    } finally {
        updateAccountButton();
    }
}

async function logoutUser() {
    try {
        await api(AUTH_API.logout, { method: "POST" });
    } catch (error) {
        console.error("LOGOUT ERROR:", error);
    } finally {
        state.user = null;
        localStorage.removeItem("ms_user");
        localStorage.removeItem("ms_token");
        updateAccountButton();
        closeAll();
        toast("Bạn đã đăng xuất.");
    }
}

/* =====================================================
   17. THANH TOÁN VÀ ĐẶT HÀNG (COD & QR MOMO)
===================================================== */

function ensureCheckoutModal() {
    const existing = $("#checkoutModal");
    if (existing && existing.querySelector('input[name="paymentMethod"]')) {
        existing.classList.add("modal");
        existing.classList.remove("hidden");
        return;
    }
    if (existing) existing.remove();

    const modalHtml = `
        <div id="checkoutModal" class="modal">
            <div class="modal-box" style="max-width:480px;width:92%;">
                <button class="modal-close" data-close type="button">×</button>
                <p class="eyebrow">CHECKOUT</p>
                <h2>Thông tin giao hàng</h2>
                <p id="checkoutSummaryText" style="margin-bottom:14px;color:#555;"></p>

                <form id="checkoutForm" class="auth-form" style="display:flex;flex-direction:column;gap:12px;">
                    <label style="display:flex;flex-direction:column;gap:4px;">
                        Họ và tên người nhận
                        <input type="text" name="shippingName" required maxlength="150" placeholder="Nguyễn Văn A" style="padding:10px;border:1px solid #ccc;">
                    </label>
                    <label style="display:flex;flex-direction:column;gap:4px;">
                        Số điện thoại nhận hàng
                        <input type="tel" name="shippingPhone" required maxlength="30" placeholder="0901234567" style="padding:10px;border:1px solid #ccc;">
                    </label>
                    <label style="display:flex;flex-direction:column;gap:4px;">
                        Địa chỉ giao hàng
                        <textarea name="shippingAddress" rows="2" required maxlength="500" placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành" style="padding:10px;border:1px solid #ccc;"></textarea>
                    </label>

                    <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
                        <span style="font-weight:600;font-size:14px;">Phương thức thanh toán</span>

                        <label class="pay-option" style="display:flex;align-items:flex-start;gap:10px;border:1.5px solid #222;padding:10px 12px;cursor:pointer;">
                            <input type="radio" name="paymentMethod" value="cod" checked style="margin-top:3px;">
                            <div>
                                <div style="font-weight:600;">Thanh toán khi nhận hàng (COD)</div>
                                <div style="font-size:12px;color:#666;">Kiểm tra và thanh toán tiền mặt trực tiếp cho nhân viên giao hàng.</div>
                            </div>
                        </label>

                        <label class="pay-option" style="display:flex;align-items:flex-start;gap:10px;border:1.5px solid #ddd;padding:10px 12px;cursor:pointer;">
                            <input type="radio" name="paymentMethod" value="momo" style="margin-top:3px;">
                            <div>
                                <div style="font-weight:600;color:#a50064;">Thanh toán qua mã QR MoMo</div>
                                <div style="font-size:12px;color:#666;">Quét mã QR bằng ứng dụng Ví MoMo để thanh toán trực tuyến.</div>
                            </div>
                        </label>
                    </div>

                    <div id="checkoutError" style="color:#c00;font-size:13px;display:none;"></div>

                    <button id="checkoutSubmitBtn" class="button dark full" type="submit" style="margin-top:6px;">
                        ĐẶT HÀNG COD
                    </button>
                </form>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML("beforeend", modalHtml);

    // Đổi viền và nhãn nút bấm theo phương thức thanh toán được chọn
    const form = $("#checkoutForm");
    form?.addEventListener("change", (e) => {
        if (e.target.name !== "paymentMethod") return;
        const isMoMo = e.target.value === "momo";

        form.querySelectorAll(".pay-option").forEach(lbl => {
            const checked = lbl.querySelector("input")?.checked;
            lbl.style.borderColor = checked ? (isMoMo ? "#a50064" : "#222") : "#ddd";
        });

        const btn = $("#checkoutSubmitBtn");
        if (btn) {
            btn.textContent = isMoMo ? "TẠO ĐƠN & LẤY MÃ QR MOMO" : "ĐẶT HÀNG COD";
            btn.style.background = isMoMo ? "#a50064" : "";
        }
    });
}

function openMoMoQrModal({ orderId, amount, qrCodeUrl, payUrl, mockMode }) {
    $("#momoQrModal")?.remove();

    const qrData = qrCodeUrl || payUrl;
    const qrImgSrc = `https://api.qrserver.com/v1/create-qr-code/?size=230x230&margin=10&data=${encodeURIComponent(qrData)}`;
    const shortOrderId = escapeHtml(String(orderId).slice(0, 8));

    const modalHtml = `
        <div id="momoQrModal" class="modal" style="z-index:10001;">
            <div class="modal-box" style="max-width:420px;width:92%;text-align:center;">
                <button class="modal-close" data-close type="button">×</button>
                <span style="display:inline-block;background:#a50064;color:#fff;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:700;letter-spacing:.5px;">
                    VÍ ĐIỆN TỬ MOMO
                </span>
                <h2 style="margin:10px 0 4px;">Quét mã QR để thanh toán</h2>
                <p style="font-size:13px;color:#666;margin-bottom:10px;">
                    Mã đơn: <b>#${shortOrderId}</b>
                </p>

                <div style="font-size:24px;font-weight:700;color:#a50064;margin-bottom:12px;">
                    ${money(amount)}
                </div>

                <div style="border:2px solid #a50064;border-radius:14px;padding:14px;display:inline-block;background:#fff;margin-bottom:10px;">
                    <img
                        src="${qrImgSrc}"
                        alt="Mã QR MoMo"
                        style="width:220px;height:220px;display:block;"
                    >
                </div>

                <p style="font-size:13px;color:#444;line-height:1.5;margin:6px 0;">
                    Mở ứng dụng <b>MoMo</b> trên điện thoại → chọn <b>Quét Mã</b> và hướng camera vào mã QR phía trên.
                </p>

                <p id="momoQrTimer" style="font-size:13px;color:#a50064;font-weight:600;margin:8px 0 14px;">
                    Mã QR hết hạn sau: 10:00
                </p>

                <div style="display:flex;flex-direction:column;gap:8px;">
                    ${mockMode ? `
                        <button type="button" id="btnMoMoConfirmPaid" class="button full" style="background:#a50064;color:#fff;border:0;">
                            XÁC NHẬN ĐÃ QUÉT MÃ (SANDBOX)
                        </button>
                        <button type="button" id="btnMoMoCancelPaid" class="button full" style="border:1px solid #ccc;background:#f7f7f7;color:#333;">
                            HỦY GIAO DỊCH
                        </button>
                    ` : `
                        <a href="${escapeHtml(payUrl)}" target="_blank" rel="noopener" class="button full" style="background:#a50064;color:#fff;text-decoration:none;">
                            MỞ TRANG THANH TOÁN MOMO
                        </a>
                    `}
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML("beforeend", modalHtml);
    openModal("momoQrModal");

    let secondsLeft = 10 * 60;
    momoQrCountdownTimer = setInterval(() => {
        secondsLeft--;
        const timerEl = $("#momoQrTimer");
        if (!timerEl) return;

        if (secondsLeft <= 0) {
            stopMoMoQrTimers();
            timerEl.textContent = "Mã QR đã hết hạn. Vui lòng tạo lại giao dịch trong Đơn hàng của tôi.";
            return;
        }
        const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
        const ss = String(secondsLeft % 60).padStart(2, "0");
        timerEl.textContent = `Mã QR hết hạn sau: ${mm}:${ss}`;
    }, 1000);

    momoQrPollTimer = setInterval(async () => {
        try {
            const stRes = await api(`/api/payments/momo/status/${encodeURIComponent(orderId)}`);
            const stData = unwrapResult(stRes);

            if (stData.paymentStatus === "paid") {
                closeAll();
                toast("Thanh toán QR MoMo thành công! Đơn hàng đã được xác nhận.");
            } else if (stData.paymentStatus === "failed" || stData.status === "cancelled") {
                closeAll();
                toast("Giao dịch MoMo đã bị hủy.");
            }
        } catch {
            // Bỏ qua lỗi mạng tạm thời
        }
    }, 3000);

    $("#btnMoMoConfirmPaid")?.addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.textContent = "ĐANG XÁC NHẬN...";
        try {
            await api("/api/payments/momo/mock-confirm", {
                method: "POST",
                body: JSON.stringify({ orderId, action: "success" })
            });
            closeAll();
            toast("Thanh toán QR MoMo thành công! Đơn hàng đã được xác nhận.");
        } catch (err) {
            toast(err.message);
            btn.disabled = false;
            btn.textContent = "XÁC NHẬN ĐÃ QUÉT MÃ (SANDBOX)";
        }
    });

    $("#btnMoMoCancelPaid")?.addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.textContent = "ĐANG HỦY...";
        try {
            await api("/api/payments/momo/mock-confirm", {
                method: "POST",
                body: JSON.stringify({ orderId, action: "cancel" })
            });
            closeAll();
            toast("Đã hủy giao dịch và hoàn lại tồn kho sản phẩm.");
        } catch (err) {
            toast(err.message);
            btn.disabled = false;
            btn.textContent = "HỦY GIAO DỊCH";
        }
    });
}

function openCheckoutFlow() {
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

    ensureCheckoutModal();

    const total = state.cart.reduce(
        (sum, item) => sum + Number(item.price) * Number(item.quantity),
        0
    );

    const summaryEl = $("#checkoutSummaryText");
    if (summaryEl) {
        summaryEl.textContent = `Tổng thanh toán: ${money(total)} (${state.cart.length} sản phẩm)`;
    }

    const errEl = $("#checkoutError");
    if (errEl) {
        errEl.style.display = "none";
        errEl.textContent = "";
    }

    const nameInput = $('#checkoutForm input[name="shippingName"]');
    if (nameInput && !nameInput.value && state.user) {
        nameInput.value = getUserName(state.user);
    }

    closeAll();
    openModal("checkoutModal");
}

document.addEventListener("click", (event) => {
    const directBtn = event.target.closest("#checkoutBtn");
    if (directBtn) {
        event.preventDefault();
        openCheckoutFlow();
        return;
    }

    const drawerBtn = event.target.closest("#cartDrawer button, #cartDrawer a, #cartDrawer [role='button']");
    if (drawerBtn) {
        const label = drawerBtn.textContent.trim().toLowerCase();
        if (label.includes("tiến hành thanh toán") || label.includes("thanh toán")) {
            event.preventDefault();
            openCheckoutFlow();
        }
    }
});

// Submit form đặt hàng theo phương thức COD hoặc QR MoMo
document.addEventListener("submit", async (event) => {
    const form = event.target.closest("#checkoutForm");
    if (!form) return;

    event.preventDefault();

    const submitButton = form.querySelector('button[type="submit"]');
    const errEl = $("#checkoutError");
    if (errEl) {
        errEl.style.display = "none";
        errEl.textContent = "";
    }

    if (!state.cart.length) {
        return toast("Túi hàng đang trống.");
    }

    if (!state.user) {
        return toast("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    }

    const formData = Object.fromEntries(new FormData(form));
    const paymentMethod = formData.paymentMethod === "momo" ? "momo" : "cod";

    submitButton.disabled = true;
    submitButton.textContent = "ĐANG TẠO ĐƠN HÀNG...";

    try {
        const payload = {
            shippingName: String(formData.shippingName || "").trim(),
            shippingPhone: String(formData.shippingPhone || "").trim(),
            shippingAddress: String(formData.shippingAddress || "").trim(),
            paymentMethod,
            items: state.cart.map(item => ({
                productId: item.id,
                quantity: item.quantity
            }))
        };

        // 1. Tạo đơn hàng trong database
        const orderResult = await api("/api/orders", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        const orderData = unwrapResult(orderResult);
        const orderId = orderData.orderId || orderData.order?.id || orderData.id;

        if (!orderId) {
            throw new Error("Không nhận được mã đơn hàng.");
        }

        // 2A. Nếu chọn COD -> hoàn tất ngay, không mở MoMo
        if (paymentMethod === "cod") {
            state.cart = [];
            saveCart();
            closeAll();
            toast("Đặt hàng COD thành công! Bạn sẽ thanh toán khi nhận hàng.");
            openAccountHubModal();
            return;
        }

        // 2B. Nếu chọn MoMo -> tạo mã QR thanh toán
        submitButton.textContent = "ĐANG TẠO MÃ QR MOMO...";

        const paymentResult = await api("/api/payments/momo/create", {
            method: "POST",
            body: JSON.stringify({ orderId })
        });

        const paymentData = unwrapResult(paymentResult);

        if (!paymentData.qrCodeUrl && !paymentData.payUrl) {
            throw new Error("Không nhận được dữ liệu mã QR MoMo.");
        }

        state.cart = [];
        saveCart();

        openMoMoQrModal({
            orderId: paymentData.orderId || orderId,
            amount: paymentData.amount,
            qrCodeUrl: paymentData.qrCodeUrl,
            payUrl: paymentData.payUrl,
            mockMode: paymentData.mockMode
        });
    } catch (error) {
        console.error("CHECKOUT ERROR:", error);
        if (errEl) {
            errEl.textContent = error.message;
            errEl.style.display = "block";
        }
        toast(error.message);
    } finally {
        submitButton.disabled = false;
        const currentMethod = form.querySelector('input[name="paymentMethod"]:checked')?.value || "cod";
        submitButton.textContent = currentMethod === "momo"
            ? "TẠO ĐƠN & LẤY MÃ QR MOMO"
            : "ĐẶT HÀNG COD";
    }
});

function handleMoMoReturn() {
    const params = new URLSearchParams(window.location.search);
    const resultCode = params.get("resultCode");

    if (resultCode === null) return;

    if (resultCode === "0") {
        toast("Thanh toán QR MoMo thành công! Đơn hàng đã được xác nhận.");
    } else {
        toast("Giao dịch MoMo chưa hoàn tất hoặc đã bị hủy.");
    }

    window.history.replaceState({}, document.title, window.location.pathname);
}

/* =====================================================
   18. BẢNG TÀI KHOẢN, XÁC NHẬN ĐƠN & QUẢN LÝ KHO (ADMIN)
===================================================== */

let adminInventoryCache = [];

async function openAccountHubModal() {
    if (!$("#accountHubModal")) {
        document.body.insertAdjacentHTML("beforeend", `
            <div id="accountHubModal" class="modal">
                <div class="modal-box" style="max-width:920px;width:96%;max-height:88vh;overflow-y:auto;">
                    <button class="modal-close" data-close type="button">×</button>
                    <p class="eyebrow" id="hubRoleBadge">CUSTOMER ACCOUNT</p>
                    <h2 id="hubUserTitle">Tài khoản</h2>
                    <div id="hubActions" style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0;padding-bottom:12px;border-bottom:1px solid #eee;"></div>
                    <div id="hubContent" style="margin-top:12px;"></div>
                </div>
            </div>
        `);
    }

    const admin = isAdminUser();
    $("#hubRoleBadge").textContent = admin ? "QUẢN TRỊ VIÊN (ADMIN)" : "KHÁCH HÀNG THÀNH VIÊN";
    $("#hubUserTitle").textContent = `${getUserName(state.user)} (${state.user.email})`;

    $("#hubActions").innerHTML = `
        ${admin ? `
            <button type="button" class="button dark" id="btnAdminOrders">Xác nhận & Quản lý đơn</button>
            <button type="button" class="button" id="btnAdminInventory" style="border:1px solid #222;">Quản lý kho (CRUD)</button>
        ` : ""}
        <button type="button" class="button ${admin ? "" : "dark"}" id="btnMyOrders" style="${admin ? "border:1px solid #222;" : ""}">Đơn hàng của tôi</button>
        <button type="button" class="button" id="btnHubLogout" style="border:1px solid #ccc;margin-left:auto;">Đăng xuất</button>
    `;

    const setActiveTab = (activeBtnId) => {
        ["btnAdminOrders", "btnAdminInventory", "btnMyOrders"].forEach(id => {
            const btn = $("#" + id);
            if (!btn) return;
            const isActive = id === activeBtnId;
            btn.classList.toggle("dark", isActive);
            btn.style.border = isActive ? "" : "1px solid #222";
        });
    };

    $("#btnHubLogout").onclick = () => logoutUser();
    $("#btnMyOrders").onclick = () => {
        setActiveTab("btnMyOrders");
        loadOrdersToHub(false);
    };

    if (admin) {
        $("#btnAdminOrders").onclick = () => {
            setActiveTab("btnAdminOrders");
            loadOrdersToHub(true);
        };
        $("#btnAdminInventory").onclick = () => {
            setActiveTab("btnAdminInventory");
            loadInventoryToHub();
        };
    }

    openModal("accountHubModal");
    if (admin) {
        setActiveTab("btnAdminOrders");
        await loadOrdersToHub(true);
    } else {
        setActiveTab("btnMyOrders");
        await loadOrdersToHub(false);
    }
}

function getOrderStatusBadge(status) {
    const map = {
        pending: { label: "Chờ xác nhận", bg: "#fff4e5", color: "#b45309" },
        confirmed: { label: "Đã xác nhận", bg: "#e0f2fe", color: "#0369a1" },
        shipping: { label: "Đang giao hàng", bg: "#ede9fe", color: "#6d28d9" },
        delivered: { label: "Đã giao thành công", bg: "#dcfce7", color: "#15803d" },
        cancelled: { label: "Đã hủy", bg: "#fee2e2", color: "#b91c1c" }
    };
    const info = map[status] || { label: status, bg: "#f3f4f6", color: "#374151" };
    return `<span style="display:inline-block;padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600;background:${info.bg};color:${info.color};">${escapeHtml(info.label)}</span>`;
}

async function loadOrdersToHub(isAdminView, statusFilter = "all") {
    const content = $("#hubContent");
    content.innerHTML = "<p>Đang tải danh sách đơn hàng...</p>";

    try {
        const endpoint = isAdminView ? "/api/orders/admin/all" : "/api/orders/mine";
        const result = await api(endpoint);
        const orders = unwrapResult(result);
        const rawList = Array.isArray(orders) ? orders : (orders.items || []);

        const list = (isAdminView && statusFilter !== "all")
            ? rawList.filter(o => o.status === statusFilter)
            : rawList;

        const filterBarHtml = isAdminView ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;align-items:center;">
                <span style="font-size:13px;font-weight:600;margin-right:4px;">Lọc trạng thái:</span>
                ${[
                    ["all", `Tất cả (${rawList.length})`],
                    ["pending", `Chờ xác nhận (${rawList.filter(x => x.status === "pending").length})`],
                    ["confirmed", "Đã xác nhận"],
                    ["shipping", "Đang giao"],
                    ["delivered", "Đã giao"],
                    ["cancelled", "Đã hủy"]
                ].map(([val, text]) => `
                    <button
                        type="button"
                        data-order-filter="${val}"
                        style="padding:5px 10px;font-size:12px;border:1px solid ${statusFilter === val ? "#111" : "#ddd"};background:${statusFilter === val ? "#111" : "#fff"};color:${statusFilter === val ? "#fff" : "#222"};cursor:pointer;"
                    >${text}</button>
                `).join("")}
            </div>
        ` : "";

        if (!list.length) {
            content.innerHTML = filterBarHtml + "<p>Không có đơn hàng nào trong mục này.</p>";
            bindOrderFilterEvents(isAdminView);
            return;
        }

        content.innerHTML = filterBarHtml + list.map(o => {
            const methodLabel = o.payment_method === "momo"
                ? "Ví MoMo"
                : o.payment_method === "cod"
                    ? "COD (Khi nhận hàng)"
                    : (o.payment_method || "chưa chọn");

            const canPayMoMo = !isAdminView &&
                o.payment_method !== "cod" &&
                o.payment_status !== "paid" &&
                o.status !== "cancelled";

            const itemsHtml = Array.isArray(o.items) && o.items.length
                ? `<div style="margin-top:6px;padding:6px 10px;background:#fafafa;border-left:2px solid #ccc;font-size:12px;color:#444;">
                    ${o.items.map(it => `• ${escapeHtml(it.product_name || "Sản phẩm #" + it.product_id)} <b>×${Number(it.quantity)}</b>`).join("<br>")}
                   </div>`
                : "";

            const shippingHtml = (isAdminView && (o.shipping_name || o.shipping_address))
                ? `<div style="font-size:12px;color:#555;margin-top:4px;">
                    Giao tới: <b>${escapeHtml(o.shipping_name || "")}</b> - ${escapeHtml(o.shipping_phone || "")} | ${escapeHtml(o.shipping_address || "")}
                   </div>`
                : "";

            return `
                <div style="border:1px solid #e5e5e5;padding:14px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;">
                    <div style="flex:1;min-width:260px;">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <b>Mã đơn: #${escapeHtml(String(o.id).slice(0, 8))}</b>
                            ${getOrderStatusBadge(o.status)}
                        </div>
                        ${isAdminView ? `<div style="font-size:13px;color:#555;margin-top:4px;">Tài khoản đặt: ${escapeHtml(o.customer_name || "")} (${escapeHtml(o.customer_email || "")})</div>` : ""}
                        ${shippingHtml}
                        <div style="font-size:13px;margin-top:4px;">
                            Tổng tiền: <b>${money(o.total_amount)}</b> | Thanh toán: <b style="color:${o.payment_status === "paid" ? "#15803d" : "#b45309"};">${escapeHtml(o.payment_status)}</b> (${escapeHtml(methodLabel)})
                        </div>
                        ${itemsHtml}
                    </div>

                    <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end;">
                        ${!isAdminView && canPayMoMo
                            ? `<button type="button" class="button dark" data-pay-order="${escapeHtml(o.id)}">Thanh toán MoMo</button>`
                            : ""}

                        ${isAdminView ? `
                            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
                                ${o.status === "pending"
                                    ? `<button type="button" class="button dark" data-quick-status="${escapeHtml(o.id)}" data-next="confirmed" style="padding:7px 12px;font-size:12px;background:#0369a1;">✓ Xác nhận đơn</button>`
                                    : ""}
                                ${o.status === "confirmed"
                                    ? `<button type="button" class="button dark" data-quick-status="${escapeHtml(o.id)}" data-next="shipping" style="padding:7px 12px;font-size:12px;background:#6d28d9;">🚚 Giao hàng</button>`
                                    : ""}
                                ${o.status === "shipping"
                                    ? `<button type="button" class="button dark" data-quick-status="${escapeHtml(o.id)}" data-next="delivered" style="padding:7px 12px;font-size:12px;background:#15803d;">✔ Hoàn tất giao</button>`
                                    : ""}
                                ${o.status !== "cancelled" && o.status !== "delivered"
                                    ? `<button type="button" class="button" data-quick-status="${escapeHtml(o.id)}" data-next="cancelled" style="padding:6px 10px;font-size:12px;border:1px solid #dc2626;color:#dc2626;background:#fff;">✕ Hủy đơn</button>`
                                    : ""}
                            </div>
                            <select data-admin-status="${escapeHtml(o.id)}" style="padding:6px;font-size:12px;border:1px solid #ccc;">
                                ${[
                                    ["pending", "Chờ xác nhận (pending)"],
                                    ["confirmed", "Đã xác nhận (confirmed)"],
                                    ["shipping", "Đang giao (shipping)"],
                                    ["delivered", "Đã giao (delivered)"],
                                    ["cancelled", "Đã hủy (cancelled)"]
                                ].map(([st, lbl]) =>
                                    `<option value="${st}" ${o.status === st ? "selected" : ""}>${lbl}</option>`
                                ).join("")}
                            </select>
                        ` : ""}
                    </div>
                </div>
            `;
        }).join("");

        bindOrderFilterEvents(isAdminView, statusFilter);

        // Nút thanh toán lại MoMo của khách
        content.querySelectorAll("[data-pay-order]").forEach(btn => {
            btn.onclick = async () => {
                btn.disabled = true;
                btn.textContent = "Đang tạo mã QR...";
                try {
                    const res = await api("/api/payments/momo/create", {
                        method: "POST",
                        body: JSON.stringify({ orderId: btn.dataset.payOrder })
                    });
                    const data = unwrapResult(res);
                    if (!data.qrCodeUrl && !data.payUrl) {
                        throw new Error("Không nhận được mã QR thanh toán.");
                    }
                    openMoMoQrModal({
                        orderId: data.orderId || btn.dataset.payOrder,
                        amount: data.amount,
                        qrCodeUrl: data.qrCodeUrl,
                        payUrl: data.payUrl,
                        mockMode: data.mockMode
                    });
                } catch (err) {
                    toast(err.message);
                    btn.disabled = false;
                    btn.textContent = "Thanh toán MoMo";
                }
            };
        });

        // Nút xác nhận nhanh / chuyển bước của Admin
        content.querySelectorAll("[data-quick-status]").forEach(btn => {
            btn.onclick = async () => {
                const orderId = btn.dataset.quickStatus;
                const nextStatus = btn.dataset.next;
                if (nextStatus === "cancelled" && !confirm("Xác nhận hủy đơn hàng này và hoàn lại số lượng vào kho?")) {
                    return;
                }
                btn.disabled = true;
                try {
                    await api(`/api/orders/${encodeURIComponent(orderId)}/status`, {
                        method: "PATCH",
                        body: JSON.stringify({ status: nextStatus })
                    });
                    toast("Đã cập nhật trạng thái đơn hàng.");
                    await loadOrdersToHub(true, statusFilter);
                    loadProducts();
                } catch (err) {
                    toast(err.message);
                    btn.disabled = false;
                }
            };
        });

        // Dropdown chọn trạng thái thủ công của Admin
        content.querySelectorAll("[data-admin-status]").forEach(sel => {
            sel.onchange = async () => {
                try {
                    await api(`/api/orders/${encodeURIComponent(sel.dataset.adminStatus)}/status`, {
                        method: "PATCH",
                        body: JSON.stringify({ status: sel.value })
                    });
                    toast("Đã cập nhật trạng thái đơn hàng.");
                    await loadOrdersToHub(true, statusFilter);
                    loadProducts();
                } catch (err) {
                    toast(err.message);
                }
            };
        });
    } catch (err) {
        content.innerHTML = `<p style="color:#c00;">${escapeHtml(err.message)}</p>`;
    }
}

function bindOrderFilterEvents(isAdminView) {
    if (!isAdminView) return;
    $("#hubContent")?.querySelectorAll("[data-order-filter]").forEach(btn => {
        btn.onclick = () => loadOrdersToHub(true, btn.dataset.orderFilter);
    });
}

/* ---------------- QUẢN LÝ KHO (CRUD SẢN PHẨM) ---------------- */

async function loadInventoryToHub(searchKeyword = "") {
    const content = $("#hubContent");
    content.innerHTML = "<p>Đang tải dữ liệu kho sản phẩm...</p>";

    try {
        if (!state.meta.categories.length || !state.meta.brands.length) {
            try { await loadMeta(); } catch {}
        }

        const result = await api("/api/products/admin/all");
        const products = unwrapResult(result);
        adminInventoryCache = Array.isArray(products) ? products : [];

        renderInventoryView(searchKeyword);
    } catch (err) {
        content.innerHTML = `<p style="color:#c00;">${escapeHtml(err.message)}</p>`;
    }
}

function renderInventoryView(searchKeyword = "") {
    const content = $("#hubContent");
    if (!content) return;

    const kw = searchKeyword.trim().toLowerCase();
    const filtered = kw
        ? adminInventoryCache.filter(p =>
            String(p.name || "").toLowerCase().includes(kw) ||
            String(p.brand_name || "").toLowerCase().includes(kw) ||
            String(p.category_name || "").toLowerCase().includes(kw)
        )
        : adminInventoryCache;

    const totalSkus = adminInventoryCache.length;
    const totalUnits = adminInventoryCache.reduce((s, p) => s + Number(p.stock_quantity || 0), 0);
    const lowStockCount = adminInventoryCache.filter(p => Number(p.stock_quantity || 0) <= 5).length;

    content.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:14px;">
            <div style="border:1px solid #e5e5e5;padding:10px 12px;background:#fafafa;">
                <div style="font-size:12px;color:#666;">Tổng mã sản phẩm</div>
                <div style="font-size:20px;font-weight:700;">${totalSkus}</div>
            </div>
            <div style="border:1px solid #e5e5e5;padding:10px 12px;background:#fafafa;">
                <div style="font-size:12px;color:#666;">Tổng số lượng tồn kho</div>
                <div style="font-size:20px;font-weight:700;">${totalUnits.toLocaleString("vi-VN")}</div>
            </div>
            <div style="border:1px solid #e5e5e5;padding:10px 12px;background:${lowStockCount > 0 ? "#fff4e5" : "#fafafa"};">
                <div style="font-size:12px;color:#666;">Sắp hết / Hết hàng (≤ 5)</div>
                <div style="font-size:20px;font-weight:700;color:${lowStockCount > 0 ? "#b45309" : "#111"};">${lowStockCount}</div>
            </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <input
                id="invSearchInput"
                type="text"
                value="${escapeHtml(searchKeyword)}"
                placeholder="Tìm tên sản phẩm, thương hiệu, danh mục..."
                style="flex:1;min-width:220px;padding:9px 12px;border:1px solid #ccc;"
            >
            <button type="button" id="btnOpenCreateProduct" class="button dark">
                + Thêm sản phẩm mới
            </button>
        </div>

        <div id="invFormContainer" class="hidden" style="border:1.5px solid #222;padding:16px;margin-bottom:16px;background:#fcfcfc;"></div>

        <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
                <thead>
                    <tr style="background:#f4f4f4;text-align:left;border-bottom:1px solid #ddd;">
                        <th style="padding:8px;">ID</th>
                        <th style="padding:8px;">Sản phẩm</th>
                        <th style="padding:8px;">Danh mục / Hãng</th>
                        <th style="padding:8px;">Giá bán</th>
                        <th style="padding:8px;">Tồn kho</th>
                        <th style="padding:8px;text-align:right;">Thao tác</th>
                    </tr>
                </thead>
                <tbody>
                    ${filtered.map(p => {
                        const qty = Number(p.stock_quantity || 0);
                        const badgeColor = qty === 0 ? "#dc2626" : qty <= 5 ? "#d97706" : "#15803d";
                        return `
                            <tr style="border-bottom:1px solid #eee;">
                                <td style="padding:8px;">#${Number(p.id)}</td>
                                <td style="padding:8px;">
                                    <div style="display:flex;align-items:center;gap:8px;">
                                        <img src="${escapeHtml(p.image_url || placeholder)}" onerror="this.onerror=null;this.src='${placeholder}'" style="width:38px;height:38px;object-fit:cover;border:1px solid #eee;">
                                        <div>
                                            <b>${escapeHtml(p.name)}</b>
                                            ${p.is_featured ? `<span style="font-size:10px;background:#111;color:#fff;padding:1px 5px;margin-left:4px;">BESTSELLER</span>` : ""}
                                        </div>
                                    </div>
                                </td>
                                <td style="padding:8px;color:#555;">
                                    ${escapeHtml(p.category_name || "—")}<br>
                                    <small>${escapeHtml(p.brand_name || "—")}</small>
                                </td>
                                <td style="padding:8px;font-weight:600;">${money(p.price)}</td>
                                <td style="padding:8px;">
                                    <div style="display:flex;align-items:center;gap:4px;">
                                        <input
                                            type="number"
                                            min="0"
                                            value="${qty}"
                                            data-stock-input="${Number(p.id)}"
                                            style="width:68px;padding:4px 6px;border:1px solid ${badgeColor};font-weight:600;color:${badgeColor};"
                                        >
                                        <button
                                            type="button"
                                            data-save-stock="${Number(p.id)}"
                                            style="padding:4px 8px;font-size:11px;background:#111;color:#fff;border:0;cursor:pointer;"
                                        >Lưu</button>
                                    </div>
                                </td>
                                <td style="padding:8px;text-align:right;white-space:nowrap;">
                                    <button
                                        type="button"
                                        data-edit-product="${Number(p.id)}"
                                        style="padding:5px 9px;font-size:12px;border:1px solid #222;background:#fff;cursor:pointer;margin-right:4px;"
                                    >Sửa</button>
                                    <button
                                        type="button"
                                        data-delete-product="${Number(p.id)}"
                                        style="padding:5px 9px;font-size:12px;border:1px solid #dc2626;color:#dc2626;background:#fff;cursor:pointer;"
                                    >Xóa</button>
                                </td>
                            </tr>
                        `;
                    }).join("") || `<tr><td colspan="6" style="padding:14px;text-align:center;">Không tìm thấy sản phẩm phù hợp.</td></tr>`}
                </tbody>
            </table>
        </div>
    `;

    // Tìm kiếm trong kho
    $("#invSearchInput")?.addEventListener("input", (e) => {
        renderInventoryView(e.target.value);
        const inp = $("#invSearchInput");
        if (inp) {
            inp.focus();
            inp.setSelectionRange(inp.value.length, inp.value.length);
        }
    });

    // Mở form thêm sản phẩm mới
    $("#btnOpenCreateProduct")?.addEventListener("click", () => {
        openProductCrudForm(null);
    });

    // Cập nhật nhanh tồn kho
    content.querySelectorAll("[data-save-stock]").forEach(btn => {
        btn.onclick = async () => {
            const id = Number(btn.dataset.saveStock);
            const input = content.querySelector(`[data-stock-input="${id}"]`);
            const stockQuantity = Number(input?.value);

            if (!Number.isFinite(stockQuantity) || stockQuantity < 0) {
                return toast("Số lượng tồn kho không hợp lệ.");
            }

            btn.disabled = true;
            try {
                await api(`/api/products/${id}/stock`, {
                    method: "PATCH",
                    body: JSON.stringify({ stock_quantity: stockQuantity })
                });
                toast("Đã cập nhật tồn kho.");
                await loadInventoryToHub($("#invSearchInput")?.value || "");
                loadProducts();
            } catch (err) {
                toast(err.message);
            } finally {
                btn.disabled = false;
            }
        };
    });

    // Mở form sửa sản phẩm
    content.querySelectorAll("[data-edit-product]").forEach(btn => {
        btn.onclick = () => {
            const id = Number(btn.dataset.editProduct);
            const product = adminInventoryCache.find(p => Number(p.id) === id);
            if (product) openProductCrudForm(product);
        };
    });

    // Xóa sản phẩm
    content.querySelectorAll("[data-delete-product]").forEach(btn => {
        btn.onclick = async () => {
            const id = Number(btn.dataset.deleteProduct);
            const product = adminInventoryCache.find(p => Number(p.id) === id);
            if (!confirm(`Bạn có chắc muốn xóa sản phẩm "${product?.name || "#" + id}" khỏi kho?`)) {
                return;
            }

            btn.disabled = true;
            try {
                await api(`/api/products/${id}`, { method: "DELETE" });
                toast("Đã xóa sản phẩm khỏi kho.");
                await loadInventoryToHub($("#invSearchInput")?.value || "");
                loadProducts();
            } catch (err) {
                toast(err.message);
                btn.disabled = false;
            }
        };
    });
}

function openProductCrudForm(product) {
    const box = $("#invFormContainer");
    if (!box) return;

    const isEdit = Boolean(product);
    box.classList.remove("hidden");

    box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <h3 style="margin:0;">${isEdit ? `Sửa sản phẩm #${product.id}` : "Thêm sản phẩm mới vào kho"}</h3>
            <button type="button" id="btnCloseCrudForm" style="border:0;background:transparent;font-size:20px;cursor:pointer;">×</button>
        </div>

        <form id="productCrudForm" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <label style="grid-column:1/-1;display:flex;flex-direction:column;gap:4px;">
                Tên sản phẩm *
                <input type="text" name="name" required value="${escapeHtml(product?.name || "")}" style="padding:8px;border:1px solid #ccc;">
            </label>

            <label style="display:flex;flex-direction:column;gap:4px;">
                Danh mục
                <select name="category_id" style="padding:8px;border:1px solid #ccc;">
                    <option value="">-- Chọn danh mục --</option>
                    ${state.meta.categories.map(c => `
                        <option value="${c.id}" ${Number(product?.category_id) === Number(c.id) ? "selected" : ""}>
                            ${escapeHtml(c.name)}
                        </option>
                    `).join("")}
                </select>
            </label>

            <label style="display:flex;flex-direction:column;gap:4px;">
                Thương hiệu
                <select name="brand_id" style="padding:8px;border:1px solid #ccc;">
                    <option value="">-- Chọn thương hiệu --</option>
                    ${state.meta.brands.map(b => `
                        <option value="${b.id}" ${Number(product?.brand_id) === Number(b.id) ? "selected" : ""}>
                            ${escapeHtml(b.name)}
                        </option>
                    `).join("")}
                </select>
            </label>

            <label style="display:flex;flex-direction:column;gap:4px;">
                Giá bán (VNĐ) *
                <input type="number" name="price" min="0" step="1000" required value="${product ? Number(product.price) : ""}" style="padding:8px;border:1px solid #ccc;">
            </label>

            <label style="display:flex;flex-direction:column;gap:4px;">
                Số lượng nhập kho *
                <input type="number" name="stock_quantity" min="0" required value="${product ? Number(product.stock_quantity) : 10}" style="padding:8px;border:1px solid #ccc;">
            </label>

            <label style="grid-column:1/-1;display:flex;flex-direction:column;gap:4px;">
                Đường dẫn hình ảnh (URL)
                <input type="url" name="image_url" placeholder="https://..." value="${escapeHtml(product?.image_url || "")}" style="padding:8px;border:1px solid #ccc;">
            </label>

            <label style="grid-column:1/-1;display:flex;flex-direction:column;gap:4px;">
                Mô tả sản phẩm
                <textarea name="description" rows="2" style="padding:8px;border:1px solid #ccc;">${escapeHtml(product?.description || "")}</textarea>
            </label>

            <label style="grid-column:1/-1;display:flex;align-items:center;gap:8px;cursor:pointer;">
                <input type="checkbox" name="is_featured" ${product?.is_featured ? "checked" : ""}>
                Đánh dấu sản phẩm nổi bật (BESTSELLER)
            </label>

            <div style="grid-column:1/-1;display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">
                <button type="button" id="btnCancelCrudForm" class="button" style="border:1px solid #ccc;">Hủy</button>
                <button type="submit" class="button dark">${isEdit ? "LƯU THAY ĐỔI" : "THÊM VÀO KHO"}</button>
            </div>
        </form>
    `;

    const closeForm = () => {
        box.classList.add("hidden");
        box.innerHTML = "";
    };

    $("#btnCloseCrudForm").onclick = closeForm;
    $("#btnCancelCrudForm").onclick = closeForm;

    $("#productCrudForm").onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const payload = {
            name: String(fd.get("name") || "").trim(),
            category_id: fd.get("category_id") ? Number(fd.get("category_id")) : null,
            brand_id: fd.get("brand_id") ? Number(fd.get("brand_id")) : null,
            price: Number(fd.get("price")),
            stock_quantity: Number(fd.get("stock_quantity")),
            image_url: String(fd.get("image_url") || "").trim(),
            description: String(fd.get("description") || "").trim(),
            is_featured: fd.get("is_featured") === "on"
        };

        const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
        submitBtn.disabled = true;

        try {
            if (isEdit) {
                await api(`/api/products/${product.id}`, {
                    method: "PUT",
                    body: JSON.stringify(payload)
                });
                toast("Đã cập nhật thông tin sản phẩm.");
            } else {
                await api("/api/products", {
                    method: "POST",
                    body: JSON.stringify(payload)
                });
                toast("Đã thêm sản phẩm mới vào kho.");
            }

            await loadInventoryToHub($("#invSearchInput")?.value || "");
            loadProducts();
        } catch (err) {
            toast(err.message);
            submitBtn.disabled = false;
        }
    };
}
/* =====================================================
   19. BEAUTY AI - GEMINI
===================================================== */

$("#aiOpen")?.addEventListener("click", () => {
    $("#aiPanel")?.classList.add("open");
    $("#chatInput")?.focus();
});

$("#aiClose")?.addEventListener("click", () => {
    $("#aiPanel")?.classList.remove("open");
});

function normalizeAIProduct(product) {
    return {
        id: Number(product.id ?? product.productId),
        name: product.name || "Sản phẩm mỹ phẩm",
        brand_name: product.brand_name || product.brand || "",
        price: Number(product.price) || 0,
        image_url: product.image_url || product.image || placeholder,
        description: product.description || "",
        stock_quantity: Number(product.stock_quantity ?? product.stock ?? 0),
        reason: product.reason || ""
    };
}

function renderAIRecommendations(products) {
    if (!Array.isArray(products) || products.length === 0) return;

    const container = document.createElement("div");
    container.className = "ai-recommendations";

    const title = document.createElement("div");
    title.className = "ai-recommendations-title";
    title.textContent = "SẢN PHẨM ĐƯỢC GỢI Ý";
    container.appendChild(title);

    products.slice(0, 5).forEach(rawProduct => {
        const product = normalizeAIProduct(rawProduct);
        if (!Number.isInteger(product.id) || product.id <= 0) return;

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
        detailButton.addEventListener("click", () => showProduct(product.id));

        const addButton = document.createElement("button");

addButton.type = "button";
addButton.className = "ai-add-btn";
addButton.dataset.purchaseAction = "true";

addButton.textContent =
    product.stock_quantity <= 0 ? "HẾT HÀNG" : "THÊM VÀO TÚI";

addButton.disabled = product.stock_quantity <= 0;

// Chỉ hiện khi khách hàng đã đăng nhập
addButton.classList.toggle("hidden", !canPurchase());

addButton.addEventListener("click", () => {

    if (product.stock_quantity <= 0) return;

    if (addCart(product)) {
        addButton.textContent = "ĐÃ THÊM";

        setTimeout(() => {
            addButton.textContent = "THÊM VÀO TÚI";
        }, 1500);
    }
});

        actions.appendChild(detailButton);
        actions.appendChild(addButton);

        info.appendChild(brand);
        info.appendChild(name);
        info.appendChild(price);
        if (product.reason) info.appendChild(reason);
        info.appendChild(actions);

        card.appendChild(image);
        card.appendChild(info);
        container.appendChild(card);
    });

    if (container.querySelector(".ai-recommendation-card")) {
        $("#chatMessages")?.appendChild(container);
    }
}

$("#chatForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = $("#chatInput")?.value.trim();
    if (!message) return;

    const chatMessages = $("#chatMessages");
    if (!chatMessages) return;

    const userMessage = document.createElement("div");
    userMessage.className = "bubble user";
    userMessage.textContent = message;
    chatMessages.appendChild(userMessage);

    $("#chatInput").value = "";

    const loading = document.createElement("div");
    loading.className = "bubble bot";
    loading.textContent = "Đang suy nghĩ...";
    chatMessages.appendChild(loading);

    const submitButton = event.currentTarget.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    scrollChatToBottom();

    try {
        const result = await api("/api/ai/chat", {
            method: "POST",
            body: JSON.stringify({ message })
        });

        const data = unwrapResult(result);
        loading.textContent = data.answer || "Mình có thể giúp gì cho bạn?";

        if (Array.isArray(data.recommendations) && data.recommendations.length > 0) {
            renderAIRecommendations(data.recommendations);
        }
    } catch (error) {
        console.error("AI ERROR:", error);
        loading.textContent = error.message || "Không thể kết nối với trợ lý AI.";
    } finally {
        submitButton.disabled = false;
        scrollChatToBottom();
    }
});

/* =====================================================
   20. KHỞI TẠO WEBSITE
===================================================== */

async function initApp() {
    try {
        localStorage.removeItem("ms_token");
        handleMoMoReturn();

        await checkLoginSession();
        renderCart();
        showLoginForm();

        try {
            await loadMeta();
        } catch (error) {
            console.error("LOAD META ERROR:", error);
            toast("Không tải được danh mục và thương hiệu.");
        }

        await loadProducts();
    } catch (error) {
        console.error("INIT ERROR:", error);

        if ($("#productGrid")) {
            $("#productGrid").innerHTML = `
                <p class="loading">
                    Không tải được dữ liệu: ${escapeHtml(error.message)}.
                    Hãy kiểm tra SQL Server và cấu hình .env.
                </p>
            `;
        }

        toast(error.message);
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
} else {
    initApp();
}
