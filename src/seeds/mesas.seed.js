// Carga las mesas del restaurante para poder reservar.
// Sin mesas activas no hay disponibilidad y todos los turnos salen "Completo".
// Si una mesa ya existe (mismo nombre), no la toca: se puede correr más de una vez.
import mongoose from "mongoose";
import Mesa from "../models/mesas.js";

// 12 mesas en las tres zonas, con capacidades variadas (de 2 a 8 personas).
const MESAS = [
  { nombre: "V1", zona: "ventanal", capacidad: 2 },
  { nombre: "V2", zona: "ventanal", capacidad: 2 },
  { nombre: "V3", zona: "ventanal", capacidad: 4 },
  { nombre: "V4", zona: "ventanal", capacidad: 4 },
  { nombre: "S1", zona: "salon", capacidad: 2 },
  { nombre: "S2", zona: "salon", capacidad: 4 },
  { nombre: "S3", zona: "salon", capacidad: 4 },
  { nombre: "S4", zona: "salon", capacidad: 6 },
  { nombre: "S5", zona: "salon", capacidad: 8 },
  { nombre: "P1", zona: "patio", capacidad: 2 },
  { nombre: "P2", zona: "patio", capacidad: 4 },
  { nombre: "P3", zona: "patio", capacidad: 6 },
];

const cargarMesas = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    let creadas = 0;
    for (const mesa of MESAS) {
      const existe = await Mesa.exists({ nombre: mesa.nombre });
      if (existe) continue;
      await Mesa.create(mesa);
      creadas++;
    }

    const activas = await Mesa.countDocuments({ activa: true });
    console.log(
      creadas
        ? `Se cargaron ${creadas} mesas. Mesas activas en total: ${activas}`
        : `Las mesas ya estaban cargadas. Mesas activas en total: ${activas}`,
    );
  } catch (error) {
    console.error("Error al cargar las mesas:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

cargarMesas();
