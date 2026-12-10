import mongoose from "mongoose";
import Reserva from "../models/Reserva.js";

// Verifica que la fecha y el horario todavía no hayan pasado.
const esFechaFutura = (fecha, horario) => {
  const fechaReserva = new Date(`${fecha}T${horario}:00-03:00`);

  if (Number.isNaN(fechaReserva.getTime())) {
    return false;
  }

  return fechaReserva.getTime() > Date.now();
};

// Crear una nueva reserva.
export const crearReserva = async (req, res, next) => {
  try {
    const { fecha, horario, comensales } = req.body;

    // El usuario debe venir del middleware de autenticación.
    const usuarioId = req.usuario?.id;

    if (!usuarioId) {
      return res.status(401).json({
        ok: false,
        mensaje: "Debés iniciar sesión para realizar una reserva.",
      });
    }

    if (!esFechaFutura(fecha, horario)) {
      return res.status(400).json({
        ok: false,
        mensaje: "La fecha y el horario deben ser futuros.",
      });
    }

    const nuevaReserva = await Reserva.create({
      usuario: usuarioId,
      fecha,
      horario,
      comensales,
    });

    return res.status(201).json({
      ok: true,
      mensaje: "Reserva creada correctamente.",
      reserva: nuevaReserva,
    });
  } catch (error) {
    next(error);
  }
};


/**
 * Obtener las reservas del usuario autenticado.
 */
export const obtenerMisReservas = async (req, res, next) => {
  try {
    const usuarioId = req.usuario?.id;

    if (!usuarioId) {
      return res.status(401).json({
        ok: false,
        mensaje: "Debés iniciar sesión para ver tus reservas.",
      });
    }

    const reservas = await Reserva.find({
      usuario: usuarioId,
    }).sort({ fecha: 1, horario: 1 });

    return res.status(200).json({
      ok: true,
      mensaje: "Reservas obtenidas correctamente.",
      reservas,
    });
  } catch (error) {
    next(error);
  }
};


export const cancelarMiReserva = async (req, res, next) => {
  try {
    const usuarioId = req.usuario?.id;
    const { id } = req.params;

    if (!usuarioId) {
      return res.status(401).json({
        ok: false,
        mensaje: "Debés iniciar sesión para cancelar una reserva.",
      });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la reserva no es válido.",
      });
    }

    const reserva = await Reserva.findById(id);

    if (!reserva || String(reserva.usuario) !== String(usuarioId)) {
      return res.status(404).json({
        ok: false,
        mensaje: "Reserva no encontrada.",
      });
    }

    if (reserva.estado === "cancelada") {
      return res.status(400).json({
        ok: false,
        mensaje: "Esta reserva ya está cancelada.",
      });
    }

    // Comprobar la fecha y hora de la reserva en Argentina.
    if (!esFechaFutura(reserva.fecha, reserva.horario)) {
      return res.status(400).json({
        ok: false,
        mensaje: "No podés cancelar una reserva pasada.",
      });
    }

    reserva.estado = "cancelada";
    await reserva.save();

    return res.status(200).json({
      ok: true,
      mensaje: "Reserva cancelada correctamente.",
      reserva,
    });
  } catch (error) {
    next(error);
  }
};
