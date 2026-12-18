import Usuario from "../models/usuarios.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

export const registrarUsuario = async (req, res, next) => {
    try {
        const { nombre, correo, contraseña } = req.body;
        const usuarioExistente = await Usuario.findOne({ correo });

        if (usuarioExistente) {
            const error = new Error("El correo ya está registrado");
            error.status = 409;
            return next(error);
        }

        const nuevoUsuario = await Usuario.create({
            nombre,
            correo,
            contraseña,
        });

        return res.status(201).json({
            ok: true,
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
        return next(error);
    }
};

export const iniciarSesion = async (req, res, next) => {
    try {
        const { correo, contraseña } = req.body;

        const usuario = await Usuario.findOne({ correo });

        if (!usuario) {
            const error = new Error("Credenciales inválidas");
            error.status = 401;
            return next(error);
        }

        const contraseñaValida = await bcrypt.compare(
            contraseña,
            usuario.contraseña
        );

        if (!contraseñaValida) {
            const error = new Error("Credenciales inválidas");
            error.status = 401;
            return next(error);
        }

        if (usuario.estado === "suspendido") {
            const error = new Error(
                "Tu cuenta se encuentra suspendida. No podés iniciar sesión."
            );
            error.status = 403;
            return next(error);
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
            ok: true,
            mensaje: "Inicio de sesión exitoso",
            token,
            usuario: {
                id: usuario._id,
                nombre: usuario.nombre,
                rol: usuario.rol,
            },
        });

    } catch (error) {
        return next(error);
    }
};
