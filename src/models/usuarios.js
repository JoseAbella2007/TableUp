import { Schema, model } from "mongoose";
import bcrypt from "bcrypt";

const usuarioSchema = new Schema(
{
    nombre: {
    type: String,
    required: true,
    minLength: 3,
    maxLength: 100,
    trim: true,
},
    correo: {
    type: String,
    required: true,
    minLength: 10,
    maxlength: 50,
    unique:true,
    lowercase: true,
    trim: true,
        validate: {
        validator: (valor) => {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);
        },
        message: "El correo electronico no tiene un formato valido",
},
},
    contraseña: {
    type: String,
    required: true,
    minLength: 8,
    maxLength: 60,
    trim: true,
    validate: {
        validator: (valor) => {
            // Aceptar hashes de bcrypt.
            if (valor.startsWith("$2")) {
                return true;
            }

            // Validar contraseñas originales.
            return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\da-zA-Z]).{8,18}$/.test(valor);
        },
        message: "La contraseña debe tener entre 8 y 18 caracteres e incluir mayúscula, minúscula, número y carácter especial",
    },
},
        rol: {
    type: String,
    enum: ["usuario", "administrador"],
    default: "usuario",
    },
    estado: {
    type: String,
    enum: ["activo", "suspendido"],
    default: "activo",
},
        tokenRecuperacion: {
        type: String,
        default: null,
    },
        tokenRecuperacionExpira: {
        type: Date,
        default: null,
    },
},
{
    timestamps: true,
},
);
usuarioSchema.pre("save", async function () {
if (!this.isModified("contraseña")) {
    return;
}
this.contraseña = await bcrypt.hash(this.contraseña, 10);
});

export default model("Usuario", usuarioSchema);