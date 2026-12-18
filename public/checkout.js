"use strict";

(() => {
  const CART_KEY = "ms_cart";
  const PLACEHOLDER =
    "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=700&q=80";

  const $ = (selector) => document.querySelector(selector);

  const money = (amount) =>
    new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      maximumFractionDigits: 0
    }).format(Number(amount) || 0);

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

  const unwrapResult = (result) => result?.data || result;

  const isAdminUser = (user) =>
    String(user?.role || "").toLowerCase() === "admin";

  const readCart = () => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const clearCart = () => {
    localStorage.setItem(CART_KEY, "[]");
  };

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

  let momoPollTimer = null;
  let momoCountdownTimer = null;
  let currentUser = null;

  function stopMoMoTimers() {
    if (momoPollTimer) {
      clearInterval(momoPollTimer);
      momoPollTimer = null;
    }
    if (momoCountdownTimer) {
      clearInterval(momoCountdownTimer);
      momoCountdownTimer = null;
    }
  }

  window.addEventListener("beforeunload", stopMoMoTimers);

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
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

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
      if (el) el.hidden = id !== activeId;
    });
  }

  function showResult({ eyebrow, title, description, orderId, method, total }) {
    stopMoMoTimers();
    showAlert("");

    $("#co-result-eyebrow").textContent = eyebrow || "XÁC NHẬN ĐƠN HÀNG";
    $("#co-result-title").textContent = title;
    $("#co-result-desc").textContent = description || "";

    const meta = $("#co-result-meta");
    if (orderId) {
      meta.hidden = false;
      $("#co-result-order-id").textContent = "#" + String(orderId).slice(0, 8);
      $("#co-result-method").textContent = method || "COD";
      $("#co-result-total").textContent = money(total);
    } else {
      meta.hidden = true;
    }

    showSection("co-result");
  }

  function calcTotals(cart) {
    const count = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
    const total = cart.reduce(
      (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0),
      0
    );
    return { count, total };
  }

  function renderCart(cart) {
    const { count, total } = calcTotals(cart);

    $("#co-subtitle-count").textContent = String(count);
    $("#co-subtitle-total").textContent = money(total);
    $("#co-subtotal").textContent = money(total);
    $("#co-grand-total").textContent = money(total);

    $("#co-items").innerHTML = cart
      .map((item) => {
        const qty = Number(item.quantity || 0);
        const lineTotal = Number(item.price || 0) * qty;
        const imgSrc = item.image_url || PLACEHOLDER;

        return `
          <div class="co-item">
            <img
              src="${escapeHtml(imgSrc)}"
              onerror="this.onerror=null;this.src='${PLACEHOLDER}'"
              alt="${escapeHtml(item.name)}"
            />
            <div class="co-item-info">
              <div class="co-item-brand">${escapeHtml(item.brand_name || "")}</div>
              <div class="co-item-name">${escapeHtml(item.name)}</div>
              <div class="co-item-qty">Số lượng: ${qty}</div>
            </div>
            <div class="co-item-price">${money(lineTotal)}</div>
          </div>
        `;
      })
      .join("");
  }

  function getSelectedMethod() {
    return (
      document.querySelector('input[name="paymentMethod"]:checked')?.value === "momo"
        ? "momo"
        : "cod"
    );
  }

  function updatePaymentUI() {
    const method = getSelectedMethod();
    const isMoMo = method === "momo";

    document.querySelectorAll("[data-payment-card]").forEach((card) => {
      const active = card.dataset.paymentCard === method;
      card.classList.toggle("is-selected", active && !isMoMo);
      card.classList.toggle("is-momo-selected", active && isMoMo);
    });

    const btn = $("#checkoutSubmitBtn");
    if (btn) {
      btn.textContent = isMoMo ? "TẠO ĐƠN & LẤY MÃ QR MOMO" : "ĐẶT HÀNG COD";
      btn.classList.toggle("is-momo", isMoMo);
    }
  }

  function showMoMoPayment({ orderId, amount, qrCodeUrl, payUrl, mockMode }) {
    stopMoMoTimers();
    showAlert("");

    const qrData = qrCodeUrl || payUrl;
    const qrImgSrc =
      "https://api.qrserver.com/v1/create-qr-code/?size=230x230&margin=10&data=" +
      encodeURIComponent(qrData);

    $("#co-momo-order-id").textContent = "#" + String(orderId).slice(0, 8);
    $("#co-momo-amount").textContent = money(amount);
    $("#co-momo-qr-img").src = qrImgSrc;
    $("#co-momo-timer").textContent = "Mã QR hết hạn sau: 10:00";

    const actions = $("#co-momo-actions");
    if (mockMode) {
      actions.innerHTML = `
        <button type="button" id="btnMoMoConfirmPaid" class="co-btn-primary is-momo">
          XÁC NHẬN ĐÃ QUÉT MÃ (SANDBOX)
        </button>
        <button type="button" id="btnMoMoCancelPaid" class="co-btn-secondary">
          HỦY GIAO DỊCH
        </button>
      `;
    } else {
      actions.innerHTML = `
        <a href="${escapeHtml(payUrl)}" target="_blank" rel="noopener" class="co-btn-primary is-momo">
          MỞ TRANG THANH TOÁN MOMO
        </a>
        <a href="/?open=orders" class="co-btn-secondary">
          XEM TRONG ĐƠN HÀNG CỦA TÔI
        </a>
      `;
    }

    showSection("co-momo");

    // Đếm ngược 10 phút
    let secondsLeft = 10 * 60;
    momoCountdownTimer = setInterval(() => {
      secondsLeft--;
      const timerEl = $("#co-momo-timer");
      if (!timerEl) return;

      if (secondsLeft <= 0) {
        stopMoMoTimers();
        timerEl.textContent =
          "Mã QR đã hết hạn. Vui lòng tạo lại giao dịch trong Đơn hàng của tôi.";
        return;
      }

      const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
      const ss = String(secondsLeft % 60).padStart(2, "0");
      timerEl.textContent = `Mã QR hết hạn sau: ${mm}:${ss}`;
    }, 1000);

    // Tự động kiểm tra trạng thái thanh toán mỗi 3 giây
    momoPollTimer = setInterval(async () => {
      try {
        const stRes = await api(
          `/api/payments/momo/status/${encodeURIComponent(orderId)}`
        );
        const stData = unwrapResult(stRes);

        if (stData.paymentStatus === "paid") {
          showResult({
            eyebrow: "THANH TOÁN THÀNH CÔNG",
            title: "Đã nhận thanh toán MoMo!",
            description:
              "Thanh toán QR MoMo thành công. Đơn hàng của bạn đã được xác nhận và đang chuẩn bị.",
            orderId,
            method: "Ví MoMo",
            total: amount
          });
        } else if (
          stData.paymentStatus === "failed" ||
          stData.status === "cancelled"
        ) {
          showResult({
            eyebrow: "ĐÃ HỦY GIAO DỊCH",
            title: "Giao dịch MoMo đã bị hủy",
            description:
              "Đơn hàng đã được hủy và số lượng sản phẩm đã được hoàn lại kho.",
            orderId,
            method: "Ví MoMo",
            total: amount
          });
        }
      } catch {
        // Bỏ qua lỗi mạng tạm thời
      }
    }, 3000);

    // Nút Sandbox xác nhận / hủy
    const confirmBtn = $("#btnMoMoConfirmPaid");
    const cancelBtn = $("#btnMoMoCancelPaid");

    confirmBtn?.addEventListener("click", async () => {
      confirmBtn.disabled = true;
      if (cancelBtn) cancelBtn.disabled = true;
      confirmBtn.textContent = "ĐANG XÁC NHẬN...";

      try {
        await api("/api/payments/momo/mock-confirm", {
          method: "POST",
          body: JSON.stringify({ orderId, action: "success" })
        });
        showResult({
          eyebrow: "THANH TOÁN THÀNH CÔNG",
          title: "Đã nhận thanh toán MoMo!",
          description:
            "Thanh toán QR MoMo thành công! Đơn hàng đã được xác nhận.",
          orderId,
          method: "Ví MoMo",
          total: amount
        });
      } catch (err) {
        showAlert(err.message);
        confirmBtn.disabled = false;
        if (cancelBtn) cancelBtn.disabled = false;
        confirmBtn.textContent = "XÁC NHẬN ĐÃ QUÉT MÃ (SANDBOX)";
      }
    });

    cancelBtn?.addEventListener("click", async () => {
      cancelBtn.disabled = true;
      if (confirmBtn) confirmBtn.disabled = true;
      cancelBtn.textContent = "ĐANG HỦY...";

      try {
        await api("/api/payments/momo/mock-confirm", {
          method: "POST",
          body: JSON.stringify({ orderId, action: "cancel" })
        });
        showResult({
          eyebrow: "ĐÃ HỦY GIAO DỊCH",
          title: "Đã hủy giao dịch MoMo",
          description:
            "Đã hủy giao dịch và hoàn lại tồn kho sản phẩm.",
          orderId,
          method: "Ví MoMo",
          total: amount
        });
      } catch (err) {
        showAlert(err.message);
        cancelBtn.disabled = false;
        if (confirmBtn) confirmBtn.disabled = false;
        cancelBtn.textContent = "HỦY GIAO DỊCH";
      }
    });
  }

  async function initCheckout() {
    try {
      const result = await api("/api/auth/me");
      const data = unwrapResult(result);
      currentUser = data.user || null;
    } catch {
      currentUser = null;
    }

    if (!currentUser) {
      $("#co-auth-eyebrow").textContent = "CHƯA ĐĂNG NHẬP";
      $("#co-auth-title").textContent = "Vui lòng đăng nhập";
      $("#co-auth-desc").textContent =
        "Bạn cần đăng nhập tài khoản khách hàng trước khi thanh toán.";
      $("#co-auth-action").href = "/?open=login";
      $("#co-auth-action").textContent = "ĐĂNG NHẬP NGAY";
      showSection("co-auth-notice");
      return;
    }

    if (isAdminUser(currentUser)) {
      $("#co-auth-eyebrow").textContent = "QUẢN TRỊ VIÊN";
      $("#co-auth-title").textContent = "Không thể đặt hàng";
      $("#co-auth-desc").textContent =
        "Tài khoản Quản trị không sử dụng chức năng mua hàng.";
      $("#co-auth-action").href = "/";
      $("#co-auth-action").textContent = "VỀ TRANG CHỦ";
      showSection("co-auth-notice");
      return;
    }

    const cart = readCart();
    if (!cart.length) {
      showSection("co-empty");
      return;
    }

    renderCart(cart);

    // Tự điền tên & số điện thoại nếu tài khoản có sẵn
    const nameInput = $("#shippingName");
    const phoneInput = $("#shippingPhone");
    const userName = currentUser.fullName || currentUser.full_name || "";
    if (nameInput && !nameInput.value && userName) nameInput.value = userName;
    if (phoneInput && !phoneInput.value && currentUser.phone) {
      phoneInput.value = currentUser.phone;
    }

    updatePaymentUI();
    showSection("co-layout");
  }

  $("#checkoutForm")?.addEventListener("change", (event) => {
    if (event.target.name === "paymentMethod") {
      updatePaymentUI();
    }
  });

  $("#checkoutForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showAlert("");

    const cart = readCart();
    if (!cart.length) {
      showSection("co-empty");
      return;
    }

    const shippingName = $("#shippingName").value.trim();
    const shippingPhone = $("#shippingPhone").value.trim();
    const shippingAddress = $("#shippingAddress").value.trim();
    const paymentMethod = getSelectedMethod();

    if (!shippingName) {
      showAlert("Vui lòng nhập họ và tên người nhận.");
      $("#shippingName").focus();
      return;
    }
    if (!shippingPhone || !/^[\d\s+\-().]{8,30}$/.test(shippingPhone)) {
      showAlert("Vui lòng nhập số điện thoại nhận hàng hợp lệ.");
      $("#shippingPhone").focus();
      return;
    }
    if (!shippingAddress) {
      showAlert("Vui lòng nhập địa chỉ giao hàng.");
      $("#shippingAddress").focus();
      return;
    }

    const submitBtn = $("#checkoutSubmitBtn");
    submitBtn.disabled = true;
    submitBtn.textContent = "ĐANG TẠO ĐƠN HÀNG...";

    let createdOrderId = null;
    const { total: cartTotal } = calcTotals(cart);

    try {
      const payload = {
        shippingName,
        shippingPhone,
        shippingAddress,
        paymentMethod,
        items: cart.map((item) => ({
          productId: item.id,
          quantity: item.quantity
        }))
      };

      // 1. Tạo đơn hàng
      const orderResult = await api("/api/orders", {
        method: "POST",
        body: JSON.stringify(payload)
      });

      const orderData = unwrapResult(orderResult);
      const orderId = orderData.orderId || orderData.order?.id || orderData.id;

      if (!orderId) {
        throw new Error("Không nhận được mã đơn hàng.");
      }

      createdOrderId = orderId;
      const finalAmount =
        orderData.totalAmount ?? orderData.order?.total_amount ?? cartTotal;

      // 2A. COD -> hoàn tất ngay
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

      // 2B. MoMo -> xóa giỏ hàng trước khi gọi tạo QR để tránh tạo đơn trùng nếu lỗi mạng
      clearCart();
      submitBtn.textContent = "ĐANG TẠO MÃ QR MOMO...";

      const paymentResult = await api("/api/payments/momo/create", {
        method: "POST",
        body: JSON.stringify({ orderId })
      });

      const paymentData = unwrapResult(paymentResult);
      if (!paymentData.qrCodeUrl && !paymentData.payUrl) {
        throw new Error("Không nhận được dữ liệu mã QR MoMo.");
      }

      showMoMoPayment({
        orderId: paymentData.orderId || orderId,
        amount: paymentData.amount ?? finalAmount,
        qrCodeUrl: paymentData.qrCodeUrl,
        payUrl: paymentData.payUrl,
        mockMode: paymentData.mockMode
      });
    } catch (error) {
      if (createdOrderId && paymentMethod === "momo") {
        showResult({
          eyebrow: "CHỜ THANH TOÁN MOMO",
          title: "Đơn hàng đã được tạo",
          description:
            "Chưa thể khởi tạo mã QR MoMo lúc này (" +
            error.message +
            "). Bạn có thể bấm 'Thanh toán MoMo' trong mục Đơn hàng của tôi.",
          orderId: createdOrderId,
          method: "Ví MoMo",
          total: cartTotal
        });
        return;
      }

      showAlert(error.message || "Không thể tạo đơn hàng.");
    } finally {
      submitBtn.disabled = false;
      updatePaymentUI();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCheckout);
  } else {
    initCheckout();
  }
})();