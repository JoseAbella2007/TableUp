// Carga reseñas de ejemplo para ver la sección del inicio con datos.
// Crea comensales de prueba (correo @demo.tableup.com), una reserva
// ya cumplida para cada uno y su reseña. Si se corre de nuevo, no duplica.
// Para borrar todo lo cargado: pnpm seed:resenas -- --borrar
import mongoose from "mongoose";
import Usuario from "../models/usuarios.js";
import Reserva from "../models/Reserva.js";
import Resena from "../models/resenas.js";

const DOMINIO = "@demo.tableup.com";
const CONTRASENA = "Demo1234!";

const COMENSALES = [
  {
    nombre: "Lucía Gómez",
    fecha: "2026-10-03",
    horario: "21:30",
    comensales: 2,
    estrellas: 5,
    comentario:
      "Celebramos nuestro aniversario y fue perfecto. El cordero, una locura, y la atención de diez.",
  },
  {
    nombre: "Martín Rodríguez",
    fecha: "2026-10-11",
    horario: "20:00",
    comensales: 4,
    estrellas: 4,
    comentario:
      "Muy lindo lugar y muy buena comida. El postre me pareció un poco dulce, pero volvería sin dudar.",
  },
  {
    nombre: "Sofía Lazarte",
    fecha: "2026-10-19",
    horario: "13:30",
    comensales: 3,
    estrellas: 5,
    comentario:
      "La humita en chala es la mejor que probé en Tucumán. Ambiente cálido y elegante.",
  },
  {
    nombre: "Diego Albornoz",
    fecha: "2026-10-26",
    horario: "21:30",
    comensales: 2,
    estrellas: 3,
    comentario:
      "La comida estaba rica, pero tardaron bastante entre un plato y otro. Igual el lugar es hermoso.",
  },
  {
    nombre: "Carla Medina",
    fecha: "2026-11-07",
    horario: "20:00",
    comensales: 6,
    estrellas: 5,
    comentario:
      "Fuimos con amigas y nos atendieron increíble. Los vinos del norte, muy bien recomendados.",
  },
  {
    nombre: "Juan Pablo Paz",
    fecha: "2026-11-15",
    horario: "12:00",
    comensales: 2,
    estrellas: 4,
    comentario:
      "Almuerzo tranquilo y sabroso. Buena relación precio-calidad para el nivel del restaurante.",
  },
  {
    nombre: "Valentina Ruiz",
    fecha: "2026-11-22",
    horario: "21:30",
    comensales: 2,
    estrellas: 5,
    comentario:
      "Cenamos en el patio y fue mágico. Todo impecable, desde la entrada hasta el café.",
  },
  {
    nombre: "Federico Juárez",
    fecha: "2026-11-29",
    horario: "20:00",
    comensales: 5,
    estrellas: 4,
    comentario:
      "Excelente servicio y platos muy bien presentados. Reservar online fue rapidísimo.",
  },
];

const correoDe = (nombre) =>
  nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, ".") + DOMINIO;

// La reseña queda con fecha del día siguiente a la visita
const diaSiguiente = (fecha) => {
  const dia = new Date(`${fecha}T12:00:00-03:00`);
  dia.setDate(dia.getDate() + 1);
  return dia;
};

const borrar = async () => {
  const usuarios = await Usuario.find({ correo: { $regex: `${DOMINIO}$` } });
  const ids = usuarios.map((u) => u._id);
  const resenas = await Resena.deleteMany({ usuario: { $in: ids } });
  const reservas = await Reserva.deleteMany({ usuario: { $in: ids } });
  await Usuario.deleteMany({ _id: { $in: ids } });
  console.log(
    `Se borraron ${resenas.deletedCount} reseñas, ${reservas.deletedCount} reservas y ${ids.length} usuarios de prueba`,
  );
};

const cargar = async () => {
  let creadas = 0;

  for (const comensal of COMENSALES) {
    const correo = correoDe(comensal.nombre);

    let usuario = await Usuario.findOne({ correo });
    if (!usuario) {
      usuario = await Usuario.create({
        nombre: comensal.nombre,
        correo,
        contraseña: CONTRASENA,
      });
    }

    let reserva = await Reserva.findOne({
      usuario: usuario._id,
      fecha: comensal.fecha,
      horario: comensal.horario,
    });
    if (!reserva) {
      reserva = await Reserva.create({
        usuario: usuario._id,
        fecha: comensal.fecha,
        horario: comensal.horario,
        comensales: comensal.comensales,
        estado: "confirmada",
      });
    }

    const yaExiste = await Resena.exists({ reserva: reserva._id });
    if (yaExiste) continue;

    const fecha = diaSiguiente(comensal.fecha);
    await new Resena({
      usuario: usuario._id,
      reserva: reserva._id,
      estrellas: comensal.estrellas,
      comentario: comensal.comentario,
      createdAt: fecha,
      updatedAt: fecha,
    }).save({ timestamps: false });
    creadas++;
  }

  console.log(
    creadas
      ? `Se cargaron ${creadas} reseñas de ejemplo`
      : "Las reseñas de ejemplo ya estaban cargadas",
  );
};

const ejecutar = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    if (process.argv.includes("--borrar")) {
      await borrar();
    } else {
      await cargar();
    }
  } catch (error) {
    console.error("Error al cargar las reseñas de ejemplo:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

ejecutar();
