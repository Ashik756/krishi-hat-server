import {
  listActiveCrops,
  listAllCrops,
  createCrop,
  updateCrop,
  deleteCrop,
} from "./crop.service.js";

export async function getActiveCrops(req, res, next) {
  try {
    res.json(await listActiveCrops());
  } catch (err) {
    next(err);
  }
}

export async function getAllCrops(req, res, next) {
  try {
    res.json(await listAllCrops());
  } catch (err) {
    next(err);
  }
}

export async function postCrop(req, res, next) {
  try {
    const crop = await createCrop(req.body || {});
    res.status(201).json(crop);
  } catch (err) {
    next(err);
  }
}

export async function patchCrop(req, res, next) {
  try {
    res.json(await updateCrop(req.params.id, req.body || {}));
  } catch (err) {
    next(err);
  }
}

export async function removeCrop(req, res, next) {
  try {
    res.json(await deleteCrop(req.params.id));
  } catch (err) {
    next(err);
  }
}
