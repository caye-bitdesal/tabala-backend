/* eslint-disable require-jsdoc */
/**
 * Inserta datos mock en Firestore.
 *
 * Uso:
 *   cd functions
 *   gcloud auth application-default login
 *   gcloud config set project tabala-4dece
 *   npm run seed
 */

const admin = require("firebase-admin");

admin.initializeApp({projectId: "tabala-4dece"});
const db = admin.firestore();

const geo = (lat, lng) => new admin.firestore.GeoPoint(lat, lng);
const ts = (year) => admin.firestore.Timestamp.fromDate(new Date(year, 0, 1));

async function seed() {
  const achievementRefs = [];
  for (const item of [
    {
      title: "Campiona Comunitat Valenciana",
      subtitle: "Competició regional",
      logo: "https://example.com/logos/cv.png",
      year: ts(2024),
    },
    {
      title: "Primer premi festes",
      subtitle: "Concurs de tabals",
      logo: "https://example.com/logos/festes.png",
      year: ts(2023),
    },
  ]) {
    achievementRefs.push(await db.collection("achievements").add(item));
  }

  const groupRef = await db.collection("groups").add({
    name: "Colla Tabalera Mock",
    subtitle: "Grup de prova",
    contact: "contacte@tabala.example",
    foundation: 1998,
    history: "Colla creada per proves de l'API.",
    image: "https://example.com/groups/colla.jpg",
    logo: "https://example.com/groups/logo.png",
    location: geo(39.937, -0.101),
    faixa: ["#FFD700", "#000000"],
    shirt: ["#FFFFFF"],
    trousers: ["#000000"],
    achievementsIds: achievementRefs,
    eventIds: [],
    memberIds: [],
  });

  const figureRef = await db.collection("figures").add({
    name: "Figura de prova",
    description: "Descripció de la figura mock",
    mestre: null,
    bases: null,
    alcadors: [],
    contrafort: [],
    escala: [],
    mans: [],
    passador: [],
    segon: [],
    terc: [],
    xicalla: [],
  });

  await db.collection("events").add({
    name: "Festa Major Mock",
    description: "Esdeveniment de prova per a la web pública",
    image: "https://example.com/events/festa.jpg",
    gallery: [
      "https://example.com/events/gallery-1.jpg",
      "https://example.com/events/gallery-2.jpg",
    ],
    location: geo(39.940, -0.105),
    figures: [figureRef],
  });

  await db.collection("events").add({
    name: "Diada de tabal",
    description: "Trobada oberta",
    image: null,
    gallery: [],
    location: geo(39.935, -0.100),
    figures: [],
  });

  console.log("Mock data inserted.");
  console.log("Group ID:", groupRef.id);
  console.log("Figure ID:", figureRef.id);
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
