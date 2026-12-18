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
