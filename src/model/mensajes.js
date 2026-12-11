import { Schema, model } from "mongoose";

// Mensajes que llegan desde el formulario de la página Contacto.
const mensajeSchema = new Schema(
  {
    nombre: {
      type: String,
      required: [true, "El nombre es obligatorio"],
      trim: true,
      minLength: [2, "El nombre debe tener al menos 2 caracteres"],
      maxLength: [50, "El nombre admite hasta 50 caracteres"],
    },
    correo: {
      type: String,
      required: [true, "El correo es obligatorio"],
      trim: true,
      lowercase: true,
      maxLength: [100, "El correo admite hasta 100 caracteres"],
    },
    mensaje: {
      type: String,
      required: [true, "El mensaje es obligatorio"],
      trim: true,
      minLength: [10, "El mensaje debe tener al menos 10 caracteres"],
      maxLength: [500, "El mensaje admite hasta 500 caracteres"],
    },
    leido: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export default model("Mensaje", mensajeSchema);
