const admin = require("firebase-admin");

const db = () => admin.firestore();

const toGeoPoint = (value) => {
  if (value == null) return null;
  if (value instanceof admin.firestore.GeoPoint) return value;
  const lat = value.latitude != null ? value.latitude : value.lat;
  const lng = value.longitude != null ? value.longitude : value.lng;
  if (typeof lat === "number" && typeof lng === "number") {
    return new admin.firestore.GeoPoint(lat, lng);
  }
  throw new Error("Invalid GeoPoint: expected { latitude, longitude }");
};

const fromGeoPoint = (value) => {
  if (!value) return null;
  if (value instanceof admin.firestore.GeoPoint) {
    return {latitude: value.latitude, longitude: value.longitude};
  }
  return value;
};

const toRef = (collection, id) => {
  if (id == null || id === "") return null;
  return db().collection(collection).doc(String(id));
};

const toRefArray = (collection, ids) => {
  if (!Array.isArray(ids)) return [];
  return ids.filter(Boolean).map((id) => toRef(collection, id));
};

const fromRef = (ref) => {
  if (!ref || !ref.id) return null;
  return ref.id;
};

const fromRefArray = (refs) => {
  if (!Array.isArray(refs)) return [];
  return refs.map(fromRef).filter(Boolean);
};

const toTimestamp = (value) => {
  if (value == null) return null;
  if (value instanceof admin.firestore.Timestamp) return value;
  if (typeof value === "number" && value > 1900 && value < 3000) {
    return admin.firestore.Timestamp.fromDate(new Date(value, 0, 1));
  }
  if (typeof value === "string") {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid timestamp: ${value}`);
    }
    return admin.firestore.Timestamp.fromDate(parsed);
  }
  throw new Error("Invalid timestamp");
};

const fromTimestamp = (value) => {
  if (!value) return null;
  if (value instanceof admin.firestore.Timestamp) {
    return value.toDate().toISOString();
  }
  return value;
};

const serializeValue = (value) => {
  if (value == null) return null;
  if (value instanceof admin.firestore.Timestamp) return fromTimestamp(value);
  if (value instanceof admin.firestore.GeoPoint) return fromGeoPoint(value);
  if (value instanceof admin.firestore.DocumentReference) return fromRef(value);
  if (Array.isArray(value)) return value.map(serializeValue);
  if (typeof value === "object") {
    const output = {};
    Object.keys(value).forEach((key) => {
      output[key] = serializeValue(value[key]);
    });
    return output;
  }
  return value;
};

const serializeDoc = (doc) => {
  if (!doc.exists) return null;
  return serializeValue(Object.assign({id: doc.id}, doc.data()));
};

const deserializeBody = (body, schema) => {
  const output = {};

  Object.keys(schema.fields).forEach((field) => {
    if (!(field in body)) return;
    const config = schema.fields[field];
    const value = body[field];
    if (value == null) {
      output[field] = null;
      return;
    }
    if (config.type === "integer") {
      output[field] = parseInt(value, 10);
      return;
    }
    if (config.type === "stringArray") {
      output[field] = Array.isArray(value) ? value.map(String) : [];
      return;
    }
    if (config.type === "timestamp") {
      output[field] = toTimestamp(value);
      return;
    }
    output[field] = value;
  });

  schema.geopoints.forEach((field) => {
    if (!(field in body)) return;
    output[field] = body[field] == null ? null : toGeoPoint(body[field]);
  });

  Object.keys(schema.refs).forEach((field) => {
    if (!(field in body)) return;
    const collection = schema.refs[field];
    output[field] = body[field] == null ? null : toRef(collection, body[field]);
  });

  Object.keys(schema.refArrays).forEach((field) => {
    if (!(field in body)) return;
    const collection = schema.refArrays[field];
    output[field] = toRefArray(collection, body[field] || []);
  });

  return output;
};

module.exports = {
  db,
  deserializeBody,
  fromGeoPoint,
  fromRef,
  fromRefArray,
  fromTimestamp,
  serializeDoc,
  serializeValue,
  toGeoPoint,
  toRef,
  toRefArray,
  toTimestamp,
};
