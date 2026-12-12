import { Schema, model } from "mongoose";

// Reseñas que dejan los clientes después de cenar (una por reserva).
const resenaSchema = new Schema(
  {
    usuario: {
      type: Schema.Types.ObjectId,
      ref: "Usuario",
      required: [true, "El usuario es obligatorio"],
    },
    reserva: {
      type: Schema.Types.ObjectId,
      ref: "Reserva",
      required: [true, "La reserva es obligatoria"],
    },
    estrellas: {
      type: Number,
      required: [true, "Las estrellas son obligatorias"],
      min: [1, "Las estrellas deben ser de 1 a 5"],
      max: [5, "Las estrellas deben ser de 1 a 5"],
      validate: {
        validator: Number.isInteger,
        message: "Las estrellas deben ser un número entero",
      },
    },
    comentario: {
      type: String,
      required: [true, "El comentario es obligatorio"],
      trim: true,
      minLength: [10, "El comentario debe tener al menos 10 caracteres"],
      maxLength: [500, "El comentario admite hasta 500 caracteres"],
    },
    // El administrador puede ocultar una reseña sin borrarla.
    visible: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Una sola reseña por reserva, incluso ante dos pedidos simultáneos.
resenaSchema.index({ reserva: 1 }, { unique: true });

// Para listar rápido las visibles de la más nueva a la más vieja.
resenaSchema.index({ visible: 1, createdAt: -1 });

export default model("Resena", resenaSchema, "resenas");
