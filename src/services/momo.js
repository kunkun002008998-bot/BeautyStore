require("dotenv").config();
const crypto = require("crypto");

let config = {};
try {
  config = require("../config");
} catch {
  config = {};
}

function getMoMoConfig() {
  const cfg = config?.momo || {};
  return {
    mock: String(process.env.MOMO_MOCK || "").trim().toLowerCase() === "true",
    appBaseUrl: (process.env.APP_BASE_URL || "http://localhost:3001").trim(),
    partnerCode: (cfg.partnerCode || process.env.MOMO_PARTNER_CODE || "").trim(),
    accessKey: (cfg.accessKey || process.env.MOMO_ACCESS_KEY || "").trim(),
    secretKey: (cfg.secretKey || process.env.MOMO_SECRET_KEY || "").trim(),
    endpoint: (
      cfg.endpoint ||
      process.env.MOMO_ENDPOINT ||
      "https://test-payment.momo.vn/v2/gateway/api/create"
    ).trim(),
    redirectUrl: (
      cfg.redirectUrl ||
      process.env.MOMO_REDIRECT_URL ||
      "http://localhost:3001"
    ).trim(),
    ipnUrl: (cfg.ipnUrl || process.env.MOMO_IPN_URL || "").trim(),
    requestType: (
      cfg.requestType ||
      process.env.MOMO_REQUEST_TYPE ||
      "captureWallet"
    ).trim()
  };
}

function sign(raw, secretKey) {
  return crypto
    .createHmac("sha256", secretKey)
    .update(raw)
    .digest("hex");
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

async function createPayment({ orderId, amount, orderInfo }) {
  const m = getMoMoConfig();
  const orderIdMoMo = String(orderId);

  if (m.mock) {
    const query = new URLSearchParams({
      orderId: orderIdMoMo,
      amount: String(amount)
    });
    const mockPayUrl = `${m.appBaseUrl}/api/payments/momo/mock-pay?${query.toString()}`;
    return {
      resultCode: 0,
      payUrl: mockPayUrl,
      qrCodeUrl: mockPayUrl,
      deeplink: mockPayUrl,
      mockMode: true
    };
  }

  const required = [
    m.partnerCode,
    m.accessKey,
    m.secretKey,
    m.endpoint,
    m.redirectUrl,
    m.ipnUrl
  ];

  if (required.some((v) => !v)) {
    throw new Error("Thiếu cấu hình MoMo trong .env.");
  }

  const requestId = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const extraData = "";
  const lang = "vi";

  const rawData =
    `accessKey=${m.accessKey}` +
    `&amount=${amount}` +
    `&extraData=${extraData}` +
    `&ipnUrl=${m.ipnUrl}` +
    `&orderId=${orderIdMoMo}` +
    `&orderInfo=${orderInfo}` +
    `&partnerCode=${m.partnerCode}` +
    `&redirectUrl=${m.redirectUrl}` +
    `&requestId=${requestId}` +
    `&requestType=${m.requestType}`;

  const signature = sign(rawData, m.secretKey);

  const body = {
    partnerCode: m.partnerCode,
    accessKey: m.accessKey,
    requestId,
    amount: String(amount),
    orderId: orderIdMoMo,
    orderInfo,
    redirectUrl: m.redirectUrl,
    ipnUrl: m.ipnUrl,
    lang,
    requestType: m.requestType,
    extraData,
    signature
  };

  const response = await fetch(m.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) MakeupStoreBeauty/1.0"
    },
    body: JSON.stringify(body)
  });

  const rawText = await response.text();
  let data = null;

  try {
    data = JSON.parse(rawText);
  } catch {
    console.error("MOMO NON-JSON RESPONSE:", {
      endpoint: m.endpoint,
      status: response.status,
      preview: rawText.slice(0, 300)
    });
    throw new Error(
      `Cổng MoMo Sandbox đang phản hồi lỗi HTML (HTTP ${response.status}). Hãy bật MOMO_MOCK=true trong .env để test.`
    );
  }

  if (!response.ok || data.resultCode !== 0 || (!data.payUrl && !data.qrCodeUrl)) {
    throw new Error(data.message || `MoMo từ chối giao dịch (mã ${data.resultCode}).`);
  }

  return {
    ...data,
    mockMode: false
  };
}

function verifyIpn(body) {
  const m = getMoMoConfig();
  const canonical =
    `accessKey=${m.accessKey}` +
    `&amount=${body.amount}` +
    `&extraData=${body.extraData || ""}` +
    `&message=${body.message}` +
    `&orderId=${body.orderId}` +
    `&orderInfo=${body.orderInfo}` +
    `&orderType=${body.orderType}` +
    `&partnerCode=${body.partnerCode}` +
    `&payType=${body.payType}` +
    `&requestId=${body.requestId}` +
    `&responseTime=${body.responseTime}` +
    `&resultCode=${body.resultCode}` +
    `&transId=${body.transId}`;

  return safeEqual(sign(canonical, m.secretKey), body.signature);
}

module.exports = { createPayment, verifyIpn };
