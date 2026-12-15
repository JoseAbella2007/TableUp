import Usuario from "../models/usuario.model.js";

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