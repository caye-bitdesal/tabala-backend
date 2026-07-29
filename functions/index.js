const {setGlobalOptions} = require("firebase-functions");
const {onRequest} = require("firebase-functions/https");
const {beforeUserCreated} = require("firebase-functions/identity");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const apiApp = require("./api/app");

setGlobalOptions({region: "europe-southwest1", maxInstances: 10});

admin.initializeApp();

const setCors = (req, res, next) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }
  next();
};

const forwardToApi = (req, res, path, method) => {
  if (method) req.method = method;
  const params = new URLSearchParams();
  Object.entries(req.query || {}).forEach(([key, value]) => {
    if (value != null) params.set(key, String(value));
  });
  const qs = params.toString();
  req.url = path + (qs ? `?${qs}` : "");
  setCors(req, res, () => apiApp(req, res));
};

exports.api = onRequest((req, res) => {
  setCors(req, res, () => apiApp(req, res));
});

exports.beforeUserCreate = beforeUserCreated(async (event) => {
  const user = event.data;
  if (!user) return;

  await admin.firestore().collection("users").doc(user.uid).set({
    name: user.displayName || "",
    lastNames: "",
    email: user.email || "",
    phoneNumber: "",
    aboutMe: "",
    role: "normal",
    achievementsIds: [],
    eventIds: [],
    figureIds: [],
  });

  logger.info("User profile created", {uid: user.uid});

  return {
    customClaims: {role: "normal"},
  };
});

exports.setUserRole = onRequest((req, res) => {
  forwardToApi(req, res, "/v1/admin/set-role", "POST");
});

exports.listEvents = onRequest((req, res) => {
  forwardToApi(req, res, "/v1/events");
});

exports.createEvent = onRequest((req, res) => {
  forwardToApi(req, res, "/v1/events", "POST");
});
