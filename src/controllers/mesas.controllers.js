import Reserva from "../models/Reserva.js";
import { liberarSenasVencidas } from "../helpers/senas.js";
import { isValidObjectId } from "mongoose";
import Mesa from "../models/mesas.js";

const CAMPOS_PERMITIDOS = ["nombre", "zona", "capacidad", "activa"];

const filtrarCampos = (body = {}) =>
  Object.fromEntries(
    Object.entries(body).filter(([clave]) => CAMPOS_PERMITIDOS.includes(clave))
  );

const manejarError = (res, error) => {
  if (error.name === "ValidationError") {
    return res.status(400).json({
      mensaje: "Faltan campos o existen datos inválidos",
      errores: Object.values(error.errors).map((e) => ({
        campo: e.path,
        mensaje: e.message,
      })),
    });
  }
  if (error.name === "CastError") {
    return res.status(400).json({
      mensaje: "Faltan campos o existen datos inválidos",
      errores: [{ campo: error.path, mensaje: "El valor enviado no es válido" }],
    });
  }
  if (error.code === 11000) {
    return res.status(409).json({
      mensaje: "Ya existe una mesa con ese nombre",
    });
  }
  console.error("Error en mesas:", error.message);
  return res.status(500).json({ mensaje: "Error interno del servidor" });
};

// Indica si la mesa tiene reservas confirmadas de hoy en adelante (hora de Argentina).
const tieneReservasFuturas = async (mesaId) => {
  const hoy = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
  const reserva = await Reserva.exists({
    mesa: mesaId,
    estado: "confirmada",
    fecha: { $gte: hoy },
  });
  return Boolean(reserva);
}

export const crearMesa = async (req, res) => {
  try {
    const mesa = await Mesa.create(filtrarCampos(req.body));
    return res.status(201).json({ mensaje: "Mesa creada", mesa });
  } catch (error) {
    return manejarError(res, error);
  }
};

export const listarMesas = async (req, res) => {
  try {
    const filtro = {};
    if (req.query.zona) filtro.zona = req.query.zona;
    if (req.query.activa === "true") filtro.activa = true;
    if (req.query.activa === "false") filtro.activa = false;

    const mesas = await Mesa.find(filtro).sort({ zona: 1, nombre: 1 });
    return res.status(200).json(mesas);
  } catch (error) {
    return manejarError(res, error);
  }
};

export const listarMesasActivas = async (_req, res) => {
  try {
    const mesas = await Mesa.find({ activa: true }).sort({ zona: 1, nombre: 1 });
    return res.status(200).json(mesas);
  } catch (error) {
    return manejarError(res, error);
  }
};

// Plano del salón para la página de Reservas.
// Devuelve las mesas activas con su estado para un turno:
// "ocupada" si ya tiene una reserva confirmada, "chica" si no entra el grupo
// y "disponible" si se puede elegir. No expone datos de quién reservó.
export const obtenerPlano = async (req, res) => {
  try {
    const { fecha, horario } = req.query;
    const comensales = Number(req.query.comensales);

    // Liberar las mesas de reservas cuya seña no se pagó a tiempo.
    await liberarSenasVencidas();

    const mesas = await Mesa.find({ activa: true })
      .sort({ zona: 1, nombre: 1 })
      .select("nombre zona capacidad")
      .lean();

    const reservas = await Reserva.find({
      fecha,
      horario,
      estado: "confirmada",
      mesa: { $in: mesas.map((mesa) => mesa._id) },
    })
      .select("mesa")
      .lean();
    const ocupadas = new Set(reservas.map((reserva) => String(reserva.mesa)));

    const plano = mesas.map((mesa) => {
      let estado = "disponible";
      if (ocupadas.has(String(mesa._id))) estado = "ocupada";
      else if (mesa.capacidad < comensales) estado = "chica";
      return { ...mesa, estado };
    });

    return res.status(200).json({ fecha, horario, comensales, mesas: plano });
  } catch (error) {
    return manejarError(res, error);
  }
};

export const editarMesa = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ mensaje: "El id de la mesa no es válido" });
    }

    const mesa = await Mesa.findByIdAndUpdate(id, filtrarCampos(req.body), {
      new: true,
      runValidators: true,
    });
    if (!mesa) {
      return res.status(404).json({ mensaje: "Mesa no encontrada" });
    }
    return res.status(200).json({ mensaje: "Mesa actualizada", mesa });
  } catch (error) {
    return manejarError(res, error);
  }
};

export const eliminarMesa = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ mensaje: "El id de la mesa no es válido" });
    }

    const mesa = await Mesa.findById(id);
    if (!mesa) {
      return res.status(404).json({ mensaje: "Mesa no encontrada" });
    }

    if (await tieneReservasFuturas(id)) {
      return res.status(409).json({
        mensaje: "No se puede eliminar una mesa con reservas futuras",
      });
    }

    await mesa.deleteOne();
    return res.status(200).json({ mensaje: "Mesa eliminada" });
  } catch (error) {
    return manejarError(res, error);
  }
};
