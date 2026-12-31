import { chatWithAssistant } from "./ai.service.js";

export async function postChat(req, res, next) {
  try {
    res.json(await chatWithAssistant(req.body));
  } catch (err) {
    next(err);
  }
}
