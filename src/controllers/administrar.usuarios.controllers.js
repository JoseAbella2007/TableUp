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

        // Validar el estado recibido
        if (!["activo", "suspendido"].includes(estado)) {
            return res.status(400).json({
                ok: false,
                mensaje: "El estado debe ser activo o suspendido"
            });
        }

        const usuario = await Usuario.findByIdAndUpdate(
            id,
            { estado },
            {
                new: true,
                runValidators: true
            }
        ).select("-contraseña");

        if (!usuario) {
            return res.status(404).json({
                ok: false,
                mensaje: "Usuario no encontrado"
            });
        }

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

        const usuario = await Usuario.findByIdAndDelete(id);

        if (!usuario) {
            return res.status(404).json({
                ok: false,
                mensaje: "Usuario no encontrado"
            });
        }

        return res.status(200).json({
            ok: true,
            mensaje: "Usuario eliminado correctamente"
        });

    } catch (error) {
        next(error);
    }
};