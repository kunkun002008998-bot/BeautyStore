
/* =====================================================
   1. CẤU HÌNH CHUNG
===================================================== */

const $ = (selector) => document.querySelector(selector);

const money = (amount) => {
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0
    }).format(amount || 0);
};

const placeholder = "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=700&q=80";

const state = {
    products: [],
    page: 1,

    cart: JSON.parse(localStorage.getItem("ms_cart") || "[]"),

    token: localStorage.getItem("ms_token"),

    user: JSON.parse(localStorage.getItem("ms_user") || "null"),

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

    element.textContent = message;
    element.classList.add("show");

    setTimeout(() => {
        element.classList.remove("show");
    }, 2600);
}


// Chuyển dữ liệu thành HTML an toàn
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


// Gọi API Backend
async function api(url, options = {}) {
    const response = await fetch(url, {
        ...options,

        headers: {
            "Content-Type": "application/json",

            ...(state.token
                ? { Authorization: `Bearer ${state.token}` }
                : {}),

            ...(options.headers || {})
        }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || "Có lỗi xảy ra.");
    }

    return data;
}


// Cuộn khung chat xuống cuối
function scrollChatToBottom() {
    const chatMessages = $("#chatMessages");

    chatMessages.scrollTop = chatMessages.scrollHeight;
}


/* =====================================================
   3. QUẢN LÝ SẢN PHẨM
===================================================== */

