const admin = require("firebase-admin");

const parseBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  return authHeader.split("Bearer ")[1].trim();
};

const optionalAuth = async (req) => {
  const token = parseBearerToken(req);
  if (!token) return null;
  try {
    return await admin.auth().verifyIdToken(token);
  } catch (error) {
    return null;
  }
};

const requireAuth = async (req, res) => {
  const token = parseBearerToken(req);
  if (!token) {
    res.status(401).json({error: "Unauthorized"});
    return null;
  }
  try {
    const user = await admin.auth().verifyIdToken(token);
    req.user = user;
    return user;
  } catch (error) {
    res.status(401).json({error: "Unauthorized: Invalid token"});
    return null;
  }
};

const requireRoles = async (req, res, allowedRoles) => {
  const user = await requireAuth(req, res);
  if (!user) return null;
  const role = user.role || "normal";
  if (!allowedRoles.includes(role)) {
    res.status(403).json({error: "Forbidden: Insufficient role"});
    return null;
  }
  return user;
};

const canReadUser = (requester, userId) => {
  if (!requester) return false;
  const role = requester.role || "normal";
  return role === "admin" || requester.uid === userId;
};

const canWriteUser = (requester, userId, schema) => {
  if (!requester) return false;
  const role = requester.role || "normal";
  if (role === "admin" || schema.writeRoles.includes(role)) return true;
  if (schema.selfUpdate && requester.uid === userId) return true;
  return false;
};

module.exports = {
  canReadUser,
  canWriteUser,
  optionalAuth,
  requireAuth,
  requireRoles,
};
