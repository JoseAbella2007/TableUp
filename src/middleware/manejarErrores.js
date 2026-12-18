export const manejarRutaNoEncontrada = (req, res) => {
    res.status(404).json({
        ok: false,
        mensaje: `Ruta no encontrada: ${req.originalUrl}`
    });
};

export const manejarErrores = (error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);

    // Error de ID de MongoDB inválido
    if (error.name === "CastError") {
        return res.status(400).json({
            ok: false,
            mensaje: "El identificador proporcionado no es válido"
        });
    }

    // Error de correo duplicado
    if (error.code === 11000) {
        return res.status(409).json({
            ok: false,
            mensaje: "El correo ya está registrado"
        });
    }

    const estado = error.status || 500;

    res.status(estado).json({
        ok: false,
        mensaje: estado >= 500
            ? "Error interno del servidor"
            : error.message
    });
};
