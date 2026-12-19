import mongoose from "mongoose";
import Reserva from "../models/Reserva.js";

export const liberarSenasVencidas = async (ahora = new Date()) => {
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
