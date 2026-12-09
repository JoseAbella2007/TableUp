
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

const Reserva = mongoose.model("Reserva", reservaSchema);

export default Reserva;
