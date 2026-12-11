import Reserva from "../models/Reserva.js";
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
      mensaje: "Datos inválidos",
      errores: Object.values(error.errors).map((e) => e.message),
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

// Pendiente: cuando exista el modelo de Reserva (Integrante 2), consultar acá
// si la mesa tiene reservas con fecha futura y devolver true.
const tieneReservasFuturas = async (mesaId) => {
  const hoy = new Date().toLocaleDateString("en-CA");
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
