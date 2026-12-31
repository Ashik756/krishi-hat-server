import {
  listUsers,
  setOperatorVerification,
  getAdminStats,
  listAllBatches,
  listAllPayments,
} from "./admin.service.js";

export async function getUsers(req, res, next) {
  try {
    res.json(await listUsers(req.query.role));
  } catch (err) {
    next(err);
  }
}

export async function verifyUser(req, res, next) {
  try {
    const updated = await setOperatorVerification(req.params.id, req.body?.isVerified);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

export async function getStats(req, res, next) {
  try {
    res.json(await getAdminStats());
  } catch (err) {
    next(err);
  }
}

export async function getBatches(req, res, next) {
  try {
    res.json(await listAllBatches(req.query || {}));
  } catch (err) {
    next(err);
  }
}

export async function getPayments(req, res, next) {
  try {
    res.json(await listAllPayments(req.query || {}));
  } catch (err) {
    next(err);
  }
}
