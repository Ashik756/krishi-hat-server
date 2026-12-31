import {
  processSuccess,
  processFail,
  processCancel,
  processIpn,
  buildResultRedirect,
  listMyPayments,
} from "./payment.service.js";

function readPayload(req) {
  return { ...(req.query || {}), ...(req.body || {}) };
}

async function handleSuccess(req, res) {
  const payload = readPayload(req);
  let result;
  try {
    result = await processSuccess(payload);
  } catch (err) {
    console.error("Success callback failed:", err.message);
    result = {
      outcome: "fail",
      tranId: payload.tran_id || payload.tranId,
      reason: "validation_unavailable",
    };
  }
  res.redirect(302, buildResultRedirect(result));
}

async function handleFail(req, res) {
  const payload = readPayload(req);
  let result;
  try {
    result = await processFail(payload);
  } catch (err) {
    console.error("Fail callback failed:", err.message);
    result = { outcome: "fail", tranId: payload.tran_id || payload.tranId };
  }
  res.redirect(302, buildResultRedirect(result));
}

async function handleCancel(req, res) {
  const payload = readPayload(req);
  let result;
  try {
    result = await processCancel(payload);
  } catch (err) {
    console.error("Cancel callback failed:", err.message);
    result = { outcome: "cancel", tranId: payload.tran_id || payload.tranId };
  }
  res.redirect(302, buildResultRedirect(result));
}

async function handleIpn(req, res) {
  try {
    const result = await processIpn(readPayload(req));
    res.status(200).json({ status: "ok", outcome: result?.outcome || "ignored" });
  } catch (err) {
    console.error("IPN processing failed:", err.message);
    res.status(500).json({ status: "error", message: "IPN processing failed" });
  }
}

async function getMyPayments(req, res, next) {
  try {
    res.json(await listMyPayments(req.dbUser.email));
  } catch (err) {
    next(err);
  }
}

export { handleSuccess, handleFail, handleCancel, handleIpn, getMyPayments };
