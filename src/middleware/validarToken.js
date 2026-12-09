import jwt from "jsonwebtoken";

export const verificarToken = (req, res, next) => {
try {
    const authorization = req.headers.authorization;
    if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({
        mensaje: "No se proporcionó un token de autenticación",
    });
    }

    const token = authorization.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.usuario = decoded;

    next();

} catch (error) {
    return res.status(401).json({
    mensaje: "Token inválido o expirado",
    });
}
};