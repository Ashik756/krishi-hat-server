import { getOperatorStats } from "./operator.service.js";

export async function getStats(req, res, next) {
  try {
    res.json(await getOperatorStats(req.dbUser.email));
  } catch (err) {
    next(err);
  }
}
