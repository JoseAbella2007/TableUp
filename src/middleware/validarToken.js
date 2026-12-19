import jwt from "jsonwebtoken";
import Usuario from "../models/usuarios.js";

export const verificarToken = async (req, res, next) => {
try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({
        ok: false,
        mensaje: "No se proporcionó un token de autenticación"
    });
    }

    const token = authorization.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const usuario = await Usuario.findById(decoded.id);

    if (!usuario) {
    return res.status(401).json({
        ok: false,
        mensaje: "El usuario ya no existe"
    });
    }

    if (usuario.estado === "suspendido") {
    return res.status(403).json({
        ok: false,
        mensaje: "Tu cuenta se encuentra suspendida"
    });
    }

    req.usuario = {
    id: usuario._id,
    rol: usuario.rol
    };

    next();

} catch (error) {
    return res.status(401).json({
    ok: false,
    mensaje: "Token inválido o expirado"
    });
}
};