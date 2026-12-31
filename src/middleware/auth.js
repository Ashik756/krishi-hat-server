import { verifyJwt } from "../lib/jwt.js";
import User from "../modules/users/user.model.js";

// Reads the JWT from "Authorization: Bearer <token>" and puts email on req.user.
export async function verifyToken(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Unauthorized" });

    const payload = await verifyJwt(token);
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    next();
  } catch {
    res.status(401).json({ message: "Unauthorized" });
  }
}

// Always look up the user from the database by token email (never trust client email/role).
function verifyRole(role) {
  return async (req, res, next) => {
    try {
      const user = await User.findOne({ email: req.user.email }).lean();
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      if (user.role !== role) {
        return res.status(403).json({ message: `Forbidden: ${role} access only` });
      }
      req.dbUser = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const verifyUser = verifyRole("user");
export const verifyOperator = verifyRole("operator");
export const verifyAdmin = verifyRole("admin");

// Use after verifyOperator for actions that need a verified operator.
export function requireVerifiedOperator(req, res, next) {
  if (!req.dbUser?.isVerified) {
    return res.status(403).json({ message: "Operator account is not verified yet" });
  }
  next();
}
