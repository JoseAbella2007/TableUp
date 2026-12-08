import Usuario from "../model/usuarios.js";
import bcrypt from "bcrypt";

export const registrarUsuario = async (req, res) => {
try {
    const { nombre, correo, contraseña } = req.body;
    const usuarioExistente = await Usuario.findOne({ correo });
    if (usuarioExistente) {
    return res.status(409).json({
    mensaje: "El correo ya está registrado",
    });
    }

    const passwordHash = await bcrypt.hash(contraseña, 10);

    const nuevoUsuario = await Usuario.create({
    nombre,
    correo,
    contraseña: passwordHash,
    });

    return res.status(201).json({
    mensaje: "Usuario registrado correctamente",
    usuario: {
        _id: nuevoUsuario._id,
        nombre: nuevoUsuario.nombre,
        correo: nuevoUsuario.correo,
        rol: nuevoUsuario.rol,
        estado: nuevoUsuario.estado,
    },
    });

} catch (error) {
    console.error(error);

    if (error.code === 11000) {
    return res.status(409).json({
        mensaje: "El correo ya está registrado",
    });
    }

    return res.status(500).json({
    mensaje: "Error al registrar el usuario",
    });
}
};