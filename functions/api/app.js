const express = require("express");
const admin = require("firebase-admin");
const logger = require("firebase-functions/logger");
const {ENTITY_SCHEMAS, VALID_ROLES} = require("../lib/schemas");
const {db, deserializeBody, serializeDoc} = require("../lib/firestore");
const {
  canReadUser,
  canWriteUser,
  optionalAuth,
  requireRoles,
} = require("../lib/auth");

const app = express();
app.use(express.json());

const sendError = (res, status, message) => {
  res.status(status).json({error: message});
};

const validateRequired = (body, schema) => {
  const missing = schema.required.filter((field) => {
    const value = body[field];
    return value == null || value === "";
  });
  return missing;
};

const registerCollectionRoutes = (router, key, schema) => {
  const getCollection = () => db().collection(schema.collection);

  router.get(`/${key}`, async (req, res) => {
    try {
      if (!schema.publicRead) {
        const user = await optionalAuth(req);
        if (!user || (user.role || "normal") !== "admin") {
          return sendError(res, 403, "Forbidden");
        }
      }

      const limit = Math.min(parseInt(req.query.limit || "20", 10) || 20, 100);
      const startAfterId = req.query.startAfter || null;
      let query = getCollection()
          .orderBy(schema.orderBy.field, schema.orderBy.direction)
          .limit(limit);

      if (startAfterId) {
        const cursor = await getCollection().doc(startAfterId).get();
        if (!cursor.exists) {
          return sendError(res, 400, "Invalid startAfter id");
        }
        query = query.startAfter(cursor);
      }

      const snap = await query.get();
      const items = snap.docs.map(serializeDoc);
      const lastId = items.length ? items[items.length - 1].id : null;
      res.json({[key]: items, lastId});
    } catch (error) {
      logger.error(`Error listing ${key}`, error);
      sendError(res, 500, `Error listing ${key}`);
    }
  });

  router.get(`/${key}/:id`, async (req, res) => {
    try {
      if (!schema.publicRead) {
        const user = await optionalAuth(req);
        if (!canReadUser(user, req.params.id)) {
          return sendError(res, 403, "Forbidden");
        }
      }

      const doc = await getCollection().doc(req.params.id).get();
      if (!doc.exists) return sendError(res, 404, "Not found");
      res.json(serializeDoc(doc));
    } catch (error) {
      logger.error(`Error getting ${key}`, error);
      sendError(res, 500, `Error getting ${key}`);
    }
  });

  router.post(`/${key}`, async (req, res) => {
    try {
      const user = await requireRoles(req, res, schema.writeRoles);
      if (!user) return;

      const missing = validateRequired(req.body, schema);
      if (missing.length) {
        return sendError(
            res,
            400,
            `Missing required fields: ${missing.join(", ")}`,
        );
      }

      const payload = deserializeBody(req.body, schema);
      const ref = await getCollection().add(payload);
      res.status(201).json({id: ref.id, message: `${schema.label} created`});
    } catch (error) {
      logger.error(`Error creating ${key}`, error);
      sendError(res, 500, error.message || `Error creating ${key}`);
    }
  });

  router.put(`/${key}/:id`, async (req, res) => {
    try {
      const user = await optionalAuth(req);
      if (!canWriteUser(user, req.params.id, schema)) {
        return sendError(res, 403, "Forbidden");
      }

      const docRef = getCollection().doc(req.params.id);
      const existing = await docRef.get();
      if (!existing.exists) return sendError(res, 404, "Not found");

      const payload = deserializeBody(req.body, schema);
      if (Object.keys(payload).length === 0) {
        return sendError(res, 400, "No valid fields to update");
      }

      await docRef.update(payload);
      const updated = await docRef.get();
      res.json(serializeDoc(updated));
    } catch (error) {
      logger.error(`Error updating ${key}`, error);
      sendError(res, 500, error.message || `Error updating ${key}`);
    }
  });

  router.delete(`/${key}/:id`, async (req, res) => {
    try {
      const user = await requireRoles(req, res, schema.writeRoles);
      if (!user) return;

      const docRef = getCollection().doc(req.params.id);
      const existing = await docRef.get();
      if (!existing.exists) return sendError(res, 404, "Not found");

      await docRef.delete();
      res.json({id: req.params.id, message: `${schema.label} deleted`});
    } catch (error) {
      logger.error(`Error deleting ${key}`, error);
      sendError(res, 500, `Error deleting ${key}`);
    }
  });
};

// eslint-disable-next-line new-cap
const router = express.Router();
Object.entries(ENTITY_SCHEMAS).forEach(([key, schema]) => {
  registerCollectionRoutes(router, key, schema);
});

router.get("/schemas", (_req, res) => {
  res.json(ENTITY_SCHEMAS);
});

router.post("/admin/set-role", async (req, res) => {
  try {
    const user = await requireRoles(req, res, ["admin"]);
    if (!user) return;

    const {uid, role, groupId, groupRole} = req.body || {};
    if (!uid || !role) {
      return sendError(res, 400, "Missing required fields: uid, role");
    }
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({
        error: "Invalid role",
        validRoles: VALID_ROLES,
      });
    }

    const userRecord = await admin.auth().getUser(uid);
    const claims = Object.assign({}, userRecord.customClaims || {}, {role});
    if (groupId !== undefined) {
      if (groupId === null) delete claims.groupId;
      else claims.groupId = groupId;
    }
    if (groupRole !== undefined) {
      if (groupRole === null) delete claims.groupRole;
      else claims.groupRole = groupRole;
    }

    await admin.auth().setCustomUserClaims(uid, claims);
    await admin.firestore().collection("users").doc(uid).set(
        {role},
        {merge: true},
    );
    res.json({message: "Role updated", uid, claims});
  } catch (error) {
    logger.error("Error setting user role", error);
    sendError(res, 500, "Error setting user role");
  }
});

app.use("/v1", router);

app.get("/health", (_req, res) => {
  res.json({status: "ok"});
});

module.exports = app;
