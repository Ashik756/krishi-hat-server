import {
  listPublicBatches,
  getPublicBatch,
  listMyBatches,
  createBatch,
  updateBatch,
  deleteBatch,
  changeBatchStatus,
  getBatchOrders,
} from "./batch.service.js";

export async function getBatches(req, res, next) {
  try {
    res.json(await listPublicBatches(req.query || {}));
  } catch (err) {
    next(err);
  }
}

export async function getBatch(req, res, next) {
  try {
    res.json(await getPublicBatch(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function getMyBatches(req, res, next) {
  try {
    res.json(await listMyBatches(req.dbUser.email));
  } catch (err) {
    next(err);
  }
}

export async function postBatch(req, res, next) {
  try {
    res.status(201).json(await createBatch(req.dbUser, req.body || {}));
  } catch (err) {
    next(err);
  }
}

export async function patchBatch(req, res, next) {
  try {
    res.json(await updateBatch(req.dbUser, req.params.id, req.body || {}));
  } catch (err) {
    next(err);
  }
}

export async function removeBatch(req, res, next) {
  try {
    res.json(await deleteBatch(req.dbUser, req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function patchBatchStatus(req, res, next) {
  try {
    res.json(await changeBatchStatus(req.dbUser, req.params.id, req.body?.status));
  } catch (err) {
    next(err);
  }
}

export async function getOrdersOfBatch(req, res, next) {
  try {
    res.json(await getBatchOrders(req.dbUser, req.params.id));
  } catch (err) {
    next(err);
  }
}
