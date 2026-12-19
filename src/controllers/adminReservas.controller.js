import mongoose from "mongoose";
import Reserva from "../models/Reserva.js";
import Mesa from "../models/mesas.js";
import { liberarSenasVencidas } from "../helpers/senas.js";
import { esTurnoDelDia } from "../config/horarios.js";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const MAX_COMENSALES = 12;

// ======================================================
// FUNCIONES AUXILIARES
// ======================================================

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

  // El restaurante tiene que tener ese turno ese día (ver src/config/horarios.js).
  if (!esTurnoDelDia(fecha, horario)) return false;

  const fechaReserva = new Date(`${fecha}T${horario}:00-03:00`);

  return (
    !Number.isNaN(fechaReserva.getTime()) &&
    fechaReserva.getTime() > Date.now()
  );
};

const esCantidadValida = (cantidad) => {
  return (
    Number.isInteger(cantidad) &&
    cantidad >= 1 &&
    cantidad <= MAX_COMENSALES
  );
};

const esErrorDuplicado = (error) => {
  return error?.code === 11000;
};

// ======================================================
// GET /api/admin/reservas
// LISTAR TODAS LAS RESERVAS
// ======================================================

export const listarReservasAdmin = async (req, res, next) => {
  try {
    const { fecha, estado } = req.query;

    const filtros = {};

    // Filtrar por fecha.
    if (fecha !== undefined) {
      if (!esFechaValida(fecha)) {
        return res.status(400).json({
          ok: false,
          mensaje: "La fecha debe ser válida y tener formato YYYY-MM-DD.",
        });
      }

      filtros.fecha = fecha;
    }

    // Filtrar por estado.
    if (estado !== undefined) {
      if (!["confirmada", "cancelada"].includes(estado)) {
        return res.status(400).json({
          ok: false,
          mensaje: "El estado debe ser confirmada o cancelada.",
        });
      }

      filtros.estado = estado;
    }

    await liberarSenasVencidas();

    const reservas = await Reserva.find(filtros)
      .populate("usuario", "nombre correo")
      .populate("mesa", "nombre zona capacidad")
      .sort({
        fecha: 1,
        horario: 1,
      });

    return res.status(200).json({
      ok: true,
      mensaje: "Reservas obtenidas correctamente.",
      total: reservas.length,
      reservas,
    });
  } catch (error) {
    next(error);
  }
};

// ======================================================
// PUT /api/admin/reservas/:id
// EDITAR UNA RESERVA
// ======================================================

