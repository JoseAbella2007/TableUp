import Usuario from "../models/usuarios.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

export const registrarUsuario = async (req, res) => {
try {
    const { nombre, correo, contraseña } = req.body;
    const correoNormalizado = correo.trim().toLowerCase();
    const usuarioExistente = await Usuario.findOne({ correo: correoNormalizado });
    if (usuarioExistente) {
    return res.status(409).json({
    mensaje: "El correo ya está registrado",
    });
    }
    const nuevoUsuario = await Usuario.create({
    nombre,
    correo: correoNormalizado,
    contraseña,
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
export const iniciarSesion = async (req, res) => {
    try {
        const { correo, contraseña } = req.body;

        // Validar campos obligatorios
        if (
            typeof correo !== "string" ||
            !correo.trim() ||
            typeof contraseña !== "string" ||
            !contraseña.trim()
        ) {
            return res.status(400).json({
                mensaje: "El correo y la contraseña son obligatorios",
            });
        }

        // Normalizar correo sin eliminar puntos ni "+"
        const correoNormalizado = correo.trim().toLowerCase();

        const usuario = await Usuario.findOne({
            correo: correoNormalizado,
        });

        if (!usuario) {
            return res.status(401).json({
                mensaje: "Credenciales inválidas",
            });
        }

        const contraseñaValida = await bcrypt.compare(
            contraseña,
            usuario.contraseña
        );

        if (!contraseñaValida) {
            return res.status(401).json({
                mensaje: "Credenciales inválidas",
            });
        }

        if (usuario.estado === "suspendido") {
            return res.status(403).json({
                mensaje: "Tu cuenta se encuentra suspendida. No podés iniciar sesión.",
            });
        }

        const token = jwt.sign(
            {
                id: usuario._id,
                rol: usuario.rol,
            },
            process.env.JWT_SECRET,
            { expiresIn: "2h" }
        );

        return res.status(200).json({
            mensaje: "Inicio de sesión exitoso",
            token,
            usuario: {
                id: usuario._id,
                nombre: usuario.nombre,
                rol: usuario.rol,
            },
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensaje: "Error al iniciar sesión",
        });
    }
};