export const manejarRutaNoEncontrada = (req, res) => {
    res.status(404).json({
        ok: false,
        mensaje: `Ruta no encontrada: ${req.originalUrl}`
    });
};

// Mensajes para cada índice único de la base.
const mensajeDuplicado = (error) => {
    const campos = Object.keys(error.keyValue ?? error.keyPattern ?? {});

    if (campos.includes("correo")) return "El correo ya está registrado";
    if (campos.includes("reserva")) return "Esta reserva ya tiene una reseña";
    if (campos.includes("mesa")) return "Esa mesa ya está reservada para ese día y horario";
    if (campos.includes("nombre")) return "Ya existe una mesa con ese nombre";

    return "Ya existe un registro con esos datos";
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

    // Dato duplicado (índice único): el mensaje depende del campo repetido
    if (error.code === 11000) {
        return res.status(409).json({
            ok: false,
            mensaje: mensajeDuplicado(error)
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
