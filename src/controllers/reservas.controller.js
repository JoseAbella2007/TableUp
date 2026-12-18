import mongoose from "mongoose";
import Reserva from "../models/Reserva.js";
import Mesa from "../models/mesas.js";
import { turnosDelDia, esTurnoDelDia } from "../config/horarios.js";
import { calcularSena, calcularVencimiento, senaActiva } from "../config/sena.js";
import { liberarSenasVencidas } from "../helpers/senas.js";

// ======================================================
// CONFIGURACIÓN
// ======================================================


const MAX_COMENSALES = 12;

// ======================================================
// FUNCIONES AUXILIARES
// ======================================================

// Comprueba que la fecha exista y tenga formato YYYY-MM-DD.
const esFechaValida = (fecha) => {
  if (
    typeof fecha !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
  ) {
    return false;
  }

  const [anio, mes, dia] = fecha.split("-").map(Number);

  const fechaUTC = new Date(Date.UTC(anio, mes - 1, dia));

  return (
    fechaUTC.getUTCFullYear() === anio &&
    fechaUTC.getUTCMonth() === mes - 1 &&
    fechaUTC.getUTCDate() === dia
  );
};

// Comprueba que la fecha y el horario sean futuros.
// Los horarios del restaurante se interpretan en Argentina.
const esFechaFutura = (fecha, horario) => {
  if (!esFechaValida(fecha)) return false;

  // El restaurante tiene que tener ese turno ese día (ver src/config/horarios.js).
  if (!esTurnoDelDia(fecha, horario)) return false;

  const fechaReserva = new Date(
    `${fecha}T${horario}:00-03:00`
  );

  return (
    !Number.isNaN(fechaReserva.getTime()) &&
    fechaReserva.getTime() > Date.now()
  );
};

// Comprueba la cantidad de comensales.
const esCantidadValida = (comensales) => {
  return (
    Number.isInteger(comensales) &&
    comensales >= 1 &&
    comensales <= MAX_COMENSALES
  );
};

// Comprueba si MongoDB rechazó una reserva por duplicado
// en el índice único de mesa, fecha y horario.
const esErrorReservaDuplicada = (error) => {
  if (error.code !== 11000) return false;

  const campos = error.keyPattern || error.keyValue || {};

  return (
    "mesa" in campos &&
    "fecha" in campos &&
    "horario" in campos
  );
};

// ======================================================
// CONSULTAR DISPONIBILIDAD
// GET /api/reservas/disponibilidad
// ======================================================

export const consultarDisponibilidad = async (req, res, next) => {
  try {
    const { fecha, comensales } = req.query;

    const cantidad = Number(comensales);

    // Validar fecha.
    if (!esFechaValida(fecha)) {
      return res.status(400).json({
        ok: false,
        mensaje: "La fecha debe ser válida y tener formato YYYY-MM-DD.",
      });
    }

    // Validar cantidad de comensales.
    if (
      comensales === undefined ||
      comensales === "" ||
      !esCantidadValida(cantidad)
    ) {
      return res.status(400).json({
        ok: false,
        mensaje: "La cantidad de comensales debe estar entre 1 y 12.",
      });
    }

    // Liberar las mesas de reservas cuya seña no se pagó a tiempo.
    await liberarSenasVencidas();

    // Buscar mesas reales, activas y con capacidad suficiente.
    const mesas = await Mesa.find({
      activa: true,
      capacidad: { $gte: cantidad },
    }).select("_id capacidad");

    const mesasIds = mesas.map((mesa) => mesa._id);

    // Buscar reservas confirmadas de esas mesas.
    const reservasOcupadas = await Reserva.find({
      fecha,
      estado: "confirmada",
      mesa: { $in: mesasIds },
    }).select("mesa horario");

    // Calcular mesas disponibles por horario.
    // Solo los turnos de ese día (un día cerrado devuelve la lista vacía).
    const horarios = turnosDelDia(fecha).map((horario) => {
      const horarioFuturo = esFechaFutura(fecha, horario);

      if (!horarioFuturo) {
        return {
          horario,
          disponible: false,
          mesasDisponibles: 0,
        };
      }

      const mesasOcupadas = new Set(
        reservasOcupadas
          .filter((reserva) => reserva.horario === horario)
          .map((reserva) => String(reserva.mesa))
      );

      const mesasDisponibles = mesas.filter(
        (mesa) => !mesasOcupadas.has(String(mesa._id))
      ).length;

      return {
        horario,
        disponible: mesasDisponibles > 0,
        mesasDisponibles,
      };
    });

    return res.status(200).json({
      ok: true,
      fecha,
      comensales: cantidad,
      horarios,
    });
  } catch (error) {
    next(error);
  }
};

// ======================================================
// CREAR RESERVA
// POST /api/reservas
// ======================================================

