import Usuario from "../models/usuarios.js";
import Reserva from "../models/Reserva.js";

export const listarUsuarios = async (req, res, next) => {
    try {
        const {
            nombre,
            estado,
            pagina = 1,
            limite = 10
        } = req.query;

        const filtros = {};

        if (nombre) {
            // Se escapan los caracteres especiales (por ejemplo "((") para que se busquen como texto.
            const nombreEscapado = String(nombre).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filtros.nombre = {
                $regex: nombreEscapado,
                $options: "i"
            };
        }

        if (estado) {
            filtros.estado = estado;
        }

        const total = await Usuario.countDocuments(filtros);

        const saltar = (Number(pagina) - 1) * Number(limite);

        const usuarios = await Usuario.find(filtros)
            .select("-contraseña")
            .sort({ createdAt: -1 })
            .skip(saltar)
            .limit(Number(limite));

        return res.status(200).json({
            ok: true,
            usuarios,
            paginacion: {
                pagina: Number(pagina),
                limite: Number(limite),
                total,
                totalPaginas: Math.ceil(total / Number(limite))
            }
        });

    } catch (error) {
        return next(error);
    }
};

export const actualizarUsuario = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { nombre, correo, rol } = req.body;

        const usuarioActual = await Usuario.findById(id);

        if (!usuarioActual) {
            const error = new Error("Usuario no encontrado");
            error.status = 404;
            return next(error);
        }

        if (
            req.usuario.id.toString() === id &&
            rol === "usuario"
        ) {
            const error = new Error("No podés quitarte el rol de administrador");
            error.status = 403;
            return next(error);
        }

        const usuarioExistente = await Usuario.findOne({
            correo,
            _id: { $ne: id }
        });

        if (usuarioExistente) {
            const error = new Error("El correo ya está registrado");
            error.status = 409;
            return next(error);
        }

        const usuario = await Usuario.findByIdAndUpdate(
            id,
            {
                nombre,
                correo,
                rol
            },
            {
                new: true,
                runValidators: true
            }
        ).select("-contraseña");

        return res.status(200).json({
            ok: true,
            mensaje: "Usuario actualizado correctamente",
            usuario
        });

    } catch (error) {
        return next(error);
    }
};

export const actualizarEstadoUsuario = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { estado } = req.body;

        if (!["activo", "suspendido"].includes(estado)) {
            const error = new Error("El estado debe ser activo o suspendido");
            error.status = 400;
            return next(error);
        }

        const usuarioActual = await Usuario.findById(id);

        if (!usuarioActual) {
            const error = new Error("Usuario no encontrado");
            error.status = 404;
            return next(error);
        }

        if (
            req.usuario.id.toString() === id &&
            estado === "suspendido"
        ) {
            const error = new Error("No podés suspender tu propia cuenta");
            error.status = 403;
            return next(error);
        }

        if (
            usuarioActual.rol === "administrador" &&
            usuarioActual.estado === "activo" &&
            estado === "suspendido"
        ) {
            const administradoresActivos = await Usuario.countDocuments({
                rol: "administrador",
                estado: "activo"
            });

            if (administradoresActivos <= 1) {
                const error = new Error(
                    "No se puede suspender al último administrador activo"
                );
                error.status = 403;
                return next(error);
            }
        }

        const usuario = await Usuario.findByIdAndUpdate(
            id,
            { estado },
            {
                new: true,
                runValidators: true
            }
        ).select("-contraseña");

        return res.status(200).json({
            ok: true,
            mensaje: estado === "suspendido"
                ? "Usuario suspendido correctamente"
                : "Usuario reactivado correctamente",
            usuario
        });

    } catch (error) {
        return next(error);
    }
};

export const eliminarUsuario = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (req.usuario.id.toString() === id) {
            const error = new Error("No podés eliminar tu propia cuenta");
            error.status = 403;
            return next(error);
        }

        const usuario = await Usuario.findById(id);

        if (!usuario) {
            const error = new Error("Usuario no encontrado");
            error.status = 404;
            return next(error);
        }

        if (
            usuario.rol === "administrador" &&
            usuario.estado === "activo"
        ) {
            const administradoresActivos = await Usuario.countDocuments({
                rol: "administrador",
                estado: "activo"
            });

            if (administradoresActivos <= 1) {
                const error = new Error(
                    "No se puede eliminar al último administrador activo"
                );
                error.status = 403;
                return next(error);
            }
        }

        // Las reservas futuras del usuario se cancelan, así no quedan mesas ocupadas.
        const hoy = new Date().toLocaleDateString("en-CA", {
            timeZone: "America/Argentina/Buenos_Aires",
        });
        await Reserva.updateMany(
            { usuario: id, estado: "confirmada", fecha: { $gte: hoy } },
            { $set: { estado: "cancelada" } }
        );

        await Usuario.findByIdAndDelete(id);

        return res.status(200).json({
            ok: true,
            mensaje: "Usuario eliminado correctamente"
        });

    } catch (error) {
        return next(error);
    }
};