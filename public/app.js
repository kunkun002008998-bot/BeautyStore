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
    verify: "/api/auth/verify-otp"
};

const state = {
    products: [],
    page: 1,
    hasMore: true,
    loadingProducts: false,

    cart: JSON.parse(localStorage.getItem("ms_cart") || "[]"),

    token: localStorage.getItem("ms_token"),

    user: JSON.parse(localStorage.getItem("ms_user") || "null"),

    pendingEmail: "",

    meta: {
        categories: [],
        brands: []
    }
};


/* =====================================================
   2. HÀM TIỆN ÍCH
===================================================== */

// Hiển thị thông báo
function toast(message) {
    const element = $("#toast");

    if (!element) return;

    element.textContent = message;
    element.classList.add("show");

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
        element.classList.remove("show");
    }, 3000);
}


// Escape HTML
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


// Chuẩn hóa ID
function normalizeId(value) {
    return Number(value);
}


// Lấy tên người dùng
function getUserName(user) {
    return (
        user?.fullName ||
        user?.full_name ||
        user?.username ||
        user?.email ||
        "Tài khoản"
    );
}


// Lấy dữ liệu bên trong data nếu Backend có bọc response
function unwrapResult(result) {
    return result?.data || result;
}


// Gọi API Backend
async function api(url, options = {}) {
    const headers = {
        ...(options.body ? {
            "Content-Type": "application/json"
        } : {}),

        ...(state.token ? {
            Authorization: `Bearer ${state.token}`
        } : {}),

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

    if (!response.ok) {
        throw new Error(
            data.message ||
            data.error ||
            `Lỗi máy chủ (${response.status})`
        );
    }

    if (data.success === false) {
        throw new Error(
            data.message ||
            data.error ||
            "Yêu cầu không thành công."
        );
    }

    return data;
}


// Cuộn khung chat xuống cuối
function scrollChatToBottom() {
    const chatMessages = $("#chatMessages");

    if (chatMessages) {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
}


// Kiểm tra phần tử tồn tại
function elementExists(selector) {
    return Boolean($(selector));
}


/* =====================================================
   3. QUẢN LÝ SẢN PHẨM
===================================================== */

// Tạo giao diện sản phẩm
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

    // Danh mục
    $("#categoryFilter").innerHTML = `
        <option value="">Tất cả danh mục</option>

        ${state.meta.categories.map(category => `
            <option value="${escapeHtml(category.id)}">
                ${escapeHtml(category.name)}
            </option>
        `).join("")}
    `;

    // Thương hiệu
    $("#brandFilter").innerHTML = `
        <option value="">Tất cả thương hiệu</option>

        ${state.meta.brands.map(brand => `
            <option value="${escapeHtml(brand.id)}">
                ${escapeHtml(brand.name)}
            </option>
        `).join("")}
    `;

    // Thương hiệu trên trang chủ
    $("#brandList").innerHTML = state.meta.brands
        .slice(0, 8)
        .map(brand => `
            <span>${escapeHtml(brand.name)}</span>
        `)
        .join("");
}


// Tải sản phẩm
async function loadProducts(reset = true) {
    if (state.loadingProducts) return;

    if (!reset && !state.hasMore) return;

    state.loadingProducts = true;

    const loadMoreButton = $("#loadMore");

    if (reset) {
        state.page = 1;
        state.products = [];
        state.hasMore = true;

        $("#productGrid").innerHTML = `
            <div class="loading">
                Đang tải sản phẩm...
            </div>
        `;
    } else {
        loadMoreButton.disabled = true;
        loadMoreButton.textContent = "ĐANG TẢI...";
    }

    try {
        const params = new URLSearchParams({
            page: String(state.page),
            limit: "24",
            search: $("#productSearch").value.trim(),
            category: $("#categoryFilter").value,
            brand: $("#brandFilter").value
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

        // Sắp xếp sản phẩm
        let displayProducts = [...products];

        const sortType = $("#sortFilter").value;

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

        // Hiển thị sản phẩm
        if (displayProducts.length > 0) {
            $("#productGrid").insertAdjacentHTML(
                "beforeend",
                displayProducts.map(productCard).join("")
            );
        }

        // Số lượng sản phẩm
        $("#resultCount").textContent =
            `Hiển thị ${state.products.length} sản phẩm`;

        // Kiểm tra còn sản phẩm
        state.hasMore = products.length === 24;

        loadMoreButton.style.display =
            state.hasMore ? "flex" : "none";

        if (reset && products.length === 0) {
            $("#productGrid").innerHTML = `
                <p class="loading">
                    Không tìm thấy sản phẩm phù hợp.
                </p>
            `;
        }

    } catch (error) {
        if (reset) {
            $("#productGrid").innerHTML = `
                <p class="loading">
                    Không tải được sản phẩm:
                    ${escapeHtml(error.message)}
                </p>
            `;
        }

        toast(error.message);

    } finally {
        state.loadingProducts = false;

        loadMoreButton.disabled = false;
        loadMoreButton.textContent = "XEM THÊM";
    }
}


// Xem chi tiết sản phẩm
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
   4. QUẢN LÝ GIỎ HÀNG
===================================================== */

// Lưu giỏ hàng
function saveCart() {
    localStorage.setItem(
        "ms_cart",
        JSON.stringify(state.cart)
    );

    renderCart();
}


// Thêm sản phẩm vào giỏ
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


// Hiển thị giỏ hàng
function renderCart() {
    const count = state.cart.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
    );

    $("#cartCount").textContent = count;

    $("#cartItems").innerHTML = state.cart.map(item => `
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

    $("#cartTotal").textContent = money(total);
}


// Xử lý tăng, giảm và xóa sản phẩm
$("#cartItems").addEventListener("click", (event) => {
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
   5. SỰ KIỆN SẢN PHẨM
===================================================== */

$("#productGrid").addEventListener("click", (event) => {

    // Thêm nhanh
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

    // Xem chi tiết
    const card = event.target.closest("[data-product]");

    if (card) {
        showProduct(card.dataset.product);
    }
});


/* =====================================================
   6. TÌM KIẾM, LỌC VÀ SẮP XẾP
===================================================== */

// Thanh tìm kiếm Header
$("#searchToggle").addEventListener("click", () => {
    $("#searchBar").classList.toggle("hidden");

    if (!$("#searchBar").classList.contains("hidden")) {
        $("#searchInput").focus();
    }
});


// Tìm kiếm
function searchProducts() {
    $("#productSearch").value =
        $("#searchInput").value.trim();

    loadProducts();

    $("#products").scrollIntoView({
        behavior: "smooth"
    });
}

$("#searchGo").addEventListener("click", searchProducts);

$("#searchInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        searchProducts();
    }
});

$("#productSearch").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        loadProducts();
    }
});


// Thay đổi bộ lọc
[
    "categoryFilter",
    "brandFilter",
    "sortFilter"
].forEach(id => {
    $("#" + id).addEventListener("change", () => {
        loadProducts();
    });
});


// Xem thêm
$("#loadMore").addEventListener("click", () => {
    if (!state.loadingProducts && state.hasMore) {
        state.page++;
        loadProducts(false);
    }
});


/* =====================================================
   7. MODAL VÀ DRAWER
===================================================== */

// Đóng tất cả modal và drawer
function closeAll() {
    document.querySelectorAll(".modal").forEach(element => {
        element.classList.remove("show");
    });

    $("#overlay").classList.remove("show");

    $("#cartDrawer").classList.remove("open");
}


// Mở modal
function openModal(id) {
    closeAll();

    const modal = $("#" + id);

    if (!modal) {
        console.error("Không tìm thấy modal:", id);
        return;
    }

    $("#overlay").classList.add("show");

    modal.classList.add("show");
}


// Mở giỏ hàng
$("#cartBtn").addEventListener("click", () => {
    closeAll();

    $("#overlay").classList.add("show");

    $("#cartDrawer").classList.add("open");
});


// Đóng overlay
$("#overlay").addEventListener("click", closeAll);


// Đóng bằng nút có data-close
document.querySelectorAll("[data-close]").forEach(element => {
    element.addEventListener("click", closeAll);
});


// Đóng modal bằng phím Escape
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeAll();
    }
});


/* =====================================================
   8. QUẢN LÝ GIAO DIỆN ĐĂNG NHẬP / ĐĂNG KÝ
===================================================== */

// Ẩn toàn bộ form xác thực
function hideAuthForms() {
    $("#loginForm").classList.add("hidden");
    $("#registerForm").classList.add("hidden");
    $("#verifyForm").classList.add("hidden");

    $("#registerLink").classList.add("hidden");
    $("#backToLogin").classList.add("hidden");
}


// Hiển thị form đăng nhập
function showLoginForm() {
    hideAuthForms();

    $("#authTitle").textContent = "Welcome back";

    $("#authDescription").textContent =
        "Đăng nhập để tiếp tục mua sắm.";

    $("#loginForm").classList.remove("hidden");

    $("#registerLink").classList.remove("hidden");
}


// Hiển thị form đăng ký
function showRegisterForm() {
    hideAuthForms();

    $("#authTitle").textContent = "Create account";

    $("#authDescription").textContent =
        "Tạo tài khoản MakeupStore Beauty của bạn.";

    $("#registerForm").classList.remove("hidden");

    $("#backToLogin").classList.remove("hidden");
}


// Hiển thị form xác minh OTP
function showVerifyForm(email) {
    hideAuthForms();

    state.pendingEmail = email;

    $("#authTitle").textContent = "Verify your email";

    $("#authDescription").textContent =
        "Kiểm tra Gmail và nhập mã xác minh gồm 6 chữ số.";

    $("#verifyEmail").value = email;

    $("#verifyEmailText").textContent = email;

    $("#verifyForm").classList.remove("hidden");

    $("#backToLogin").classList.remove("hidden");

    $("#verifyOtp").value = "";

    $("#verifyOtp").focus();
}


// Mở cửa sổ tài khoản
$("#accountBtn").addEventListener("click", () => {

    if (state.token && state.user) {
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

    $("#loginInput").focus();
});


// Chuyển sang đăng ký
$("#showRegister").addEventListener("click", (event) => {
    event.preventDefault();

    showRegisterForm();

    $("#registerFullName").focus();
});


// Chuyển về đăng nhập
$("#showLogin").addEventListener("click", (event) => {
    event.preventDefault();

    showLoginForm();

    $("#loginInput").focus();
});


/* =====================================================
   9. ĐĂNG KÝ TÀI KHOẢN BẰNG GMAIL
===================================================== */

$("#registerForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    const formData = Object.fromEntries(
        new FormData(form)
    );

    const fullName = (formData.fullName || "").trim();

    const username = (formData.username || "").trim();

    const email = (formData.email || "")
        .trim()
        .toLowerCase();

    const password = formData.password || "";

    const confirmPassword = formData.confirmPassword || "";


    // Kiểm tra họ tên
    if (!fullName) {
        return toast("Vui lòng nhập họ và tên.");
    }


    // Kiểm tra username
    if (username.length < 3 || username.length > 30) {
        return toast("Tên đăng nhập phải từ 3 đến 30 ký tự.");
    }


    // Kiểm tra Gmail
    if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email)) {
        return toast("Vui lòng sử dụng địa chỉ Gmail hợp lệ.");
    }


    // Kiểm tra mật khẩu
    if (password.length < 8) {
        return toast("Mật khẩu phải có ít nhất 8 ký tự.");
    }


    // Kiểm tra xác nhận mật khẩu
    if (password !== confirmPassword) {
        return toast("Mật khẩu xác nhận không khớp.");
    }


    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;

    submitButton.textContent = "ĐANG GỬI MÃ OTP...";


    try {
        /*
            Không gửi:
            - phone
            - confirmPassword

            Chỉ gửi:
            - fullName
            - username
            - email
            - password
        */

        const payload = {
            fullName,
            username,
            email,
            password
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

        // Chuyển sang form OTP
        showVerifyForm(verificationEmail);

        toast(
            data.message ||
            "Mã xác minh đã được gửi đến Gmail của bạn."
        );

    } catch (error) {
        console.error("Register error:", error);

        toast(error.message);

    } finally {
        submitButton.disabled = false;

        submitButton.textContent =
            "ĐĂNG KÝ VÀ GỬI MÃ XÁC MINH";
    }
});


/* =====================================================
   10. XÁC MINH EMAIL BẰNG OTP
===================================================== */

$("#verifyForm").addEventListener("submit", async (event) => {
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


    // Kiểm tra email
    if (!email) {
        return toast("Không tìm thấy Gmail cần xác minh.");
    }


    // Kiểm tra OTP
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


        // Không tự động đăng nhập.
        // Người dùng đăng nhập bằng Gmail và mật khẩu vừa tạo.

        $("#loginForm").reset();

        $("#registerForm").reset();

        $("#verifyForm").reset();

        state.pendingEmail = "";

        showLoginForm();

        $("#loginInput").value = email;

        $("#loginPassword").focus();

    } catch (error) {
        console.error("OTP verification error:", error);

        toast(error.message);

    } finally {
        submitButton.disabled = false;

        submitButton.textContent =
            "XÁC MINH VÀ TẠO TÀI KHOẢN";
    }
});


/* =====================================================
   11. ĐĂNG NHẬP VÀ ĐĂNG XUẤT
===================================================== */

// Lưu thông tin người dùng
function setUser(result) {
    const data = unwrapResult(result);

    const token =
        data.token ||
        data.accessToken ||
        data.access_token;

    const user = data.user || data.account;

    if (!token || !user) {
        throw new Error(
            "Backend chưa trả về token hoặc thông tin người dùng."
        );
    }

    state.token = token;

    state.user = user;

    localStorage.setItem("ms_token", token);

    localStorage.setItem(
        "ms_user",
        JSON.stringify(user)
    );

    updateAccountButton();
}


// Cập nhật nút tài khoản
function updateAccountButton() {
    if (state.token && state.user) {
        $("#accountBtn").textContent =
            getUserName(state.user).split(" ")[0];
    } else {
        $("#accountBtn").textContent = "Tài khoản";
    }
}


// Xử lý đăng nhập
$("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    const formData = Object.fromEntries(
        new FormData(form)
    );

    const login = (formData.login || "")
        .trim()
        .toLowerCase();

    const password = formData.password || "";


    if (!login || !password) {
        return toast("Vui lòng nhập Gmail và mật khẩu.");
    }


    if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(login)) {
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
                login,
                email: login,
                password
            })
        });

        // Lưu token và tài khoản
        setUser(result);

        form.reset();

        closeAll();

        toast(
            "Xin chào " + getUserName(state.user) + "!"
        );

    } catch (error) {
        console.error("Login error:", error);

        toast(error.message);

    } finally {
        submitButton.disabled = false;

        submitButton.textContent = "ĐĂNG NHẬP";
    }
});


// Đăng xuất
function logoutUser() {
    state.token = null;

    state.user = null;

    localStorage.removeItem("ms_token");

    localStorage.removeItem("ms_user");

    updateAccountButton();

    closeAll();

    toast("Bạn đã đăng xuất.");
}


/* =====================================================
   12. THANH TOÁN VÀ ĐẶT HÀNG
===================================================== */

// Mở thanh toán
$("#checkoutBtn").addEventListener("click", () => {

    if (!state.cart.length) {
        return toast("Túi hàng đang trống.");
    }

    if (!state.token) {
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
$("#checkoutForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;

    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    if (!state.cart.length) {
        return toast("Túi hàng đang trống.");
    }

    if (!state.token) {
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
            throw new Error(
                "Không nhận được mã đơn hàng từ máy chủ."
            );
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


        // Xóa giỏ khi đã tạo được đường dẫn thanh toán
        state.cart = [];

        saveCart();

        location.href = paymentData.payUrl;

    } catch (error) {
        console.error("Checkout error:", error);

        toast(error.message);

    } finally {
        submitButton.disabled = false;

        submitButton.textContent =
            "TẠO ĐƠN & THANH TOÁN MOMO";
    }
});


/* =====================================================
   13. BEAUTY AI - TRỢ LÝ TƯ VẤN MỸ PHẨM
===================================================== */

// Mở AI
$("#aiOpen").addEventListener("click", () => {
    $("#aiPanel").classList.add("open");

    $("#chatInput").focus();
});


// Đóng AI
$("#aiClose").addEventListener("click", () => {
    $("#aiPanel").classList.remove("open");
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


        // Hình ảnh
        const image = document.createElement("img");

        image.className = "ai-recommendation-image";

        image.src = product.image_url;

        image.alt = product.name;

        image.onerror = () => {
            image.onerror = null;
            image.src = placeholder;
        };


        // Thông tin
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


        // Nút chức năng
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
            addCart(product);

            if (product.stock_quantity > 0) {
                addButton.textContent = "ĐÃ THÊM";

                setTimeout(() => {
                    addButton.textContent = "THÊM VÀO TÚI";
                }, 1500);
            }
        });


        // Ghép giao diện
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


    // Chỉ hiển thị nếu có sản phẩm hợp lệ
    if (container.querySelector(".ai-recommendation-card")) {
        $("#chatMessages").appendChild(container);
    }
}


// Gửi tin nhắn đến AI
$("#chatForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = $("#chatInput").value.trim();

    if (!message) return;


    // Tin nhắn người dùng
    const userMessage = document.createElement("div");

    userMessage.className = "bubble user";

    userMessage.textContent = message;

    $("#chatMessages").appendChild(userMessage);


    $("#chatInput").value = "";


    // Trạng thái đang xử lý
    const loading = document.createElement("div");

    loading.className = "bubble bot";

    loading.textContent = "Đang suy nghĩ...";

    $("#chatMessages").appendChild(loading);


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


        // Hiển thị câu trả lời trước
        loading.textContent =
            data.answer ||
            "Mình có thể giúp gì cho bạn?";


        // Hiển thị sản phẩm nếu AI có đề xuất
        if (
            Array.isArray(data.recommendations) &&
            data.recommendations.length > 0
        ) {
            renderAIRecommendations(data.recommendations);
        }

    } catch (error) {
        console.error("AI error:", error);

        loading.textContent =
            error.message ||
            "Không thể kết nối với trợ lý AI.";

    } finally {
        submitButton.disabled = false;

        scrollChatToBottom();
    }
});


/* =====================================================
   14. KHỞI TẠO WEBSITE
===================================================== */

async function initApp() {
    try {
        // Kiểm tra trạng thái đăng nhập đã lưu
        updateAccountButton();

        // Hiển thị giỏ hàng
        renderCart();

        // Mặc định mở form đăng nhập
        showLoginForm();


        // Tải danh mục và thương hiệu
        try {
            await loadMeta();
        } catch (error) {
            console.error("Load meta error:", error);
            toast("Không tải được danh mục và thương hiệu.");
        }


        // Tải sản phẩm
        await loadProducts();

    } catch (error) {
        console.error("Init error:", error);

        $("#productGrid").innerHTML = `
            <p class="loading">
                Không tải được dữ liệu:
                ${escapeHtml(error.message)}.
                Hãy kiểm tra SQL Server và cấu hình .env.
            </p>
        `;

        toast(error.message);
    }
}


// Chạy website sau khi DOM đã sẵn sàng
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
} else {
    initApp();
}