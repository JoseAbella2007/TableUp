import Usuario from "../models/usuarios.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import transporter from "../server/mailer.js";
import { generarTokenRecuperacion } from "../helpers/recuperarToken.js";
import crypto from "crypto";

export const registrarUsuario = async (req, res, next) => {
    try {
        const { nombre, correo, contraseña } = req.body;

        const correoNormalizado = correo.trim().toLowerCase();

        const usuarioExistente = await Usuario.findOne({
            correo: correoNormalizado,
        });

        if (usuarioExistente) {
            const error = new Error("El correo ya está registrado");
            error.status = 409;
            return next(error);
        }

        const nuevoUsuario = await Usuario.create({
            nombre,
            correo: correoNormalizado,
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
export const solicitarRecuperacion = async (req, res, next) => {
    try {
        const { correo } = req.body;

        const correoNormalizado = correo.trim().toLowerCase();

        const usuario = await Usuario.findOne({
            correo: correoNormalizado,
        });

        // No revelamos si el correo está registrado.
        if (!usuario) {
            return res.status(200).json({
                ok: true,
                mensaje: "Si el correo está registrado, recibirás un enlace para recuperar tu contraseña.",
            });
        }

        const { token, tokenHash, expiracion } =
            generarTokenRecuperacion();

        usuario.tokenRecuperacion = tokenHash;
        usuario.tokenRecuperacionExpira = expiracion;

        await usuario.save();

        // Usa FRONTEND_URL; si no está, la misma URL del front que usa Mercado Pago (FRONT_URL).
        const enlace = `${process.env.FRONTEND_URL || process.env.FRONT_URL}/restablecer-contrasena/${token}`;

        try {
            await transporter.sendMail({
                from: process.env.EMAIL_USER,
                to: usuario.correo,
                subject: "Recuperación de contraseña - TableUp",
                html: `
                    <h2>Recuperar contraseña</h2>
                    <p>Recibimos una solicitud para cambiar tu contraseña.</p>
                    <p>Ingresá al siguiente enlace para crear una nueva contraseña:</p>
                    <a href="${enlace}">Restablecer mi contraseña</a>
                    <p>Este enlace vence en 15 minutos.</p>
                    <p>Si no solicitaste este cambio, ignorá este correo.</p>
                `,
            });
        } catch (error) {
            usuario.tokenRecuperacion = null;
            usuario.tokenRecuperacionExpira = null;
            await usuario.save();
            throw error;
        }

        return res.status(200).json({
            ok: true,
            mensaje: "Si el correo está registrado, recibirás un enlace para recuperar tu contraseña.",
        });

    } catch (error) {
        return next(error);
    }
};
export const restablecerContrasena = async (req, res, next) => {
    try {
        const { token } = req.params;
        const { contraseña } = req.body;

        // Convertir el token recibido al mismo hash guardado en MongoDB.
        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        // Buscar usuario con token válido y no vencido.
        const usuario = await Usuario.findOne({
            tokenRecuperacion: tokenHash,
            tokenRecuperacionExpira: { $gt: new Date() },
        });

        if (!usuario) {
            const error = new Error("El enlace es inválido o ha vencido.");
            error.status = 400;
            return next(error);
        }

        // Guardar la nueva contraseña.
        usuario.contraseña = contraseña;

        // Invalidar el token para impedir que se reutilice.
        usuario.tokenRecuperacion = null;
        usuario.tokenRecuperacionExpira = null;

        await usuario.save();

        return res.status(200).json({
            ok: true,
            mensaje: "La contraseña se restableció correctamente.",
        });

    } catch (error) {
        return next(error);
    }
};