/**
 * Definición de entidades Tabala.
 * Las referencias se envían/reciben como IDs de documento (string).
 * Los GeoPoint como { latitude, longitude }.
 * Los Timestamp como string ISO 8601 o número (año).
 */

const WRITE_ROLES = ["mestre", "admin"];

const ENTITY_SCHEMAS = {
  achievements: {
    collection: "achievements",
    label: "Achievement",
    publicRead: true,
    writeRoles: WRITE_ROLES,
    orderBy: {field: "year", direction: "desc"},
    required: ["title", "year"],
    fields: {
      logo: {type: "string", description: "URI del logo"},
      subtitle: {type: "string"},
      title: {type: "string"},
      year: {type: "timestamp"},
    },
    refs: {},
    refArrays: {},
    geopoints: [],
  },
  figures: {
    collection: "figures",
    label: "Figure",
    publicRead: true,
    writeRoles: WRITE_ROLES,
    orderBy: {field: "name", direction: "asc"},
    required: ["name"],
    fields: {
      description: {type: "string"},
      name: {type: "string"},
    },
    refs: {
      bases: "users",
      mestre: "users",
    },
    refArrays: {
      alcadors: "users",
      contrafort: "users",
      escala: "users",
      mans: "users",
      passador: "users",
      segon: "users",
      terc: "users",
      xicalla: "users",
    },
    geopoints: [],
  },
  events: {
    collection: "events",
    label: "Event",
    publicRead: true,
    writeRoles: WRITE_ROLES,
    orderBy: {field: "name", direction: "asc"},
    required: ["name"],
    fields: {
      description: {type: "string"},
      gallery: {type: "stringArray", description: "URIs de imágenes"},
      image: {type: "string", description: "URI de la imagen"},
      name: {type: "string"},
    },
    refs: {},
    refArrays: {
      figures: "figures",
    },
    geopoints: ["location"],
  },
  groups: {
    collection: "groups",
    label: "Group",
    publicRead: true,
    writeRoles: WRITE_ROLES,
    orderBy: {field: "name", direction: "asc"},
    required: ["name"],
    fields: {
      contact: {type: "string"},
      faixa: {type: "stringArray", description: "Colores de la faixa"},
      foundation: {type: "integer"},
      history: {type: "string"},
      image: {type: "string", description: "URI de la imagen"},
      logo: {type: "string", description: "URI del logo"},
      name: {type: "string"},
      shirt: {type: "stringArray", description: "Colores de la camiseta"},
      subtitle: {type: "string"},
      trousers: {type: "stringArray", description: "Colores del pantalón"},
    },
    refs: {},
    refArrays: {
      achievementsIds: "achievements",
      eventIds: "events",
      memberIds: "users",
    },
    geopoints: ["location"],
  },
  users: {
    collection: "users",
    label: "User",
    publicRead: false,
    writeRoles: ["mestre", "admin"],
    selfUpdate: true,
    orderBy: {field: "name", direction: "asc"},
    required: ["name", "email"],
    fields: {
      aboutMe: {type: "string"},
      email: {type: "string"},
      lastNames: {type: "string"},
      name: {type: "string"},
      phoneNumber: {type: "string"},
      role: {type: "string", enum: ["normal", "mestre", "admin"]},
    },
    refs: {
      groupId: "groups",
    },
    refArrays: {
      achievementsIds: "achievements",
      eventIds: "events",
      figureIds: "figures",
    },
    geopoints: [],
  },
};

module.exports = {
  WRITE_ROLES,
  ENTITY_SCHEMAS,
  VALID_ROLES: ["normal", "mestre", "admin"],
};