export const crearReserva = async (req, res, next) => {
  try {
    const { fecha, horario, comensales, mesa: mesaSolicitada } = req.body;

    const usuarioId = req.usuario?.id;

    // Verificar autenticación.
    if (!usuarioId) {
      return res.status(401).json({
        ok: false,
        mensaje: "Debés iniciar sesión para realizar una reserva.",
      });
    }

    // Validar fecha y horario.
    if (!esFechaFutura(fecha, horario)) {
      return res.status(400).json({
        ok: false,
        mensaje: "La fecha y el horario deben ser válidos y futuros.",
      });
    }

    // Validar comensales.
    if (!esCantidadValida(comensales)) {
      return res.status(400).json({
        ok: false,
        mensaje: "La cantidad de comensales debe estar entre 1 y 12.",
      });
    }

    // Si el cliente eligió una mesa, validar su ID.
    if (
      mesaSolicitada != null &&
      !mongoose.isValidObjectId(mesaSolicitada)
    ) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la mesa no es válido.",
      });
    }

    // Liberar las mesas de reservas cuya seña no se pagó a tiempo.
    await liberarSenasVencidas();

    // Buscar mesas activas con capacidad suficiente.
    const filtroMesas = {
      activa: true,
      capacidad: { $gte: comensales },
    };

    // Si eligió una mesa, buscar únicamente esa.
    if (mesaSolicitada != null) {
      filtroMesas._id = mesaSolicitada;
    }

    // Priorizar mesas de menor capacidad suficiente.
    const mesas = await Mesa.find(filtroMesas).sort({
      capacidad: 1,
      _id: 1,
    });

    // Si no existe una mesa adecuada.
    if (mesas.length === 0) {
      return res.status(409).json({
        ok: false,
        mensaje:
          "No hay mesas activas con capacidad suficiente para esta reserva.",
      });
    }

    // Buscar las mesas ocupadas en ese turno.
    const reservasOcupadas = await Reserva.find({
      fecha,
      horario,
      estado: "confirmada",
      mesa: { $in: mesas.map((mesa) => mesa._id) },
    }).select("mesa");

    const mesasOcupadas = new Set(
      reservasOcupadas.map((reserva) => String(reserva.mesa))
    );

    // Filtrar mesas inicialmente disponibles.
    const mesasDisponibles = mesas.filter(
      (mesa) => !mesasOcupadas.has(String(mesa._id))
    );

    // Si todas están ocupadas.
    if (mesasDisponibles.length === 0) {
      return res.status(409).json({
        ok: false,
        mensaje:
          "No hay mesas disponibles para la fecha y horario seleccionados.",
      });
    }

    // ==================================================
    // ASIGNACIÓN Y CONTROL DE CONCURRENCIA
    // ==================================================

    // Intentar reservar una mesa disponible.
    // El índice único de MongoDB impide que dos solicitudes
    // confirmen la misma mesa para el mismo turno.
    for (const mesa of mesasDisponibles) {
      try {
        const nuevaReserva = await Reserva.create({
          usuario: usuarioId,
          mesa: mesa._id,
          fecha,
          horario,
          comensales,
          estado: "confirmada",
          // Con la seña activa, la mesa queda ocupada mientras se paga (MINUTOS_PARA_PAGAR).
          ...(senaActiva() && {
            sena: {
              estado: "pendiente",
              monto: calcularSena(comensales),
              venceEn: calcularVencimiento(),
            },
          }),
        });

        return res.status(201).json({
          ok: true,
          mensaje: "Reserva creada correctamente.",
          reserva: nuevaReserva,
        });
      } catch (error) {
        // Otra solicitud reservó esta mesa al mismo tiempo.
        // Si hay otra disponible, intentamos con la siguiente.
        if (esErrorReservaDuplicada(error)) {
          continue;
        }

        // Cualquier otro error se envía al middleware general.
        throw error;
      }
    }

    // Si todas las mesas fueron ocupadas durante los intentos.
    return res.status(409).json({
      ok: false,
      mensaje:
        "Las mesas disponibles acaban de ocuparse. Elegí otro horario.",
    });
  } catch (error) {
    next(error);
  }
};

// ======================================================
// OBTENER MIS RESERVAS
// GET /api/reservas/mias
// ======================================================

export const obtenerMisReservas = async (req, res, next) => {
  try {
    const usuarioId = req.usuario?.id;

    if (!usuarioId) {
      return res.status(401).json({
        ok: false,
        mensaje: "Debés iniciar sesión para ver tus reservas.",
      });
    }

    await liberarSenasVencidas();

    const reservas = await Reserva.find({
      usuario: usuarioId,
    }).sort({
      fecha: 1,
      horario: 1,
    });

    return res.status(200).json({
      ok: true,
      mensaje: "Reservas obtenidas correctamente.",
      reservas,
    });
  } catch (error) {
    next(error);
  }
};

// ======================================================
// CANCELAR MI RESERVA
// PATCH /api/reservas/:id/cancelar
// ======================================================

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

    if (
      !reserva ||
      String(reserva.usuario) !== String(usuarioId)
    ) {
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