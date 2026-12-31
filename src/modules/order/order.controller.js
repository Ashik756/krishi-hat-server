import { createOrder, listMyOrders, getMyOrderByTranId, getMyOrderStats } from "./order.service.js";

export async function postOrder(req, res, next) {
  try {
    res.status(201).json(await createOrder(req.dbUser, req.body || {}));
  } catch (err) {
    next(err);
  }
}

export async function getMyOrders(req, res, next) {
  try {
    res.json(await listMyOrders(req.dbUser.email));
  } catch (err) {
    next(err);
  }
}

export async function getMyStats(req, res, next) {
  try {
    res.json(await getMyOrderStats(req.dbUser.email));
  } catch (err) {
    next(err);
  }
}

export async function getOrderByTran(req, res, next) {
  try {
    res.json(await getMyOrderByTranId(req.dbUser.email, req.params.tranId));
  } catch (err) {
    next(err);
  }
}
