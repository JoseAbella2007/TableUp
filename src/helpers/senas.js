import mongoose from "mongoose";
import Reserva from "../models/Reserva.js";

// Cancela las reservas cuya seña no se pagó a tiempo, para liberar la mesa.
// Se llama antes de consultar disponibilidad, crear reservas, ver el plano o listar reservas,
// así no hace falta un proceso aparte corriendo todo el tiempo.
export const liberarSenasVencidas = async (ahora = new Date()) => {
  // Sin conexión a la base (por ejemplo, en los tests) no hace nada.
  if (mongoose.connection.readyState !== 1) return 0;

  try {
    const resultado = await Reserva.updateMany(
      {
        estado: "confirmada",
        "sena.estado": "pendiente",
        "sena.venceEn": { $lt: ahora },
      },
      { $set: { estado: "cancelada", "sena.estado": "vencida" } }
    );
    return resultado.modifiedCount ?? 0;
  } catch (error) {
    console.error("No se pudieron liberar las señas vencidas:", error.message);
    return 0;
  }
};

// Aplica a la reserva el resultado de un pago de Mercado Pago.
// Devuelve true si la reserva cambió.
export const aplicarPago = (reserva, pago) => {
  if (!reserva?.sena || !pago) return false;
  if (reserva.sena.estado === "pagada") return false;

  if (pago.status === "approved") {
    reserva.sena.estado = "pagada";
    reserva.sena.idPago = String(pago.id);
    reserva.sena.pagadaEn = pago.date_approved ? new Date(pago.date_approved) : new Date();
    return true;
  }
  return false;
};

// Pago tardío: Mercado Pago aprobó la seña después de los 15 minutos y la reserva ya se había cancelado.
// Si la mesa sigue libre en ese día y horario, la reserva se reactiva.
// Si no, queda cancelada con la seña marcada "a devolver" para que el admin la vea.
// Si la canceló el cliente (por ejemplo, para cambiar la fecha), no se reactiva: queda "a devolver".
// Devuelve true si la reserva cambió (hay que guardarla).
export const resolverPagoTardio = async (reserva, { sePuedeReactivar = true } = {}) => {
  if (reserva?.estado !== "cancelada" || reserva.sena?.estado !== "pagada") return false;

  const mesaOcupada =
    !sePuedeReactivar ||
    !reserva.mesa ||
    (await Reserva.exists({
      _id: { $ne: reserva._id },
      mesa: reserva.mesa,
      fecha: reserva.fecha,
      horario: reserva.horario,
      estado: "confirmada",
    }));

  if (mesaOcupada) {
    reserva.sena.aDevolver = true;
  } else {
    reserva.estado = "confirmada";
    reserva.sena.aDevolver = false;
  }
  return true;
};

// Guarda la reserva; si al reactivarla otra persona tomó la mesa justo en ese momento
// (índice único), queda cancelada y "a devolver".
export const guardarReserva = async (reserva) => {
  try {
    await reserva.save();
  } catch (error) {
    if (error?.code !== 11000 || reserva.estado !== "confirmada") throw error;
    reserva.estado = "cancelada";
    reserva.sena.aDevolver = true;
    await reserva.save();
  }
};
