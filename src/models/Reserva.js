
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
