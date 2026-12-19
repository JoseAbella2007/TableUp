import mongoose from "mongoose";
import Usuario from "../models/usuarios.js";

// La contraseña del admin sale del .env (ADMIN_PASSWORD), nunca del código.
// Si el admin ya existe y hay ADMIN_PASSWORD, se le cambia la contraseña.
const CONTRASENA_SEGURA = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\da-zA-Z]).{8,18}$/;
const contrasenaAdmin = process.env.ADMIN_PASSWORD;

const crearAdmin = async () => {
try {
    if (!contrasenaAdmin || !CONTRASENA_SEGURA.test(contrasenaAdmin)) {
    console.error(
        "Definí ADMIN_PASSWORD en el .env: entre 8 y 18 caracteres, con mayúscula, minúscula, número y carácter especial."
    );
    process.exitCode = 1;
    return;
    }

    await mongoose.connect(process.env.MONGO_URI);

    const adminExistente = await Usuario.findOne({
    correo: "admin@tableup.com",
    });

    if (adminExistente) {
    adminExistente.contraseña = contrasenaAdmin;
    await adminExistente.save();
    console.log("Contraseña del administrador actualizada");
    return;
    }

    await Usuario.create({
    nombre: "Administrador",
    correo: "admin@tableup.com",
    contraseña: contrasenaAdmin,
    rol: "administrador",
    estado: "activo",
    });

    console.log("Administrador creado correctamente");

} catch (error) {
    console.error("Error al crear administrador:", error);
} finally {
    await mongoose.disconnect();
}
};

crearAdmin();