// Tạo giao diện một sản phẩm
function productCard(product) {
    const image = product.image_url || placeholder;

    return `
        <article class="product-card"
                 data-product="${product.id}">

            <div class="product-image">

                <img
                    loading="lazy"
                    src="${escapeHtml(image)}"
                    onerror="this.src='${placeholder}'"
                    alt="${escapeHtml(product.name)}"
                >

                <span class="tag">
                    ${product.is_featured ? "BESTSELLER" : "BEAUTY PICK"}
                </span>

                <button
                    class="add-quick"
                    data-add="${product.id}"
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


// Lấy danh sách danh mục và thương hiệu
async function loadMeta() {
    state.meta = await api("/api/products/meta");

    // Danh mục
    $("#categoryFilter").innerHTML += state.meta.categories
        .map(category => `
            <option value="${category.id}">
                ${escapeHtml(category.name)}
            </option>
        `)
        .join("");

    // Thương hiệu
    $("#brandFilter").innerHTML += state.meta.brands
        .map(brand => `
            <option value="${brand.id}">
                ${escapeHtml(brand.name)}
            </option>
        `)
        .join("");

    // Danh sách thương hiệu trên trang chủ
    $("#brandList").innerHTML = state.meta.brands
        .slice(0, 8)
        .map(brand => `
            <span>${escapeHtml(brand.name)}</span>
        `)
        .join("");
}


// Lấy danh sách sản phẩm
async function loadProducts(reset = true) {
    try {
        if (reset) {
            state.page = 1;
            state.products = [];

            $("#productGrid").innerHTML = "";
        }

        // Tạo tham số tìm kiếm
        const params = new URLSearchParams({
            page: state.page,
            limit: 24,
            search: $("#productSearch").value,
            category: $("#categoryFilter").value,
            brand: $("#brandFilter").value
        });

        // Gọi API
        const data = await api("/api/products?" + params);

        const products = data.items || [];

        // Lưu sản phẩm vào state
        state.products = [
            ...state.products,
            ...products
        ];

        // Tạo bản sao để sắp xếp
        let displayProducts = [...products];

        // Sắp xếp theo giá
        const sortType = $("#sortFilter").value;

        if (sortType === "price-asc") {
            displayProducts.sort((a, b) => a.price - b.price);
        }

        if (sortType === "price-desc") {
            displayProducts.sort((a, b) => b.price - a.price);
        }

        // Hiển thị sản phẩm
        $("#productGrid").insertAdjacentHTML(
            "beforeend",
            displayProducts.map(productCard).join("")
        );

        // Số lượng sản phẩm
        $("#resultCount").textContent =
            `Hiển thị ${state.products.length} sản phẩm`;

        // Nút xem thêm
        $("#loadMore").style.display =
            products.length < 24 ? "none" : "flex";

        // Không có sản phẩm
        if (reset && products.length === 0) {
            $("#productGrid").innerHTML = `
                <p>Không tìm thấy sản phẩm phù hợp.</p>
            `;
        }

    } catch (error) {
        if (reset) {
            $("#productGrid").innerHTML = `
                <p class="loading">
                    Không tải được sản phẩm: ${escapeHtml(error.message)}
                </p>
            `;
        }

        toast(error.message);
    }
}


// Xem chi tiết sản phẩm
async function showProduct(id) {
    try {
        const product = await api("/api/products/" + id);

        const image = product.image_url || placeholder;

        $("#productDetail").innerHTML = `
            <div class="detail">

                <img
                    src="${escapeHtml(image)}"
                    onerror="this.src='${placeholder}'"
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
                            product.stock_quantity > 0
                                ? `Còn ${product.stock_quantity} sản phẩm`
                                : "Tạm hết hàng"
                        }
                    </p>

                    <button
                        class="button dark full"
                        id="detailAdd"
                        type="button"
                        ${product.stock_quantity <= 0 ? "disabled" : ""}
                    >
                        THÊM VÀO TÚI
                    </button>

                </div>

            </div>
        `;

        // Thêm sản phẩm vào giỏ hàng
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

// Lưu giỏ hàng vào Local Storage
function saveCart() {
    localStorage.setItem(
        "ms_cart",
        JSON.stringify(state.cart)
    );

    renderCart();
}


// Thêm sản phẩm vào giỏ hàng
function addCart(product) {
    const found = state.cart.find(
        item => item.id === product.id
    );

    if (found) {
        found.quantity++;
    } else {
        state.cart.push({
            id: product.id,
            name: product.name,
            brand_name: product.brand_name || "",
            price: product.price,
            image_url: product.image_url || placeholder,
            quantity: 1
        });
    }

    saveCart();

    toast("Đã thêm vào túi hàng");
}


// Hiển thị giỏ hàng
function renderCart() {
    // Tổng số lượng sản phẩm
    const count = state.cart.reduce(
        (total, item) => total + item.quantity,
        0
    );

    $("#cartCount").textContent = count;

    // Danh sách sản phẩm trong giỏ
    $("#cartItems").innerHTML = state.cart.map(item => `
        <div class="cart-line">

            <img
                src="${escapeHtml(item.image_url || placeholder)}"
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

                <button data-dec="${item.id}" type="button">
                    −
                </button>

                ${item.quantity}

                <button data-inc="${item.id}" type="button">
                    +
                </button>

            </div>

            <button data-remove="${item.id}" type="button">
                ×
            </button>

        </div>
    `).join("") || "<p>Túi hàng đang trống.</p>";

    // Tổng tiền
    const total = state.cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    $("#cartTotal").textContent = money(total);
}


// Xử lý tăng, giảm và xóa sản phẩm trong giỏ
$("#cartItems").addEventListener("click", (event) => {
    const button = event.target.closest("button");

    if (!button) return;

    const id = Number(
        button.dataset.inc ||
        button.dataset.dec ||
        button.dataset.remove
    );

    if (!id) return;

    const item = state.cart.find(
        product => product.id === id
    );

    if (!item) return;

    if (button.dataset.inc) {
        item.quantity++;
    }

    if (button.dataset.dec) {
        item.quantity--;
    }

    if (button.dataset.remove || item.quantity <= 0) {
        state.cart = state.cart.filter(
            product => product.id !== id
        );
    }

    saveCart();
});


/* =====================================================
   5. SỰ KIỆN SẢN PHẨM
===================================================== */

// Nhấn vào sản phẩm hoặc nút thêm nhanh
$("#productGrid").addEventListener("click", (event) => {

    // Nút thêm nhanh vào giỏ
    const addButton = event.target.closest("[data-add]");

    if (addButton) {
        event.stopPropagation();

        const id = Number(addButton.dataset.add);

        const product = state.products.find(
            item => item.id === id
        );

        if (product) {
            addCart(product);
        }

        return;
    }

    // Nhấn vào thẻ sản phẩm để xem chi tiết
    const card = event.target.closest("[data-product]");

    if (card) {
        showProduct(card.dataset.product);
    }
});


/* =====================================================
   6. TÌM KIẾM, LỌC VÀ SẮP XẾP
===================================================== */

// Hiện hoặc ẩn thanh tìm kiếm
$("#searchToggle").onclick = () => {
    $("#searchBar").classList.toggle("hidden");
};


// Tìm kiếm từ thanh tìm kiếm trên Header
$("#searchGo").onclick = () => {
    $("#productSearch").value = $("#searchInput").value;

    loadProducts();
};


// Nhấn Enter để tìm kiếm
$("#productSearch").onkeydown = (event) => {
    if (event.key === "Enter") {
        loadProducts();
    }
};


// Thay đổi bộ lọc
[
    "categoryFilter",
    "brandFilter",
    "sortFilter"
].forEach(id => {
    $("#" + id).onchange = () => {
        loadProducts();
    };
});


// Xem thêm sản phẩm
$("#loadMore").onclick = () => {
    state.page++;

    loadProducts(false);
};


/* =====================================================
   7. MODAL VÀ DRAWER
===================================================== */

// Mở Modal
function openModal(id) {
    $("#overlay").classList.add("show");

    $("#" + id).classList.add("show");
}


// Đóng Modal và giỏ hàng
function closeAll() {
    document.querySelectorAll(".modal").forEach(element => {
        element.classList.remove("show");
    });

    $("#overlay").classList.remove("show");

    $("#cartDrawer").classList.remove("open");
}


// Mở giỏ hàng
$("#cartBtn").onclick = () => {
    $("#overlay").classList.add("show");

    $("#cartDrawer").classList.add("open");
};


// Đóng khi nhấn Overlay
$("#overlay").onclick = closeAll;


// Đóng bằng các nút có data-close
document.querySelectorAll("[data-close]").forEach(element => {
    element.onclick = closeAll;
});


/* =====================================================
   8. ĐĂNG NHẬP VÀ ĐĂNG KÝ
===================================================== */

// Mở cửa sổ tài khoản
$("#accountBtn").onclick = () => {
    openModal("authModal");
};


// Chuyển từ đăng nhập sang đăng ký
$("#showRegister").onclick = (event) => {
    event.preventDefault();

    $("#loginForm").classList.add("hidden");

    $("#registerForm").classList.remove("hidden");
};


// Xử lý đăng nhập
$("#loginForm").onsubmit = async (event) => {
    event.preventDefault();

    try {
        const formData = Object.fromEntries(
            new FormData(event.target)
        );

        const result = await api("/api/auth/login", {
            method: "POST",
            body: JSON.stringify(formData)
        });

        setUser(result);

        toast("Đăng nhập thành công");

        closeAll();

    } catch (error) {
        toast(error.message);
    }
};


// Xử lý đăng ký
$("#registerForm").onsubmit = async (event) => {
    event.preventDefault();

    try {
        const formData = Object.fromEntries(
            new FormData(event.target)
        );

        const result = await api("/api/auth/register", {
            method: "POST",
            body: JSON.stringify(formData)
        });

        setUser(result);

        toast("Tạo tài khoản thành công");

        closeAll();

    } catch (error) {
        toast(error.message);
    }
};


// Lưu thông tin người dùng sau đăng nhập / đăng ký
function setUser(result) {
    state.token = result.token;

    state.user = result.user;

    localStorage.setItem("ms_token", result.token);

    localStorage.setItem(
        "ms_user",
        JSON.stringify(result.user)
    );

    $("#accountBtn").textContent =
        result.user.fullName.split(" ")[0];
}


/* =====================================================
   9. THANH TOÁN VÀ ĐẶT HÀNG
===================================================== */

// Mở trang thanh toán
$("#checkoutBtn").onclick = () => {

    if (!state.cart.length) {
        return toast("Túi hàng đang trống");
    }

    // Yêu cầu đăng nhập trước khi thanh toán
    if (!state.token) {
        closeAll();

        openModal("authModal");

        return toast("Vui lòng đăng nhập trước");
    }

    closeAll();

    openModal("checkoutModal");
};


// Xử lý đặt hàng và thanh toán MoMo
$("#checkoutForm").onsubmit = async (event) => {
    event.preventDefault();

    try {
        // Thông tin đơn hàng
        const payload = {
            ...Object.fromEntries(
                new FormData(event.target)
            ),

            items: state.cart.map(item => ({
                productId: item.id,
                quantity: item.quantity
            }))
        };

        // Tạo đơn hàng
        const order = await api("/api/orders", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        // Tạo thanh toán MoMo
        const payment = await api("/api/payments/momo/create", {
            method: "POST",

            body: JSON.stringify({
                orderId: order.orderId
            })
        });

        if (!payment.payUrl) {
            throw new Error(
                "MoMo không trả về đường dẫn thanh toán"
            );
        }

        // Xóa giỏ hàng sau khi tạo thanh toán thành công
        state.cart = [];

        saveCart();

        // Chuyển đến trang thanh toán MoMo
        location.href = payment.payUrl;

    } catch (error) {
        toast(error.message);
    }
};


/* =====================================================
   10. BEAUTY AI - TRỢ LÝ TƯ VẤN MỸ PHẨM
===================================================== */

// Mở khung chat AI
$("#aiOpen").onclick = () => {
    $("#aiPanel").classList.add("open");
};


// Đóng khung chat AI
$("#aiClose").onclick = () => {
    $("#aiPanel").classList.remove("open");
};


// Chuẩn hóa dữ liệu sản phẩm AI trả về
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
            product.stock_quantity ?? product.stock ?? 0
        ),

        reason: product.reason || ""
    };
}


// Hiển thị danh sách sản phẩm được AI gợi ý
function renderAIRecommendations(products) {

    if (!Array.isArray(products) || products.length === 0) {
        return;
    }

    // Tạo khung chứa sản phẩm
    const container = document.createElement("div");

    container.className = "ai-recommendations";

    // Tiêu đề
    const title = document.createElement("div");

    title.className = "ai-recommendations-title";

    title.textContent = "SẢN PHẨM ĐƯỢC GỢI Ý";

    container.appendChild(title);


    // Tạo từng thẻ sản phẩm
    products.forEach(rawProduct => {

        const product = normalizeAIProduct(rawProduct);

        // Không hiển thị sản phẩm không có ID hợp lệ
        if (!Number.isInteger(product.id) || product.id <= 0) {
            return;
        }

        const card = document.createElement("div");

        card.className = "ai-recommendation-card";


        // Hình ảnh sản phẩm
        const image = document.createElement("img");

        image.className = "ai-recommendation-image";

        image.src = product.image_url;

        image.alt = product.name;

        image.onerror = () => {
            image.src = placeholder;
        };


        // Thông tin sản phẩm
        const info = document.createElement("div");

        info.className = "ai-recommendation-info";


        // Thương hiệu
        const brand = document.createElement("div");

        brand.className = "ai-recommendation-brand";

        brand.textContent = product.brand_name;


        // Tên sản phẩm
        const name = document.createElement("h4");

        name.className = "ai-recommendation-name";

        name.textContent = product.name;


        // Giá sản phẩm
        const price = document.createElement("div");

        price.className = "ai-recommendation-price";

        price.textContent = money(product.price);


        // Lý do AI đề xuất
        const reason = document.createElement("p");

        reason.className = "ai-recommendation-reason";

        reason.textContent = product.reason;


        // Khu vực chứa nút chức năng
        const actions = document.createElement("div");

        actions.className = "ai-recommendation-actions";


        // Nút xem chi tiết
        const detailButton = document.createElement("button");

        detailButton.type = "button";

        detailButton.className = "ai-detail-btn";

        detailButton.textContent = "XEM CHI TIẾT";

        detailButton.onclick = () => {
            showProduct(product.id);
        };


        // Nút thêm vào giỏ hàng
        const addButton = document.createElement("button");

        addButton.type = "button";

        addButton.className = "ai-add-btn";

        addButton.textContent = "THÊM VÀO TÚI";

        addButton.disabled = product.stock_quantity <= 0;

        if (product.stock_quantity <= 0) {
            addButton.textContent = "HẾT HÀNG";
        }

        addButton.onclick = () => {

            addCart(product);

            addButton.textContent = "ĐÃ THÊM";

            setTimeout(() => {
                addButton.textContent = "THÊM VÀO TÚI";
            }, 1500);
        };


        // Ghép các thành phần
        actions.appendChild(detailButton);

        actions.appendChild(addButton);

        info.appendChild(brand);

        info.appendChild(name);

        info.appendChild(price);

        info.appendChild(reason);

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

$("#chatForm").onsubmit = async (event) => {
    event.preventDefault();

    const message = $("#chatInput").value.trim();

    if (!message) return;

    // Hiển thị tin nhắn người dùng
    const userMessage = document.createElement("div");

    userMessage.className = "bubble user";
    userMessage.textContent = message;

    $("#chatMessages").appendChild(userMessage);

    // Xóa ô nhập
    $("#chatInput").value = "";

    // Hiển thị trạng thái đang xử lý
    const loading = document.createElement("div");

    loading.className = "bubble bot";
    loading.textContent = "Đang suy nghĩ...";

    $("#chatMessages").appendChild(loading);

    scrollChatToBottom();

    try {
        // Gửi yêu cầu đến Backend
        const result = await api("/api/ai/chat", {
            method: "POST",

            body: JSON.stringify({
                message: message
            })
        });

        // 1. Hiển thị câu trả lời của AI trước
        loading.textContent =
            result.answer || "Mình có thể giúp gì cho bạn?";

        // 2. Nếu có sản phẩm thì hiển thị ngay bên dưới
        if (
            Array.isArray(result.recommendations) &&
            result.recommendations.length > 0
        ) {
            renderAIRecommendations(result.recommendations);
        }

        // 3. Nếu không có sản phẩm:
        // Không hiển thị thông báo danh sách trống.
        // Chỉ giữ lại câu trả lời hội thoại của AI.

    } catch (error) {
        loading.textContent =
            error.message || "Không thể kết nối với trợ lý AI.";
    }

    scrollChatToBottom();
};


/* =====================================================
   11. KHỞI TẠO WEBSITE
===================================================== */

(async function initApp() {

    try {
        // Hiển thị giỏ hàng đã lưu
        renderCart();


        // Hiển thị tên người dùng nếu đã đăng nhập
        if (state.user) {
            $("#accountBtn").textContent =
                state.user.fullName.split(" ")[0];
        }


        // Tải danh mục và thương hiệu
        await loadMeta();


        // Tải danh sách sản phẩm
        await loadProducts();

    } catch (error) {

        $("#productGrid").innerHTML = `
            <p class="loading">
                Không tải được sản phẩm:
                ${escapeHtml(error.message)}.
                Hãy kiểm tra SQL Server và cấu hình .env.
            </p>
        `;

    }

})();
