import { env } from "../../config/env.js";
import { httpError } from "../../lib/http-error.js";

const TIMEOUT_MS = 20000;

function assertConfigured() {
  if (!env.sslStoreId || !env.sslStorePassword) {
    throw httpError(503, "Payment gateway is not configured yet. Please try again later.");
  }
}

async function postForm(url, params) {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    body.append(key, value === undefined || value === null ? "" : String(value));
  }

  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw httpError(502, "Payment gateway is unreachable. Please try again.");
  }

  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (!res.ok || !data || typeof data !== "object") {
    throw httpError(502, "Payment gateway returned an invalid response");
  }
  return data;
}

// Creates an SSLCommerz hosted checkout session and returns its GatewayPageURL.
export async function initSslcommerzPayment(order) {
  assertConfigured();

  const payload = await postForm(`${env.sslBaseUrl}/gwprocess/v4/api.php`, {
    store_id: env.sslStoreId,
    store_passwd: env.sslStorePassword,
    total_amount: Number(order.totalAmount).toFixed(2),
    currency: "BDT",
    tran_id: order.tranId,
    success_url: `${env.serverUrl}/api/payment/success`,
    fail_url: `${env.serverUrl}/api/payment/fail`,
    cancel_url: `${env.serverUrl}/api/payment/cancel`,
    ipn_url: `${env.serverUrl}/api/payment/ipn`,
    cus_name: order.buyerName,
    cus_email: order.buyerEmail,
    cus_phone: order.buyerPhone,
    cus_add1: order.deliveryAddress,
    cus_add2: order.deliveryDistrict,
    cus_city: order.deliveryDistrict,
    cus_state: order.deliveryDistrict,
    cus_postcode: "1000",
    cus_country: "Bangladesh",
    cus_fax: "",
    ship_name: order.buyerName,
    ship_add1: order.deliveryAddress,
    ship_add2: order.deliveryDistrict,
    ship_city: order.deliveryDistrict,
    ship_state: order.deliveryDistrict,
    ship_postcode: "1000",
    ship_country: "Bangladesh",
    shipping_method: "NO",
    num_of_item: "1",
    product_name: String(order.batchTitle).slice(0, 120),
    product_category: String(order.cropName).slice(0, 50),
    product_profile: "general",
    value_a: String(order._id),
    value_b: String(order.batchId),
    value_c: order.buyerEmail,
    value_d: order.tranId,
  });

  const gatewayUrl = payload.GatewayPageURL || payload.redirectGatewayURL;
  if (payload.status !== "SUCCESS" || !gatewayUrl) {
    throw httpError(502, payload.failedreason || "Payment gateway rejected the request");
  }
  return gatewayUrl;
}

// Server-to-server validation of a payment using SSLCommerz's validation API.
export async function validateSslcommerzPayment(valId) {
  assertConfigured();

  const query = new URLSearchParams({
    val_id: String(valId),
    store_id: env.sslStoreId,
    store_passwd: env.sslStorePassword,
    format: "json",
    v: "1",
  });

  let res;
  try {
    res = await fetch(`${env.sslBaseUrl}/validator/api/validationserverAPI.php?${query.toString()}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw httpError(502, "Could not reach the payment validator");
  }

  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (!res.ok || !data || typeof data !== "object") {
    throw httpError(502, "Payment validation returned an invalid response");
  }
  return data;
}
