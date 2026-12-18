import mongoose from "mongoose";
import Mesa from "../models/mesas.js";

// Migración única: la zona "terraza" pasó a llamarse "patio".
// Actualiza las mesas que ya estaban guardadas con la zona vieja.
// Se puede correr más de una vez: si no quedan mesas en "terraza", no cambia nada.
const migrarZonaPatio = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const resultado = await Mesa.updateMany(
      { zona: "terraza" },
      { $set: { zona: "patio" } },
      { runValidators: false }
    );

    console.log(`Mesas pasadas de "terraza" a "patio": ${resultado.modifiedCount}`);
  } catch (error) {
    console.error("Error al migrar la zona de las mesas:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

migrarZonaPatio();
