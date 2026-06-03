const functions = require('firebase-functions');
const admin = require('firebase-admin');

functions.setGlobalOptions({ maxInstances: 10 });

const logger = require('firebase-functions/logger');

admin.initializeApp();
const db = admin.firestore();

/**
 * Middleware para verificar autenticación y rol.
 * Devuelve decodedToken si OK, o responde y retorna null en caso contrario.
 */
const authenticateAndAuthorize = async (req, res, allowedRoles) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(403).send('Unauthorized');
    return null;
  }

  const idToken = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    req.user = decodedToken;

    const userRole = decodedToken.role || 'normal';
    if (!allowedRoles.includes(userRole)) {
      res.status(403).send('Forbidden: Insufficient role');
      return null;
    }

    return decodedToken;
  } catch (err) {
    logger.error('Token verification failed', err);
    res.status(403).send('Unauthorized: Invalid token');
    return null;
  }
};

/**
 * Endpoint POST /events
 */
exports.createEvent = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');

  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.status(204).send('');
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).send('Method Not Allowed');
    return;
  }

  const user = await authenticateAndAuthorize(req, res, ['mestre', 'admin']);
  if (!user) return;

  const { name, description, location, date_start, date_end } = req.body;

  if (!name || !date_start) {
    res.status(400).send('Missing required fields: name, date_start');
    return;
  }

  try {
    const newEventRef = await db.collection('events').add({
      name,
      description: description || null,
      location: location || null,
      date_start,
      date_end: date_end || null,
      image: null,
      gallery: [],
      figures: [],
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      createdBy: user.uid
    });

    res.status(201).send({ id: newEventRef.id, message: 'Event created successfully' });
  } catch (err) {
    logger.error('Error creating event:', err);
    res.status(500).send('Error creating event');
  }
});