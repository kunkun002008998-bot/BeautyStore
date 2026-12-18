"use strict";

(() => {
  const PLACEHOLDER =
    "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=700&q=80";
  const ORDERS_PER_PAGE = 20;
  const INV_PER_PAGE = 20;

  const $ = (selector) => document.querySelector(selector);

  const money = (amount) =>
    new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      maximumFractionDigits: 0
    }).format(Number(amount) || 0);

  const compactVnd = (amount) => {
    const val = Number(amount) || 0;
    if (val >= 1_000_000_000) {
      return `${(val / 1_000_000_000)
        .toFixed(val >= 10_000_000_000 ? 0 : 1)
        .replace(".", ",")} tỷ`;
    }
    if (val >= 1_000_000) {
      return `${(val / 1_000_000)
        .toFixed(val >= 100_000_000 ? 0 : 1)
        .replace(".", ",")} tr`;
    }
    if (val >= 1_000) {
      return `${Math.round(val / 1_000)}k`;
    }
    return `${Math.round(val)} ₫`;
  };

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[ch];
    });

  const csvCell = (value) => {
    let s = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };

  const unwrapResult = (result) => result?.data || result;

  const isAdminUser = (user) =>
    String(user?.role || "").toLowerCase() === "admin";

  const getUserName = (user) =>
    user?.fullName || user?.full_name || user?.email || "Quản trị viên";

  const safeImgUrl = (url) => {
    const raw = String(url || "").trim();
    if (/^(https?:\/\/|\/)/i.test(raw)) return raw;
    return PLACEHOLDER;
  };

  const pad2 = (n) => String(n).padStart(2, "0");

  function getOrderDate(o) {
    const raw =
      o?.created_at ??
      o?.createdAt ??
      o?.order_date ??
      o?.orderDate ??
      o?.date ??
      o?.updated_at;
    if (!raw) return null;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const dayKey = (d) =>
    `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const dayLabel = (key) => {
    const [, m, d] = key.split("-");
    return `${d}/${m}`;
  };
  const monthKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  const monthLabel = (key) => {
    const [y, m] = key.split("-");
    return `${m}/${y}`;
  };

  let toastTimer = null;
  function toast(message) {
    const el = $("#admin-toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
  }

  function showAlert(message) {
    const el = $("#admin-alert");
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.textContent = message;
    el.hidden = false;
  }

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
        data.message || data.error || `Lỗi máy chủ (${response.status})`
      );
    }

    return data;
  }

  /* =====================================================
     TRẠNG THÁI TRANG QUẢN TRỊ
  ===================================================== */

  const adminState = {
    user: null,
    activeTab: "orders",
    meta: { categories: [], brands: [] },
    orders: [],
    orderStatus: "all",
    orderSearch: "",
    orderPage: 1,
    ordersLoaded: false,
    revPeriod: "all",
    revBasis: "paid",
    revGroup: "auto",
    revBreakdownRows: [],
    inventory: [],
    invSearch: "",
    invStockFilter: "all",
    invPage: 1,
    invLoaded: false
  };

  function getStatusBadge(status) {
    const map = {
      pending: { label: "Chờ xác nhận", bg: "#fff4e5", color: "#b45309" },
      confirmed: { label: "Đã xác nhận", bg: "#e0f2fe", color: "#0369a1" },
      shipping: { label: "Đang giao hàng", bg: "#ede9fe", color: "#6d28d9" },
      delivered: { label: "Đã giao thành công", bg: "#dcfce7", color: "#15803d" },
      cancelled: { label: "Đã hủy", bg: "#fee2e2", color: "#b91c1c" }
    };
    const info = map[status] || {
      label: status || "—",
      bg: "#f3f4f6",
      color: "#374151"
    };
    return `<span class="ad-badge" style="background:${info.bg};color:${info.color};">${escapeHtml(info.label)}</span>`;
  }

  function renderPagination(containerId, page, totalPages, onPageChange) {
    const box = $("#" + containerId);
    if (!box) return;

    if (totalPages <= 1) {
      box.innerHTML = "";
      return;
    }

    box.innerHTML = `
      <button type="button" class="ad-btn ad-btn-outline ad-btn-sm" data-page="1" ${page <= 1 ? "disabled" : ""}>« Đầu</button>
      <button type="button" class="ad-btn ad-btn-outline ad-btn-sm" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>← Trước</button>
      <span class="ad-page-label">Trang <strong>${page}</strong> / ${totalPages}</span>
      <button type="button" class="ad-btn ad-btn-outline ad-btn-sm" data-page="${page + 1}" ${page >= totalPages ? "disabled" : ""}>Sau →</button>
      <button type="button" class="ad-btn ad-btn-outline ad-btn-sm" data-page="${totalPages}" ${page >= totalPages ? "disabled" : ""}>Cuối »</button>
    `;

    box.querySelectorAll("[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = Number(btn.dataset.page);
        if (!Number.isInteger(next) || next < 1 || next > totalPages) return;
        onPageChange(next);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  /* =====================================================
     TAB 1: QUẢN LÝ ĐƠN HÀNG (ADMIN)
  ===================================================== */

  async function loadMeta() {
    try {
      const result = await api("/api/products/meta");
      const data = unwrapResult(result);
      adminState.meta = {
        categories: Array.isArray(data.categories) ? data.categories : [],
        brands: Array.isArray(data.brands) ? data.brands : []
      };
    } catch {
      // Sẽ thử tải lại khi mở form CRUD
    }
  }

  async function loadOrders() {
    const listBox = $("#ord-list");
    if (listBox) {
      listBox.innerHTML = `<div class="ad-empty-box">Đang tải danh sách đơn hàng...</div>`;
    }
    showAlert("");

    try {
      const result = await api("/api/orders/admin/all");
      const data = unwrapResult(result);
      adminState.orders = Array.isArray(data) ? data : data.items || [];
      adminState.ordersLoaded = true;
      renderOrders();
      if (adminState.activeTab === "revenue") renderRevenue();
    } catch (err) {
      showAlert(err.message);
      if (listBox) {
        listBox.innerHTML = `<div class="ad-empty-box">Không thể tải đơn hàng: ${escapeHtml(err.message)}</div>`;
      }
    }
  }

  function renderOrders() {
    const all = adminState.orders;
    const countBy = (st) => all.filter((o) => o.status === st).length;

    const paidValid = all.filter(
      (o) => o.payment_status === "paid" && o.status !== "cancelled"
    );
    const paidRevenue = paidValid.reduce(
      (sum, o) => sum + (Number(o.total_amount) || 0),
      0
    );

    $("#ord-kpi-revenue").textContent = money(paidRevenue);
    $("#ord-kpi-revenue-sub").textContent =
      `${paidValid.length.toLocaleString("vi-VN")} đơn đã thu (trừ hủy)`;
    $("#ord-kpi-total").textContent = all.length.toLocaleString("vi-VN");
    $("#ord-kpi-pending").textContent = countBy("pending").toLocaleString("vi-VN");
    $("#ord-kpi-paid").textContent = all
      .filter((o) => o.payment_status === "paid")
      .length.toLocaleString("vi-VN");
    $("#ord-kpi-delivered").textContent = countBy("delivered").toLocaleString("vi-VN");

    const filterBar = $("#ord-filter-bar");
    const filters = [
      ["all", `Tất cả (${all.length})`],
      ["pending", `Chờ xác nhận (${countBy("pending")})`],
      ["confirmed", `Đã xác nhận (${countBy("confirmed")})`],
      ["shipping", `Đang giao (${countBy("shipping")})`],
      ["delivered", `Đã giao (${countBy("delivered")})`],
      ["cancelled", `Đã hủy (${countBy("cancelled")})`]
    ];

    filterBar.innerHTML =
      `<span class="ad-filter-label">Lọc trạng thái:</span>` +
      filters
        .map(
          ([val, text]) => `
        <button
          type="button"
          class="ad-chip ${adminState.orderStatus === val ? "is-active" : ""}"
          data-order-filter="${val}"
        >${text}</button>`
        )
        .join("");

    filterBar.querySelectorAll("[data-order-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        adminState.orderStatus = btn.dataset.orderFilter;
        adminState.orderPage = 1;
        renderOrders();
      });
    });

    const kw = adminState.orderSearch.trim().toLowerCase();
    const filtered = all.filter((o) => {
      if (adminState.orderStatus !== "all" && o.status !== adminState.orderStatus) {
        return false;
      }
      if (!kw) return true;
      return (
        String(o.id || "").toLowerCase().includes(kw) ||
        String(o.customer_name || "").toLowerCase().includes(kw) ||
        String(o.customer_email || "").toLowerCase().includes(kw) ||
        String(o.shipping_name || "").toLowerCase().includes(kw) ||
        String(o.shipping_phone || "").toLowerCase().includes(kw) ||
        String(o.shipping_address || "").toLowerCase().includes(kw)
      );
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / ORDERS_PER_PAGE));
    if (adminState.orderPage > totalPages) adminState.orderPage = totalPages;

    const start = (adminState.orderPage - 1) * ORDERS_PER_PAGE;
    const pageItems = filtered.slice(start, start + ORDERS_PER_PAGE);

    const infoEl = $("#ord-count-info");
    if (filtered.length === 0) {
      infoEl.textContent = "Không có đơn hàng nào phù hợp bộ lọc.";
    } else {
      infoEl.textContent = `Hiển thị ${start + 1}–${start + pageItems.length} trong ${filtered.length.toLocaleString("vi-VN")} đơn hàng.`;
    }

    const listBox = $("#ord-list");
    if (!pageItems.length) {
      listBox.innerHTML = `<div class="ad-empty-box">Không có đơn hàng nào trong mục này.</div>`;
      renderPagination("ord-pagination", 1, 1, () => {});
      return;
    }

    listBox.innerHTML = pageItems
      .map((o) => {
        const methodLabel =
          o.payment_method === "momo"
            ? "Ví MoMo"
            : o.payment_method === "cod"
              ? "COD (Khi nhận hàng)"
              : o.payment_method || "chưa chọn";

        const payClass =
          o.payment_status === "paid" ? "ad-pay-paid" : "ad-pay-unpaid";

        const shippingHtml =
          o.shipping_name || o.shipping_address || o.shipping_phone
            ? `<div class="ad-order-detail">
                 Giao tới: <strong>${escapeHtml(o.shipping_name || "")}</strong>
                 ${o.shipping_phone ? `– ${escapeHtml(o.shipping_phone)}` : ""}
                 ${o.shipping_address ? `| ${escapeHtml(o.shipping_address)}` : ""}
               </div>`
            : "";

        const itemsHtml =
          Array.isArray(o.items) && o.items.length
            ? `<div class="ad-order-items">
                 ${o.items
                   .map(
                     (it) =>
                       `• ${escapeHtml(it.product_name || "Sản phẩm #" + it.product_id)} <strong>×${Number(it.quantity)}</strong>`
                   )
                   .join("<br>")}
               </div>`
            : "";

        const orderIdEsc = escapeHtml(o.id);

        return `
          <article class="ad-order-card">
            <div class="ad-order-main">
              <div class="ad-order-head">
                <span class="ad-order-id">Mã đơn: #${escapeHtml(String(o.id).slice(0, 8))}</span>
                ${getStatusBadge(o.status)}
              </div>

              <div class="ad-order-detail">
                Tài khoản đặt: <strong>${escapeHtml(o.customer_name || "")}</strong>
                ${o.customer_email ? `(${escapeHtml(o.customer_email)})` : ""}
              </div>
              ${shippingHtml}
              <div class="ad-order-detail">
                Tổng tiền: <strong>${money(o.total_amount)}</strong>
                | Thanh toán: <span class="${payClass}">${escapeHtml(o.payment_status || "unpaid")}</span>
                (${escapeHtml(methodLabel)})
              </div>
              ${itemsHtml}
            </div>

            <div class="ad-order-actions">
              <div class="ad-order-quick-btns">
                ${
                  o.status === "pending"
                    ? `<button type="button" class="ad-btn ad-btn-blue ad-btn-sm" data-quick-status="${orderIdEsc}" data-next="confirmed">✓ Xác nhận đơn</button>`
                    : ""
                }
                ${
                  o.status === "confirmed"
                    ? `<button type="button" class="ad-btn ad-btn-purple ad-btn-sm" data-quick-status="${orderIdEsc}" data-next="shipping">Giao hàng</button>`
                    : ""
                }
                ${
                  o.status === "shipping"
                    ? `<button type="button" class="ad-btn ad-btn-green ad-btn-sm" data-quick-status="${orderIdEsc}" data-next="delivered">✔ Hoàn tất giao</button>`
                    : ""
                }
                ${
                  o.status !== "cancelled" && o.status !== "delivered"
                    ? `<button type="button" class="ad-btn ad-btn-danger-outline ad-btn-sm" data-quick-status="${orderIdEsc}" data-next="cancelled">✕ Hủy đơn</button>`
                    : ""
                }
              </div>

              <select class="ad-select" data-admin-status="${orderIdEsc}" aria-label="Cập nhật trạng thái đơn">
                ${[
                  ["pending", "Chờ xác nhận (pending)"],
                  ["confirmed", "Đã xác nhận (confirmed)"],
                  ["shipping", "Đang giao (shipping)"],
                  ["delivered", "Đã giao (delivered)"],
                  ["cancelled", "Đã hủy (cancelled)"]
                ]
                  .map(
                    ([st, lbl]) =>
                      `<option value="${st}" ${o.status === st ? "selected" : ""}>${lbl}</option>`
                  )
                  .join("")}
              </select>
            </div>
          </article>
        `;
      })
      .join("");

    listBox.querySelectorAll("[data-quick-status]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const orderId = btn.dataset.quickStatus;
        const nextStatus = btn.dataset.next;
        if (
          nextStatus === "cancelled" &&
          !confirm("Xác nhận hủy đơn hàng này và hoàn lại số lượng vào kho?")
        ) {
          return;
        }
        await updateOrderStatus(orderId, nextStatus, btn);
      });
    });

    listBox.querySelectorAll("[data-admin-status]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const orderId = sel.dataset.adminStatus;
        const nextStatus = sel.value;
        if (
          nextStatus === "cancelled" &&
          !confirm("Xác nhận hủy đơn hàng này và hoàn lại số lượng vào kho?")
        ) {
          renderOrders();
          return;
        }
        await updateOrderStatus(orderId, nextStatus, sel);
      });
    });

    renderPagination("ord-pagination", adminState.orderPage, totalPages, (nextPage) => {
      adminState.orderPage = nextPage;
      renderOrders();
    });
  }

  async function updateOrderStatus(orderId, status, controlEl) {
    if (controlEl) controlEl.disabled = true;
    try {
      await api(`/api/orders/${encodeURIComponent(orderId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      toast("Đã cập nhật trạng thái đơn hàng.");
      await loadOrders();
      if (adminState.invLoaded) loadInventory();
    } catch (err) {
      toast(err.message);
      if (controlEl) controlEl.disabled = false;
    }
  }

  /* =====================================================
     TAB 2: DOANH THU & THỐNG KÊ
  ===================================================== */

  async function ensureInventoryForRevenue() {
    if (adminState.invLoaded) return;
    try {
      const result = await api("/api/products/admin/all");
      const products = unwrapResult(result);
      adminState.inventory = Array.isArray(products) ? products : [];
      adminState.invLoaded = true;
      if (adminState.activeTab === "revenue") renderRevenue();
    } catch {
      // Nếu không tải được danh mục sản phẩm, vẫn hiển thị số lượng bán bình thường
    }
  }

  function isRevenueOrder(o, basis) {
    if (basis === "delivered") return o.status === "delivered";
    if (basis === "valid") return o.status !== "cancelled";
    return o.payment_status === "paid" && o.status !== "cancelled";
  }

  function renderRevenue() {
    const all = adminState.orders || [];
    const noteEl = $("#rev-note");

    if (!adminState.ordersLoaded) {
      $("#rev-chart").innerHTML = `<div class="ad-empty-box">Đang tải dữ liệu doanh thu...</div>`;
      return;
    }

    const datedCount = all.filter((o) => getOrderDate(o) !== null).length;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let periodOrders = all;
    if (adminState.revPeriod !== "all" && datedCount > 0) {
      periodOrders = all.filter((o) => {
        const d = getOrderDate(o);
        if (!d) return false;
        if (adminState.revPeriod === "7d") {
          const cutoff = new Date(startOfToday);
          cutoff.setDate(cutoff.getDate() - 6);
          return d >= cutoff;
        }
        if (adminState.revPeriod === "30d") {
          const cutoff = new Date(startOfToday);
          cutoff.setDate(cutoff.getDate() - 29);
          return d >= cutoff;
        }
        if (adminState.revPeriod === "month") {
          return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
        }
        if (adminState.revPeriod === "year") {
          return d.getFullYear() === now.getFullYear();
        }
        return true;
      });
    }

    const notes = [];
    if (datedCount === 0 && all.length > 0) {
      notes.push(
        "API /api/orders/admin/all hiện chưa trả về ngày tạo đơn (created_at), nên bộ lọc thời gian và biểu đồ theo kỳ đang gom toàn bộ đơn hàng."
      );
    }

    const basis = adminState.revBasis;
    const basisLabels = {
      paid: "Doanh thu thực thu",
      valid: "Tổng đơn hợp lệ",
      delivered: "Doanh thu đã giao"
    };
    const basisSubLabels = {
      paid: "đơn đã thanh toán (trừ hủy)",
      valid: "đơn chưa bị hủy",
      delivered: "đơn đã giao thành công"
    };

    const revOrders = periodOrders.filter((o) => isRevenueOrder(o, basis));
    const unpaidOrders = periodOrders.filter(
      (o) => o.payment_status !== "paid" && o.status !== "cancelled"
    );
    const cancelledOrders = periodOrders.filter((o) => o.status === "cancelled");

    const revTotal = revOrders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0);
    const unpaidTotal = unpaidOrders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0);
    const cancelledTotal = cancelledOrders.reduce(
      (s, o) => s + (Number(o.total_amount) || 0),
      0
    );
    const aov = revOrders.length ? revTotal / revOrders.length : 0;
    const cancelPct = periodOrders.length
      ? ((cancelledOrders.length / periodOrders.length) * 100).toFixed(1)
      : "0.0";

    if (basis === "delivered" && revOrders.length === 0 && periodOrders.length > 0) {
      notes.push(
        "Hiện chưa có đơn nào ở trạng thái Đã giao thành công (delivered). Bạn có thể chuyển sang 'Đã thanh toán (Chưa hủy)' để xem doanh thu thực tế."
      );
    }

    if (notes.length) {
      noteEl.textContent = notes.join(" ");
      noteEl.hidden = false;
    } else {
      noteEl.hidden = true;
      noteEl.textContent = "";
    }

    $("#rev-kpi-main-label").textContent = basisLabels[basis];
    $("#rev-kpi-main").textContent = money(revTotal);
    $("#rev-kpi-main-sub").textContent =
      `${revOrders.length.toLocaleString("vi-VN")} ${basisSubLabels[basis]}`;

    $("#rev-kpi-unpaid").textContent = money(unpaidTotal);
    $("#rev-kpi-unpaid-sub").textContent =
      `${unpaidOrders.length.toLocaleString("vi-VN")} đơn chưa thu tiền`;

    $("#rev-kpi-aov").textContent = money(aov);
    $("#rev-kpi-aov-sub").textContent =
      `Trung bình trên ${revOrders.length.toLocaleString("vi-VN")} đơn`;

    $("#rev-kpi-cancelled").textContent = money(cancelledTotal);
    $("#rev-kpi-cancelled-sub").textContent =
      `${cancelledOrders.length.toLocaleString("vi-VN")} đơn (${cancelPct}%)`;

    // Chọn đơn vị gom nhóm biểu đồ
    const uniqueDaySet = new Set();
    periodOrders.forEach((o) => {
      const d = getOrderDate(o);
      if (d) uniqueDaySet.add(dayKey(d));
    });

    let groupMode = adminState.revGroup;
    if (groupMode === "auto") {
      groupMode = uniqueDaySet.size > 31 ? "month" : "day";
    }

    $("#rev-chart-subtitle").textContent =
      datedCount === 0
        ? `${basisLabels[basis]} (chưa có cột ngày tạo đơn)`
        : `${basisLabels[basis]} gom theo ${groupMode === "month" ? "tháng" : "ngày"}`;

    // Gom dữ liệu cho cả biểu đồ và bảng tổng hợp
    const bucketMap = new Map();
    const getOrCreateBucket = (key, label) => {
      if (!bucketMap.has(key)) {
        bucketMap.set(key, {
          key,
          label,
          basisRevenue: 0,
          basisCount: 0,
          validCount: 0,
          paidCount: 0,
          paidRevenue: 0,
          unpaidRevenue: 0,
          cancelledCount: 0,
          cancelledRevenue: 0
        });
      }
      return bucketMap.get(key);
    };

    periodOrders.forEach((o) => {
      const d = getOrderDate(o);
      const amt = Number(o.total_amount) || 0;
      const key = d
        ? groupMode === "month"
          ? monthKey(d)
          : dayKey(d)
        : "ALL";
      const label = d
        ? groupMode === "month"
          ? monthLabel(key)
          : dayLabel(key)
        : "Tổng hợp";

      const bucket = getOrCreateBucket(key, label);

      if (o.status === "cancelled") {
        bucket.cancelledCount++;
        bucket.cancelledRevenue += amt;
      } else {
        bucket.validCount++;
        if (o.payment_status === "paid") {
          bucket.paidCount++;
          bucket.paidRevenue += amt;
        } else {
          bucket.unpaidRevenue += amt;
        }
      }

      if (isRevenueOrder(o, basis)) {
        bucket.basisCount++;
        bucket.basisRevenue += amt;
      }
    });

    const buckets = Array.from(bucketMap.values()).sort((a, b) =>
      a.key.localeCompare(b.key)
    );
    adminState.revBreakdownRows = buckets;

    // Vẽ biểu đồ cột thuần HTML/CSS
    const chartBox = $("#rev-chart");
    const maxVal = buckets.reduce((m, b) => Math.max(m, b.basisRevenue), 0);

    if (!buckets.length || maxVal === 0) {
      chartBox.innerHTML = `<div class="ad-empty-box">Chưa có dữ liệu doanh thu để hiển thị biểu đồ cho bộ lọc hiện tại.</div>`;
    } else {
      const barsHtml = buckets
        .map((b) => {
          const pct = Math.max(2, Math.round((b.basisRevenue / maxVal) * 100));
          return `
            <div class="ad-chart-col" tabindex="0">
              <div class="ad-chart-tooltip">
                <strong>${escapeHtml(b.label)}</strong><br />
                ${money(b.basisRevenue)}<br />
                ${b.basisCount.toLocaleString("vi-VN")} đơn
              </div>
              <div class="ad-chart-bar" style="height:${b.basisRevenue > 0 ? pct : 0}%;"></div>
              <span class="ad-chart-label">${escapeHtml(b.label)}</span>
            </div>
          `;
        })
        .join("");

      chartBox.innerHTML = `
        <div class="ad-chart-area">
          <div class="ad-chart-yaxis">
            <span>${compactVnd(maxVal)}</span>
            <span>${compactVnd(maxVal / 2)}</span>
            <span>0 ₫</span>
          </div>
          <div class="ad-chart-scroll">
            <div class="ad-chart-bars">${barsHtml}</div>
          </div>
        </div>
      `;
    }

    // Cơ cấu theo phương thức thanh toán (tính trên tập revOrders)
    const methodStats = [
      { key: "momo", label: "Ví MoMo", color: "#a50064", total: 0, count: 0 },
      { key: "cod", label: "COD (Khi nhận hàng)", color: "#0369a1", total: 0, count: 0 },
      { key: "other", label: "Khác / Chưa chọn", color: "#66635e", total: 0, count: 0 }
    ];

    revOrders.forEach((o) => {
      const m = String(o.payment_method || "").toLowerCase();
      const target =
        m === "momo" ? methodStats[0] : m === "cod" ? methodStats[1] : methodStats[2];
      target.total += Number(o.total_amount) || 0;
      target.count++;
    });

    const methodBox = $("#rev-by-method");
    const activeMethods = methodStats.filter((m) => m.count > 0 || m.key !== "other");
    methodBox.innerHTML = activeMethods
      .map((m) => {
        const share = revTotal > 0 ? Math.round((m.total / revTotal) * 1000) / 10 : 0;
        return `
          <div class="ad-bar-row">
            <div class="ad-bar-meta">
              <strong>${escapeHtml(m.label)}</strong>
              <span class="ad-bar-val">${money(m.total)} · ${m.count.toLocaleString("vi-VN")} đơn (${share}%)</span>
            </div>
            <div class="ad-bar-track">
              <div class="ad-bar-fill" style="width:${share}%;background:${m.color};"></div>
            </div>
          </div>
        `;
      })
      .join("");

    // Cơ cấu theo trạng thái đơn hàng (toàn bộ đơn trong khoảng thời gian)
    const statusDefs = [
      { key: "pending", label: "Chờ xác nhận", color: "#b45309" },
      { key: "confirmed", label: "Đã xác nhận", color: "#0369a1" },
      { key: "shipping", label: "Đang giao hàng", color: "#6d28d9" },
      { key: "delivered", label: "Đã giao thành công", color: "#15803d" },
      { key: "cancelled", label: "Đã hủy", color: "#dc2626" }
    ];

    const statusCounts = statusDefs.map((s) => {
      const rows = periodOrders.filter((o) => o.status === s.key);
      return {
        ...s,
        count: rows.length,
        total: rows.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0)
      };
    });

    const maxStatusCount = Math.max(1, periodOrders.length);
    $("#rev-by-status").innerHTML = statusCounts
      .map((s) => {
        const share = Math.round((s.count / maxStatusCount) * 1000) / 10;
        return `
          <div class="ad-bar-row">
            <div class="ad-bar-meta">
              <strong>${escapeHtml(s.label)}</strong>
              <span class="ad-bar-val">${money(s.total)} · ${s.count.toLocaleString("vi-VN")} đơn (${share}%)</span>
            </div>
            <div class="ad-bar-track">
              <div class="ad-bar-fill" style="width:${share}%;background:${s.color};"></div>
            </div>
          </div>
        `;
      })
      .join("");

    // Top sản phẩm bán chạy
    const priceMap = new Map(
      adminState.inventory.map((p) => [Number(p.id), Number(p.price) || 0])
    );
    const productMap = new Map();
    let usedCatalogPrice = false;
    let missingPrice = false;

    revOrders.forEach((o) => {
      if (!Array.isArray(o.items)) return;
      o.items.forEach((it) => {
        const pid = Number(it.product_id) || 0;
        const name = it.product_name || `Sản phẩm #${pid || "?"}`;
        const key = pid ? `id:${pid}` : `name:${name}`;
        const qty = Number(it.quantity) || 0;

        let lineRev = 0;
        const directSub = it.subtotal ?? it.line_total ?? it.total_price;
        const directUnit = it.unit_price ?? it.price;

        if (directSub !== undefined && directSub !== null && directSub !== "") {
          lineRev = Number(directSub) || 0;
        } else if (directUnit !== undefined && directUnit !== null && directUnit !== "") {
          lineRev = (Number(directUnit) || 0) * qty;
        } else if (pid && priceMap.has(pid)) {
          lineRev = priceMap.get(pid) * qty;
          usedCatalogPrice = true;
        } else {
          missingPrice = true;
        }

        if (!productMap.has(key)) {
          productMap.set(key, { name, qty: 0, revenue: 0 });
        }
        const entry = productMap.get(key);
        entry.qty += qty;
        entry.revenue += lineRev;
      });
    });

    $("#rev-products-subtitle").textContent = usedCatalogPrice
      ? "Doanh thu từng món ước tính theo giá bán hiện tại trong kho"
      : missingPrice
        ? "Đang xếp hạng theo số lượng (chưa có đơn giá trên dòng chi tiết)"
        : "Xếp hạng theo doanh thu trên chi tiết đơn";

    const topProducts = Array.from(productMap.values())
      .sort((a, b) => (b.revenue !== a.revenue ? b.revenue - a.revenue : b.qty - a.qty))
      .slice(0, 8);

    const topProdTbody = $("#rev-top-products");
    if (!topProducts.length) {
      topProdTbody.innerHTML = `<tr><td colspan="4" class="ad-empty-box">Chưa có dữ liệu sản phẩm bán ra.</td></tr>`;
    } else {
      topProdTbody.innerHTML = topProducts
        .map(
          (p, i) => `
          <tr>
            <td>${i + 1}</td>
            <td><strong>${escapeHtml(p.name)}</strong></td>
            <td class="ad-col-num">${p.qty.toLocaleString("vi-VN")}</td>
            <td class="ad-col-num"><strong>${p.revenue > 0 ? money(p.revenue) : "—"}</strong></td>
          </tr>
        `
        )
        .join("");
    }

    // Top khách hàng chi tiêu
    const custMap = new Map();
    revOrders.forEach((o) => {
      const email = String(o.customer_email || "").trim().toLowerCase();
      const name = o.customer_name || o.shipping_name || email || "Khách hàng";
      const key = email || name;
      if (!custMap.has(key)) {
        custMap.set(key, { name, email: o.customer_email || "", orders: 0, total: 0 });
      }
      const entry = custMap.get(key);
      entry.orders++;
      entry.total += Number(o.total_amount) || 0;
    });

    const topCustomers = Array.from(custMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);

    const topCustTbody = $("#rev-top-customers");
    if (!topCustomers.length) {
      topCustTbody.innerHTML = `<tr><td colspan="4" class="ad-empty-box">Chưa có dữ liệu khách hàng.</td></tr>`;
    } else {
      topCustTbody.innerHTML = topCustomers
        .map(
          (c, i) => `
          <tr>
            <td>${i + 1}</td>
            <td>
              <strong>${escapeHtml(c.name)}</strong>
              ${c.email ? `<span class="ad-subtext">${escapeHtml(c.email)}</span>` : ""}
            </td>
            <td class="ad-col-num">${c.orders.toLocaleString("vi-VN")}</td>
            <td class="ad-col-num"><strong>${money(c.total)}</strong></td>
          </tr>
        `
        )
        .join("");
    }

    // Bảng tổng hợp theo kỳ (mới nhất lên đầu)
    const tbody = $("#rev-breakdown-tbody");
    const descBuckets = [...buckets].reverse();
    if (!descBuckets.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="ad-empty-box">Không có dữ liệu trong khoảng thời gian đã chọn.</td></tr>`;
    } else {
      tbody.innerHTML = descBuckets
        .map(
          (b) => `
          <tr>
            <td><strong>${escapeHtml(b.label)}</strong></td>
            <td class="ad-col-num">${b.validCount.toLocaleString("vi-VN")}</td>
            <td class="ad-col-num">${b.paidCount.toLocaleString("vi-VN")}</td>
            <td class="ad-col-num"><strong style="color:var(--accent-green);">${money(b.paidRevenue)}</strong></td>
            <td class="ad-col-num">${money(b.unpaidRevenue)}</td>
            <td class="ad-col-num">${b.cancelledCount.toLocaleString("vi-VN")} / ${money(b.cancelledRevenue)}</td>
          </tr>
        `
        )
        .join("");
    }
  }

  function exportRevenueCsv() {
    const rows = adminState.revBreakdownRows || [];
    if (!rows.length) {
      toast("Chưa có dữ liệu doanh thu để xuất CSV.");
      return;
    }

    const header = [
      "Kỳ",
      "Số đơn hợp lệ",
      "Số đơn đã thanh toán",
      "Doanh thu thực thu (VND)",
      "Chờ thanh toán (VND)",
      "Số đơn đã hủy",
      "Giá trị đã hủy (VND)"
    ];

    const lines = [
      header.map(csvCell).join(","),
      ...rows.map((b) =>
        [
          b.label,
          b.validCount,
          b.paidCount,
          Math.round(b.paidRevenue),
          Math.round(b.unpaidRevenue),
          b.cancelledCount,
          Math.round(b.cancelledRevenue)
        ]
          .map(csvCell)
          .join(",")
      )
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bao-cao-doanh-thu-makeupstore-${dayKey(new Date())}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Đã xuất file báo cáo doanh thu CSV.");
  }

  /* =====================================================
     TAB 3: QUẢN LÝ KHO (CRUD SẢN PHẨM)
  ===================================================== */

  async function loadInventory() {
    const tbody = $("#inv-tbody");
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" class="ad-empty-box">Đang tải dữ liệu kho sản phẩm...</td></tr>`;
    }
    showAlert("");

    try {
      if (!adminState.meta.categories.length || !adminState.meta.brands.length) {
        await loadMeta();
      }

      const result = await api("/api/products/admin/all");
      const products = unwrapResult(result);
      adminState.inventory = Array.isArray(products) ? products : [];
      adminState.invLoaded = true;
      renderInventory();
      if (adminState.activeTab === "revenue") renderRevenue();
    } catch (err) {
      showAlert(err.message);
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" class="ad-empty-box">${escapeHtml(err.message)}</td></tr>`;
      }
    }
  }

  function renderInventory() {
    const all = adminState.inventory;
    const totalUnits = all.reduce((s, p) => s + Number(p.stock_quantity || 0), 0);
    const lowStock = all.filter((p) => Number(p.stock_quantity || 0) <= 5).length;

    $("#inv-kpi-skus").textContent = all.length.toLocaleString("vi-VN");
    $("#inv-kpi-units").textContent = totalUnits.toLocaleString("vi-VN");
    $("#inv-kpi-low").textContent = lowStock.toLocaleString("vi-VN");

    const kw = adminState.invSearch.trim().toLowerCase();
    const filtered = all.filter((p) => {
      const qty = Number(p.stock_quantity || 0);
      if (adminState.invStockFilter === "low" && qty > 5) return false;
      if (adminState.invStockFilter === "out" && qty !== 0) return false;
      if (!kw) return true;
      return (
        String(p.id || "").includes(kw) ||
        String(p.name || "").toLowerCase().includes(kw) ||
        String(p.brand_name || "").toLowerCase().includes(kw) ||
        String(p.category_name || "").toLowerCase().includes(kw)
      );
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / INV_PER_PAGE));
    if (adminState.invPage > totalPages) adminState.invPage = totalPages;

    const start = (adminState.invPage - 1) * INV_PER_PAGE;
    const pageItems = filtered.slice(start, start + INV_PER_PAGE);

    const infoEl = $("#inv-count-info");
    if (!filtered.length) {
      infoEl.textContent = "Không tìm thấy sản phẩm phù hợp.";
    } else {
      infoEl.textContent = `Hiển thị ${start + 1}–${start + pageItems.length} trong ${filtered.length.toLocaleString("vi-VN")} sản phẩm.`;
    }

    const tbody = $("#inv-tbody");
    if (!pageItems.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="ad-empty-box">Không tìm thấy sản phẩm phù hợp.</td></tr>`;
      renderPagination("inv-pagination", 1, 1, () => {});
      return;
    }

    tbody.innerHTML = pageItems
      .map((p) => {
        const id = Number(p.id);
        const qty = Number(p.stock_quantity || 0);
        const stockClass =
          qty === 0 ? "ad-stock-out" : qty <= 5 ? "ad-stock-low" : "ad-stock-ok";

        return `
          <tr>
            <td>#${id}</td>
            <td>
              <div class="ad-prod-cell">
                <img
                  src="${escapeHtml(safeImgUrl(p.image_url))}"
                  onerror="this.onerror=null;this.src='${PLACEHOLDER}'"
                  alt="${escapeHtml(p.name)}"
                />
                <div>
                  <strong>${escapeHtml(p.name)}</strong>
                  ${p.is_featured ? `<span class="ad-bestseller">BESTSELLER</span>` : ""}
                </div>
              </div>
            </td>
            <td>
              <div>${escapeHtml(p.category_name || "—")}</div>
              <small style="color:var(--muted);">${escapeHtml(p.brand_name || "—")}</small>
            </td>
            <td><strong>${money(p.price)}</strong></td>
            <td>
              <div class="ad-stock-editor">
                <input
                  type="number"
                  min="0"
                  value="${qty}"
                  data-stock-input="${id}"
                  class="ad-stock-input ${stockClass}"
                  aria-label="Số lượng tồn kho"
                />
                <button type="button" class="ad-btn ad-btn-dark ad-btn-sm" data-save-stock="${id}">
                  Lưu
                </button>
              </div>
            </td>
            <td class="ad-col-actions">
              <button type="button" class="ad-btn ad-btn-outline ad-btn-sm" data-edit-product="${id}">
                Sửa
              </button>
              <button type="button" class="ad-btn ad-btn-danger-outline ad-btn-sm" data-delete-product="${id}">
                Xóa
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-save-stock]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.dataset.saveStock);
        const input = tbody.querySelector(`[data-stock-input="${id}"]`);
        const stockQuantity = Number(input?.value);

        if (!Number.isFinite(stockQuantity) || stockQuantity < 0) {
          toast("Số lượng tồn kho không hợp lệ.");
          return;
        }

        btn.disabled = true;
        try {
          await api(`/api/products/${id}/stock`, {
            method: "PATCH",
            body: JSON.stringify({ stock_quantity: Math.floor(stockQuantity) })
          });
          toast("Đã cập nhật tồn kho.");
          await loadInventory();
        } catch (err) {
          toast(err.message);
          btn.disabled = false;
        }
      });
    });

    tbody.querySelectorAll("[data-edit-product]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.editProduct);
        const product = adminState.inventory.find((p) => Number(p.id) === id);
        if (product) openProductForm(product);
      });
    });

    tbody.querySelectorAll("[data-delete-product]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.dataset.deleteProduct);
        const product = adminState.inventory.find((p) => Number(p.id) === id);
        if (
          !confirm(
            `Bạn có chắc muốn xóa sản phẩm "${product?.name || "#" + id}" khỏi kho?`
          )
        ) {
          return;
        }

        btn.disabled = true;
        try {
          await api(`/api/products/${id}`, { method: "DELETE" });
          toast("Đã xóa sản phẩm khỏi kho.");
          await loadInventory();
        } catch (err) {
          toast(err.message);
          btn.disabled = false;
        }
      });
    });

    renderPagination("inv-pagination", adminState.invPage, totalPages, (nextPage) => {
      adminState.invPage = nextPage;
      renderInventory();
    });
  }

  function openProductForm(product) {
    const wrap = $("#inv-form-wrap");
    if (!wrap) return;

    const isEdit = Boolean(product);
    wrap.hidden = false;

    wrap.innerHTML = `
      <div class="ad-crud-head">
        <h2>${isEdit ? `Sửa sản phẩm #${Number(product.id)}` : "Thêm sản phẩm mới vào kho"}</h2>
        <button type="button" id="btnCloseCrudForm" class="ad-btn ad-btn-ghost ad-btn-sm">×</button>
      </div>

      <form id="productCrudForm" class="ad-crud-grid">
        <label class="ad-field ad-crud-full">
          Tên sản phẩm *
          <input class="ad-input" type="text" name="name" required value="${escapeHtml(product?.name || "")}" />
        </label>

        <label class="ad-field">
          Danh mục
          <select class="ad-select" name="category_id">
            <option value="">-- Chọn danh mục --</option>
            ${adminState.meta.categories
              .map(
                (c) => `
              <option value="${Number(c.id)}" ${Number(product?.category_id) === Number(c.id) ? "selected" : ""}>
                ${escapeHtml(c.name)}
              </option>`
              )
              .join("")}
          </select>
        </label>

        <label class="ad-field">
          Thương hiệu
          <select class="ad-select" name="brand_id">
            <option value="">-- Chọn thương hiệu --</option>
            ${adminState.meta.brands
              .map(
                (b) => `
              <option value="${Number(b.id)}" ${Number(product?.brand_id) === Number(b.id) ? "selected" : ""}>
                ${escapeHtml(b.name)}
              </option>`
              )
              .join("")}
          </select>
        </label>

        <label class="ad-field">
          Giá bán (VNĐ) *
          <input class="ad-input" type="number" name="price" min="0" step="1000" required value="${product ? Number(product.price) : ""}" />
        </label>

        <label class="ad-field">
          Số lượng nhập kho *
          <input class="ad-input" type="number" name="stock_quantity" min="0" required value="${product ? Number(product.stock_quantity) : 10}" />
        </label>

        <label class="ad-field ad-crud-full">
          Đường dẫn hình ảnh (URL)
          <div class="ad-img-row">
            <input id="crudImageUrl" class="ad-input" type="url" name="image_url" placeholder="https://..." value="${escapeHtml(product?.image_url || "")}" />
            <img
              id="crudImagePreview"
              class="ad-img-preview"
              src="${escapeHtml(safeImgUrl(product?.image_url))}"
              onerror="this.onerror=null;this.src='${PLACEHOLDER}'"
              alt="Xem trước ảnh"
            />
          </div>
        </label>

        <label class="ad-field ad-crud-full">
          Mô tả sản phẩm
          <textarea class="ad-textarea" name="description" rows="3">${escapeHtml(product?.description || "")}</textarea>
        </label>

        <div class="ad-crud-full">
          <label class="ad-checkbox-row">
            <input type="checkbox" name="is_featured" ${product?.is_featured ? "checked" : ""} />
            Đánh dấu sản phẩm nổi bật (BESTSELLER)
          </label>
        </div>

        <div class="ad-crud-full ad-crud-footer">
          <button type="button" id="btnCancelCrudForm" class="ad-btn ad-btn-outline">Hủy</button>
          <button type="submit" class="ad-btn ad-btn-dark">
            ${isEdit ? "LƯU THAY ĐỔI" : "THÊM VÀO KHO"}
          </button>
        </div>
      </form>
    `;

    wrap.scrollIntoView({ behavior: "smooth", block: "nearest" });

    const closeForm = () => {
      wrap.hidden = true;
      wrap.innerHTML = "";
    };

    $("#btnCloseCrudForm").addEventListener("click", closeForm);
    $("#btnCancelCrudForm").addEventListener("click", closeForm);

    $("#crudImageUrl").addEventListener("input", (e) => {
      $("#crudImagePreview").src = safeImgUrl(e.target.value);
    });

    $("#productCrudForm").addEventListener("submit", async (e) => {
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

        closeForm();
        await loadInventory();
      } catch (err) {
        toast(err.message);
        submitBtn.disabled = false;
      }
    });
  }

  /* =====================================================
     TAB 4: ĐƠN HÀNG CỦA TÔI
  ===================================================== */

  async function loadMyOrders() {
    const box = $("#my-orders-list");
    if (!box) return;
    box.innerHTML = `<div class="ad-empty-box">Đang tải đơn hàng...</div>`;

    try {
      const result = await api("/api/orders/mine");
      const data = unwrapResult(result);
      const list = Array.isArray(data) ? data : data.items || [];

      if (!list.length) {
        box.innerHTML = `<div class="ad-empty-box">Tài khoản này chưa có đơn hàng cá nhân nào.</div>`;
        return;
      }

      box.innerHTML = list
        .map((o) => {
          const methodLabel =
            o.payment_method === "momo"
              ? "Ví MoMo"
              : o.payment_method === "cod"
                ? "COD (Khi nhận hàng)"
                : o.payment_method || "chưa chọn";

          return `
            <article class="ad-order-card">
              <div class="ad-order-main">
                <div class="ad-order-head">
                  <span class="ad-order-id">Mã đơn: #${escapeHtml(String(o.id).slice(0, 8))}</span>
                  ${getStatusBadge(o.status)}
                </div>
                <div class="ad-order-detail">
                  Tổng tiền: <strong>${money(o.total_amount)}</strong>
                  | Thanh toán: <strong>${escapeHtml(o.payment_status || "")}</strong>
                  (${escapeHtml(methodLabel)})
                </div>
              </div>
            </article>
          `;
        })
        .join("");
    } catch (err) {
      box.innerHTML = `<div class="ad-empty-box">${escapeHtml(err.message)}</div>`;
    }
  }

  /* =====================================================
     CHUYỂN TAB & ĐĂNG XUẤT
  ===================================================== */

  function switchTab(tabName) {
    const allowed = ["orders", "revenue", "inventory", "my-orders"];
    const next = allowed.includes(tabName) ? tabName : "orders";
    adminState.activeTab = next;

    document.querySelectorAll(".ad-tab").forEach((btn) => {
      const active = btn.dataset.tab === next;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    $("#tab-orders").hidden = next !== "orders";
    $("#tab-revenue").hidden = next !== "revenue";
    $("#tab-inventory").hidden = next !== "inventory";
    $("#tab-my-orders").hidden = next !== "my-orders";

    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState({}, document.title, url.toString());

    if (next === "orders" && !adminState.ordersLoaded) loadOrders();
    if (next === "revenue") {
      if (!adminState.ordersLoaded) loadOrders();
      else renderRevenue();
      ensureInventoryForRevenue();
    }
    if (next === "inventory" && !adminState.invLoaded) loadInventory();
    if (next === "my-orders") loadMyOrders();
  }

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      // Vẫn dọn dữ liệu cục bộ nếu session đã hết hạn
    } finally {
      localStorage.removeItem("ms_user");
      localStorage.removeItem("ms_token");
      window.location.href = "/";
    }
  }

  /* =====================================================
     KHỞI TẠO
  ===================================================== */

  function bindStaticEvents() {
    document.querySelectorAll(".ad-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    $("#btnAdminLogout")?.addEventListener("click", logout);

    $("#ord-search")?.addEventListener("input", (e) => {
      adminState.orderSearch = e.target.value;
      adminState.orderPage = 1;
      renderOrders();
    });

    $("#ord-reload")?.addEventListener("click", loadOrders);

    // Doanh thu
    document.querySelectorAll("[data-rev-period]").forEach((btn) => {
      btn.addEventListener("click", () => {
        adminState.revPeriod = btn.dataset.revPeriod;
        document.querySelectorAll("[data-rev-period]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        renderRevenue();
      });
    });

    $("#rev-basis")?.addEventListener("change", (e) => {
      adminState.revBasis = e.target.value;
      renderRevenue();
    });

    $("#rev-group")?.addEventListener("change", (e) => {
      adminState.revGroup = e.target.value;
      renderRevenue();
    });

    $("#rev-reload")?.addEventListener("click", async () => {
      await loadOrders();
      ensureInventoryForRevenue();
    });

    $("#rev-export-csv")?.addEventListener("click", exportRevenueCsv);

    // Kho
    $("#inv-search")?.addEventListener("input", (e) => {
      adminState.invSearch = e.target.value;
      adminState.invPage = 1;
      renderInventory();
    });

    $("#inv-stock-filter")?.addEventListener("change", (e) => {
      adminState.invStockFilter = e.target.value;
      adminState.invPage = 1;
      renderInventory();
    });

    $("#inv-reload")?.addEventListener("click", loadInventory);

    $("#btnOpenCreateProduct")?.addEventListener("click", () => {
      openProductForm(null);
    });
  }

  async function init() {
    bindStaticEvents();

    try {
      const result = await api("/api/auth/me");
      const data = unwrapResult(result);
      adminState.user = data.user || null;
    } catch {
      adminState.user = null;
    }

    $("#admin-loading").hidden = true;

    if (!adminState.user) {
      $("#admin-auth-eyebrow").textContent = "CHƯA ĐĂNG NHẬP";
      $("#admin-auth-title").textContent = "Vui lòng đăng nhập Quản trị";
      $("#admin-auth-desc").textContent =
        "Bạn cần đăng nhập tài khoản Quản trị viên để truy cập bảng điều khiển.";
      $("#admin-auth-action").href = "/?open=admin-login";
      $("#admin-auth-action").textContent = "ĐĂNG NHẬP QUẢN TRỊ";
      $("#admin-auth-notice").hidden = false;
      return;
    }

    if (!isAdminUser(adminState.user)) {
      $("#admin-auth-eyebrow").textContent = "KHÔNG CÓ QUYỀN TRUY CẬP";
      $("#admin-auth-title").textContent = "Chỉ dành cho Quản trị viên";
      $("#admin-auth-desc").textContent =
        "Tài khoản hiện tại là tài khoản Khách hàng, không thể truy cập trang Quản trị.";
      $("#admin-auth-action").href = "/";
      $("#admin-auth-action").textContent = "VỀ TRANG CHỦ";
      $("#admin-auth-notice").hidden = false;
      return;
    }

    $("#admin-user-name").textContent = getUserName(adminState.user);
    $("#admin-user-email").textContent = adminState.user.email || "";
    $("#admin-user-box").hidden = false;
    $("#btnAdminLogout").hidden = false;
    $("#admin-app").hidden = false;

    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    await loadMeta();
    switchTab(requestedTab || "orders");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();