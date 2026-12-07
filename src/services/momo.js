const crypto = require("crypto");
const config = require("../config");

function sign(raw) {
  return crypto.createHmac("sha256", config.momo.secretKey).update(raw).digest("hex");
}
function safeEqual(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
async function createPayment({ orderId, amount, orderInfo }) {
  const m = config.momo;
  const required = [m.partnerCode, m.accessKey, m.secretKey, m.endpoint, m.redirectUrl, m.ipnUrl];
  if (required.some(v => !v)) throw new Error("Thiếu cấu hình MoMo trong .env.");
  const requestId = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const orderIdMoMo = String(orderId);
  const requestType = m.requestType;
  const extraData = "";
  const lang = "vi";
  const raw = `accessKey=${m.accessKey}&amount=${amount}&extraData=${extraData}&ipnUrl=${m.ipnUrl}& orderId=${orderIdMoMo}&orderInfo=${orderInfo}& partnerCode=${m.partnerCode}&redirectUrl=${m.redirectUrl}&requestId=${requestId}&requestType=${requestType}`;
  // MoMo signature string is exact and whitespace-sensitive; construct without spaces.
  const rawData = `accessKey=${m.accessKey}&amount=${amount}&extraData=${extraData}&ipnUrl=${m.ipnUrl}&orderId=${orderIdMoMo}&orderInfo=${orderInfo}&partnerCode=${m.partnerCode}&redirectUrl=${m.redirectUrl}&requestId=${requestId}&requestType=${requestType}`;
  const signature = sign(rawData);
  const body = { partnerCode: m.partnerCode, accessKey: m.accessKey, requestId, amount: String(amount),
    orderId: orderIdMoMo, orderInfo, redirectUrl: m.redirectUrl, ipnUrl: m.ipnUrl,
    lang, requestType, extraData, signature };
  const response = await fetch(m.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok || data.resultCode !== 0 || !data.payUrl) throw new Error(data.message || "MoMo không tạo được yêu cầu thanh toán.");
  return data;
}
function verifyIpn(body) {
  const m = config.momo;
  const raw = `accessKey=${m.accessKey}&amount=${body.amount}&extraData=${body.extraData || ""}&message=${body.message}& orderId=${body.orderId}& orderInfo=${body.orderInfo}& orderType=${body.orderType}& partnerCode=${body.partnerCode}& payType=${body.payType}& requestId=${body.requestId}& responseTime=${body.responseTime}& resultCode=${body.resultCode}& transId=${body.transId}`;
  const canonical = `accessKey=${m.accessKey}&amount=${body.amount}&extraData=${body.extraData || ""}&message=${body.message}&orderId=${body.orderId}&orderInfo=${body.orderInfo}&orderType=${body.orderType}&partnerCode=${body.partnerCode}&payType=${body.payType}&requestId=${body.requestId}&responseTime=${body.responseTime}&resultCode=${body.resultCode}&transId=${body.transId}`;
  return safeEqual(sign(canonical), body.signature);
}
module.exports = { createPayment, verifyIpn };
