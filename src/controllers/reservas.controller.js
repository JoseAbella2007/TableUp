import mongoose from "mongoose";
import Reserva from "../models/Reserva.js";
import Mesa from "../models/mesas.js";
import { turnosDelDia, esTurnoDelDia } from "../config/horarios.js";
import { calcularSena, calcularVencimiento, senaActiva } from "../config/sena.js";
import { liberarSenasVencidas } from "../helpers/senas.js";

const MAX_COMENSALES = 12;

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

const esFechaFutura = (fecha, horario) => {
  if (!esFechaValida(fecha)) return false;

  if (!esTurnoDelDia(fecha, horario)) return false;

  const fechaReserva = new Date(
    `${fecha}T${horario}:00-03:00`
  );

  return (
    !Number.isNaN(fechaReserva.getTime()) &&
    fechaReserva.getTime() > Date.now()
  );
};

const esCantidadValida = (comensales) => {
  return (
    Number.isInteger(comensales) &&
    comensales >= 1 &&
    comensales <= MAX_COMENSALES
  );
};

const esErrorReservaDuplicada = (error) => {
  if (error.code !== 11000) return false;

  const campos = error.keyPattern || error.keyValue || {};

  return (
    "mesa" in campos &&
    "fecha" in campos &&
    "horario" in campos
  );
};

export const consultarDisponibilidad = async (req, res, next) => {
  try {
    const { fecha, comensales } = req.query;

    const cantidad = Number(comensales);

    if (!esFechaValida(fecha)) {
      return res.status(400).json({
        ok: false,
        mensaje: "La fecha debe ser válida y tener formato YYYY-MM-DD.",
      });
    }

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

    await liberarSenasVencidas();

    const mesas = await Mesa.find({
      activa: true,
      capacidad: { $gte: cantidad },
    }).select("_id capacidad");

    const mesasIds = mesas.map((mesa) => mesa._id);

    const reservasOcupadas = await Reserva.find({
      fecha,
      estado: "confirmada",
      mesa: { $in: mesasIds },
    }).select("mesa horario");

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

export const crearReserva = async (req, res, next) => {
  try {
    const { fecha, horario, comensales, mesa: mesaSolicitada } = req.body;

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
        mensaje: "La fecha y el horario deben ser válidos y futuros.",
      });
    }

    if (!esCantidadValida(comensales)) {
      return res.status(400).json({
        ok: false,
        mensaje: "La cantidad de comensales debe estar entre 1 y 12.",
      });
    }

    if (
      mesaSolicitada != null &&
      !mongoose.isValidObjectId(mesaSolicitada)
    ) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la mesa no es válido.",
      });
    }

    await liberarSenasVencidas();

    const filtroMesas = {
      activa: true,
      capacidad: { $gte: comensales },
    };

    if (mesaSolicitada != null) {
      filtroMesas._id = mesaSolicitada;
    }

    const mesas = await Mesa.find(filtroMesas).sort({
      capacidad: 1,
      _id: 1,
    });

    if (mesas.length === 0) {
      return res.status(409).json({
        ok: false,
        mensaje:
          "No hay mesas activas con capacidad suficiente para esta reserva.",
      });
    }

    const reservasOcupadas = await Reserva.find({
      fecha,
      horario,
      estado: "confirmada",
      mesa: { $in: mesas.map((mesa) => mesa._id) },
    }).select("mesa");

    const mesasOcupadas = new Set(
      reservasOcupadas.map((reserva) => String(reserva.mesa))
    );

    const mesasDisponibles = mesas.filter(
      (mesa) => !mesasOcupadas.has(String(mesa._id))
    );

    if (mesasDisponibles.length === 0) {
      return res.status(409).json({
        ok: false,
        mensaje:
          "No hay mesas disponibles para la fecha y horario seleccionados.",
      });
    }

    for (const mesa of mesasDisponibles) {
      try {
        const nuevaReserva = await Reserva.create({
          usuario: usuarioId,
          mesa: mesa._id,
          fecha,
          horario,
          comensales,
          estado: "confirmada",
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
        if (esErrorReservaDuplicada(error)) {
          continue;
        }

        throw error;
      }
    }

    return res.status(409).json({
      ok: false,
      mensaje:
        "Las mesas disponibles acaban de ocuparse. Elegí otro horario.",
    });
  } catch (error) {
    next(error);
  }
};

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