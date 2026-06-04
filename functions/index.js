/**
 * Import function triggers from their respective submodules:
 *
 * const {onCall} = require("firebase-functions/v2/https");
 * const {onDocumentWritten} = require("firebase-functions/v2/firestore");
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

const {setGlobalOptions} = require("firebase-functions");
const {onRequest} = require("firebase-functions/https");
const logger = require("firebase-functions/logger");

// For cost control, you can set the maximum number of containers that can be
// running at the same time. This helps mitigate the impact of unexpected
// traffic spikes by instead downgrading performance. This limit is a
// per-function limit. You can override the limit for each function using the
// `maxInstances` option in the function's options, e.g.
// `onRequest({maxInstances: 5 }, (req, res) => {... })`.
// NOTE: setGlobalOptions does not apply to functions using the v1 API. V1
// functions should each use functions.runWith({maxInstances: 10 }) instead.
// In the v1 API, each function can only serve one request per container, so
// this will be the maximum concurrent request count.
setGlobalOptions({region: "europe-southwest1", maxInstances: 10});

// Create and deploy your first functions
// https://firebase.google.com/docs/functions/get-started

// exports.helloWorld = onRequest((request, response) => {
//   logger.info("Hello logs!", {structuredData: true});
//   response.send("Hello from Firebase!");
// });


const functions = require("firebase-functions");
const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();

// Middleware para verificar autenticación y rol
const authenticateAndAuthorize = async (req, res, allowedRoles) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !req.headers.authorization.startsWith("Bearer")) {
    res.status(403).send("Unauthorized");
    return null;
  }
  const idToken = req.headers.authorization.split("Bearer")[1];
  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    req.user = decodedToken; // Añadir el token decodificado a la solicitud

    // Verificar el rol
    const userRole = decodedToken.role || "normal";
    if (!allowedRoles.includes(userRole)) {
      res.status(403).send("Forbidden: Insufficient role");
      return null;
    }
    return decodedToken;
  } catch (error) {
    res.status(403).send("Unauthorized: Invalid token");
    return null;
  }
};

// Endpoint POST /events
exports.createEvent = functions.https.onRequest(async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*"); // Para CORS
  if (req.method === "OPTIONS") {
    res.set("Access-Control-Allow-Methods", "POST");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.status(204).send("");
    return;
  }

  if (req.method !== "POST") {
    res.status(405).send("Method Not Allowed");
    return;
  }

  const authRoles = ["mestre", "admin"];
  const user = await authenticateAndAuthorize(req, res, authRoles);
  if (!user) return; // La respuesta ya se envió en authenticateAndAuthorize

  const {name, description, location, dateStart, dateEnd} = req.body;

  if (!name || !dateStart) {
    res.status(400).send("Missing required fields: name, dateStart");
    return;
  }

  try {
    const isMestre = user.role === "mestre";
    if (isMestre && user.groupId && req.body.groupId) {
      if (user.groupId !== req.body.groupId) {
        res.status(403).send("This is not your group");
        return;
      }
    }

    const newEventRef = await db.collection("events").add({
      name,
      description: description || null,
      location: location || null,
      dateStart,
      dateEnd: dateEnd || null,
      image: null,
      gallery: [],
      figures: [],
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      createdBy: user.uid,
    // Si tienes groupId en el evento, podrías asignarlo aquí
    // groupId: req.body.groupId || user.groupId || null
    });

    const message = "Event created successfully";

    res.status(201).send({id: newEventRef.id, message: message});
  } catch (error) {
    console.error("Error creating event:", error);
    res.status(500).send("Error creating event");
  }
});

exports.listEvents = onRequest(async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  if (req.method === "OPTIONS") {
    res.set("Access-Control-Allow-Methods", "GET");
    res.set("Access-Control-Allow-Headers", "Content-Type,Authorization");
    res.status(204).send("");
    return;
  }
  if (req.method !== "GET") {
    res.status(405).send("Method Not Allowed");
    return;
  }

  const authHeader = (req.headers.authorization || "").trim();
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).send("Unauthorized");
    return;
  }

  const idToken = authHeader.split("Bearer ")[1];
  try {
    await admin.auth().verifyIdToken(idToken);
  } catch (err) {
    logger.error("Invalid ID token", err);
    res.status(401).send("Unauthorized: Invalid token");
    return;
  }

  const limit = Math.min(parseInt(req.query.limit || "20", 10), 100);
  const startAfterId = req.query.startAfter || null;

  try {
    let query = db.collection("events")
        .orderBy("dateStart", "desc")
        .limit(limit);
    if (startAfterId) {
      const startDoc = await db.collection("events").doc(startAfterId).get();
      if (!startDoc.exists) {
        res.status(400).send("Invalid startAfter id");
        return;
      }
      query = query.startAfter(startDoc);
    }

    const snap = await query.get();
    const events = [];
    snap.forEach((doc) => {
      const data = doc.data();
      events.push(Object.assign({id: doc.id}, data));
    });

    // If there may be more pages, return lastId for pagination
    const lastId = events.length ? events[events.length-1].id : null;
    res.status(200).json({events, lastId});
  } catch (err) {
    logger.error("Error listing events", err);
    res.status(500).send("Error listing events");
  }
});
