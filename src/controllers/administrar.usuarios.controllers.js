import Usuario from "../models/usuarios.js";

export const listarUsuarios = async (req, res, next) => {
    try {
        const {
            nombre,
            estado,
            pagina = 1,
            limite = 10
        } = req.query;

        // Construimos los filtros de búsqueda
        const filtros = {};

        if (nombre) {
            filtros.nombre = {
                $regex: nombre,
                $options: "i"
            };
        }

        if (estado) {
            filtros.estado = estado;
        }

        // Calculamos la cantidad de usuarios
        const total = await Usuario.countDocuments(filtros);

        // Calculamos desde dónde comenzar la búsqueda
        const saltar = (Number(pagina) - 1) * Number(limite);

        // Buscamos los usuarios aplicando filtros y paginación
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
        next(error);
    }
};
export const actualizarUsuario = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { nombre, correo, rol } = req.body;

        // Comprobar que el usuario exista
        const usuarioActual = await Usuario.findById(id);

        if (!usuarioActual) {
            return res.status(404).json({
                ok: false,
                mensaje: "Usuario no encontrado"
            });
        }
        
        if (
            req.usuario.id.toString() === id &&
            rol === "usuario"
        ) {
        return res.status(403).json({
        ok: false,
        mensaje: "No podés quitarte el rol de administrador"
    });
}

        // Comprobar si otro usuario ya utiliza ese correo
        const usuarioExistente = await Usuario.findOne({
            correo,
            _id: { $ne: id }
        });

        if (usuarioExistente) {
            return res.status(409).json({
                ok: false,
                mensaje: "El correo ya está registrado"
            });
        }

        // Actualizar usuario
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
        if (error.code === 11000) {
            return res.status(409).json({
                ok: false,
                mensaje: "El correo ya está registrado"
            });
        }

        next(error);
    }
};

export const actualizarEstadoUsuario = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { estado } = req.body;

        // Validar el estado
        if (!["activo", "suspendido"].includes(estado)) {
            return res.status(400).json({
                ok: false,
                mensaje: "El estado debe ser activo o suspendido"
            });
        }

        // Buscar usuario
        const usuarioActual = await Usuario.findById(id);

        if (!usuarioActual) {
            return res.status(404).json({
                ok: false,
                mensaje: "Usuario no encontrado"
            });
        }

        // Evitar que el administrador se suspenda a sí mismo
        if (
            req.usuario.id.toString() === id &&
            estado === "suspendido"
        ) {
            return res.status(403).json({
                ok: false,
                mensaje: "No podés suspender tu propia cuenta"
            });
        }

        // Evitar suspender al último administrador activo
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
                return res.status(403).json({
                    ok: false,
                    mensaje: "No se puede suspender al último administrador activo"
                });
            }
        }

        // Actualizar estado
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
        next(error);
    }
};

export const eliminarUsuario = async (req, res, next) => {
    try {
        const { id } = req.params;

        // Evitar que el administrador se elimine a sí mismo
        if (req.usuario.id.toString() === id) {
            return res.status(403).json({
                ok: false,
                mensaje: "No podés eliminar tu propia cuenta"
            });
        }

        // Buscar usuario
        const usuario = await Usuario.findById(id);

        if (!usuario) {
            return res.status(404).json({
                ok: false,
                mensaje: "Usuario no encontrado"
            });
        }

        // Evitar eliminar al último administrador activo
        if (
            usuario.rol === "administrador" &&
            usuario.estado === "activo"
        ) {
            const administradoresActivos = await Usuario.countDocuments({
                rol: "administrador",
                estado: "activo"
            });

            if (administradoresActivos <= 1) {
                return res.status(403).json({
                    ok: false,
                    mensaje: "No se puede eliminar al último administrador activo"
                });
            }
        }

        // Eliminar usuario
        await Usuario.findByIdAndDelete(id);

        return res.status(200).json({
            ok: true,
            mensaje: "Usuario eliminado correctamente"
        });

    } catch (error) {
        next(error);
    }
};