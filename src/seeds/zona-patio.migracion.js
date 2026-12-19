import mongoose from "mongoose";
import Mesa from "../models/mesas.js";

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
