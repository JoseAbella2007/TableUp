export const verificarRol = (rolPermitido) => {

    return (req, res, next) => {
    if (!req.usuario) {
    return res.status(401).json({
        ok: false,
        mensaje: "Debés iniciar sesión para acceder"
    });
    }

    if (req.usuario.rol !== rolPermitido) {
    return res.status(403).json({
        ok: false,
        mensaje: "No tenés permisos para acceder a este recurso"
    });
    }
    next();
};
};