export const editarReservaAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Validar ID de reserva.
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la reserva no es válido.",
      });
    }

    // Buscar la reserva.
    const reserva = await Reserva.findById(id);

    if (!reserva) {
      return res.status(404).json({
        ok: false,
        mensaje: "Reserva no encontrada.",
      });
    }

    // Datos enviados por el administrador.
    const { fecha, horario, comensales, mesa } = req.body ?? {};

    // No permitir campos ajenos a la edición.
    const camposPermitidos = [
      "fecha",
      "horario",
      "comensales",
      "mesa",
    ];

    const camposRecibidos = Object.keys(req.body ?? {});

    if (
      camposRecibidos.length === 0 ||
      camposRecibidos.some(
        (campo) => !camposPermitidos.includes(campo)
      )
    ) {
      return res.status(400).json({
        ok: false,
        mensaje:
          "Enviá al menos un campo válido: fecha, horario, comensales o mesa.",
      });
    }

    // Mantener los datos originales cuando no se modifican.
    const nuevaFecha = fecha ?? reserva.fecha;
    const nuevoHorario = horario ?? reserva.horario;
    const nuevosComensales = comensales ?? reserva.comensales;

    // Validar fecha y horario.
    if (!esFechaFutura(nuevaFecha, nuevoHorario)) {
      return res.status(400).json({
        ok: false,
        mensaje:
          "La fecha y el horario deben ser válidos, futuros y estar habilitados.",
      });
    }

    // Validar cantidad de comensales.
    if (!esCantidadValida(nuevosComensales)) {
      return res.status(400).json({
        ok: false,
        mensaje:
          "La cantidad de comensales debe ser un número entero entre 1 y 12.",
      });
    }

    // Validar mesa solicitada si se envió.
    if (
      mesa !== undefined &&
      mesa !== null &&
      !mongoose.isValidObjectId(mesa)
    ) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la mesa no es válido.",
      });
    }

    // Buscar mesas reales, activas y con capacidad.
    const mesasAdecuadas = await Mesa.find({
      activa: true,
      capacidad: { $gte: nuevosComensales },
    }).sort({
      capacidad: 1,
      _id: 1,
    });

    if (mesasAdecuadas.length === 0) {
      return res.status(409).json({
        ok: false,
        mensaje:
          "No hay mesas activas con capacidad suficiente.",
      });
    }

    // Buscar otras reservas confirmadas para ese turno.
    // Excluimos la reserva que estamos editando.
    const reservasOcupadas = await Reserva.find({
      _id: { $ne: reserva._id },
      fecha: nuevaFecha,
      horario: nuevoHorario,
      estado: "confirmada",
      mesa: {
        $in: mesasAdecuadas.map((item) => item._id),
      },
    }).select("mesa");

    const idsOcupados = new Set(
      reservasOcupadas.map((item) => String(item.mesa))
    );

    // Construir lista de mesas candidatas.
    // - Si el admin eligió una mesa, solo esa.
    // - Si no eligió, primero la mesa actual (si sigue sirviendo) y después las demás:
    //   así, al subir los comensales, se busca otra mesa en lugar de responder 409.
    let candidatas = mesasAdecuadas;

    if (mesa !== undefined && mesa !== null) {
      candidatas = mesasAdecuadas.filter(
        (item) => String(item._id) === String(mesa)
      );
    } else if (mesa === undefined && reserva.mesa) {
      candidatas = [
        ...mesasAdecuadas.filter((item) => String(item._id) === String(reserva.mesa)),
        ...mesasAdecuadas.filter((item) => String(item._id) !== String(reserva.mesa)),
      ];
    }

    if (candidatas.length === 0) {
      return res.status(409).json({
        ok: false,
        mensaje:
          "La mesa seleccionada no está activa o no tiene capacidad suficiente.",
      });
    }

    // Si se mantiene una mesa elegida, no cambiamos
    // a otra automáticamente ante un conflicto.
    const seleccionExplicita = mesa !== undefined && mesa !== null;

    const libres = candidatas.filter(
      (item) => !idsOcupados.has(String(item._id))
    );

    if (libres.length === 0) {
      return res.status(409).json({
        ok: false,
        mensaje:
          "No hay mesas disponibles para la fecha y horario seleccionados.",
      });
    }

    // Intentar guardar.
    // El índice único de MongoDB protege contra duplicados
    // incluso si llegan solicitudes simultáneas.
    for (const mesaDisponible of libres) {
      try {
        reserva.fecha = nuevaFecha;
        reserva.horario = nuevoHorario;
        reserva.comensales = nuevosComensales;
        reserva.mesa = mesaDisponible._id;

        await reserva.save();

        await reserva.populate("usuario", "nombre correo");
        await reserva.populate("mesa", "nombre zona capacidad");

        return res.status(200).json({
          ok: true,
          mensaje: "Reserva actualizada correctamente.",
          reserva,
        });
      } catch (error) {
        if (esErrorDuplicado(error)) {
          if (seleccionExplicita) {
            return res.status(409).json({
              ok: false,
              mensaje:
                "La mesa ya está reservada para ese horario.",
            });
          }

          continue;
        }

        throw error;
      }
    }

    return res.status(409).json({
      ok: false,
      mensaje:
        "No hay mesas disponibles para la fecha y horario seleccionados.",
    });
  } catch (error) {
    next(error);
  }
};

// ======================================================
// DELETE /api/admin/reservas/:id
// ELIMINAR UNA RESERVA
// ======================================================

export const eliminarReservaAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la reserva no es válido.",
      });
    }

    const reserva = await Reserva.findByIdAndDelete(id);

    if (!reserva) {
      return res.status(404).json({
        ok: false,
        mensaje: "Reserva no encontrada.",
      });
    }

    return res.status(200).json({
      ok: true,
      mensaje: "Reserva eliminada correctamente.",
      reserva,
    });
  } catch (error) {
    next(error);
  }
};