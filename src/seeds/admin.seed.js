import mongoose from "mongoose";
import Usuario from "../models/usuarios.js";

const crearAdmin = async () => {
try {
    await mongoose.connect(process.env.MONGO_URI);

    const adminExistente = await Usuario.findOne({
    correo: "admin@tableup.com",
    });

    if (adminExistente) {
    console.log("El administrador ya existe");
    return;
    }

    await Usuario.create({
    nombre: "Administrador",
    correo: "admin@tableup.com",
    contraseña: "Admin1234!",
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