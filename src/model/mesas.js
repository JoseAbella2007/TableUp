import { Schema, model } from "mongoose";

const mesaSchema = new Schema(
  {
    nombre: {
      type: String,
      required: [true, "El nombre de la mesa es obligatorio"],
      unique: true,
      trim: true,
      minLength: [1, "El nombre de la mesa es obligatorio"],
      maxLength: [30, "El nombre admite hasta 30 caracteres"],
    },
    zona: {
      type: String,
      required: [true, "La zona es obligatoria"],
      enum: {
        values: ["salon", "ventanal", "terraza"],
        message: "La zona debe ser salon, ventanal o terraza",
      },
    },
    capacidad: {
      type: Number,
      required: [true, "La capacidad es obligatoria"],
      min: [1, "La capacidad mínima es 1"],
      max: [12, "La capacidad máxima es 12"],
      validate: {
        validator: Number.isInteger,
        message: "La capacidad debe ser un número entero",
      },
    },
    activa: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export default model("Mesa", mesaSchema);
