
import mongoose from "mongoose";

const reservaSchema = new mongoose.Schema(
  {
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Usuario",
      required: true,
    },

    mesa: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Mesa",
      default: null,
    },

    fecha: {
      type: String,
      required: true,
    },

    horario: {
      type: String,
      required: true,
    },

    comensales: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },

    estado: {
      type: String,
      enum: ["confirmada", "cancelada"],
      default: "confirmada",
    },

    // Seña pagada con Mercado Pago (ver src/controllers/pagos.controller.js).
    // Las reservas creadas antes de agregar la seña no tienen este campo.
    // pendiente: esperando el pago (la mesa queda ocupada hasta "venceEn").
    // pagada: Mercado Pago confirmó el pago.
    // vencida: no se pagó a tiempo y la reserva se canceló.
    sena: {
      estado: {
        type: String,
        enum: ["pendiente", "pagada", "vencida"],
      },
      monto: Number,
      venceEn: Date,
      preferenciaId: String,
      idPago: String,
      pagadaEn: Date,
      // true si se pagó después de cancelarse y la mesa ya estaba tomada: hay que devolver la seña.
      aDevolver: Boolean,
    },
  },
  {
    timestamps: true,
  }
);
// Evita dos reservas confirmadas para la misma mesa,
// fecha y horario, incluso ante solicitudes simultáneas.
// Las reservas canceladas no bloquean la mesa.
reservaSchema.index(
  {
    mesa: 1,
    fecha: 1,
    horario: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      estado: "confirmada",
      mesa: { $type: "objectId" },
    },
  }
);

const Reserva = mongoose.model("Reserva", reservaSchema);

export default Reserva;
