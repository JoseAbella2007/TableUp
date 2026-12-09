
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
