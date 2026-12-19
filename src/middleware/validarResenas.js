import { body, param, query, validationResult } from "express-validator";

const responderErrores = (req, res, next) => {
  const errores = validationResult(req);

  if (!errores.isEmpty()) {
    return res.status(400).json({
      ok: false,
      mensaje: "Faltan campos o existen datos inválidos",
      errores: errores.array().map((error) => ({
        campo: error.path,
        mensaje: error.msg,
      })),
    });
  }

  next();
};

// POST /api/resenas
export const validarCrearResena = [
  body("reserva")
    .isMongoId()
    .withMessage("La reserva no es válida"),

  body("estrellas")
    .isInt({ min: 1, max: 5 })
    .withMessage("Las estrellas deben ser un número entero de 1 a 5")
    .toInt(),

  body("comentario")
    .isString()
    .withMessage("El comentario es obligatorio")
    .bail()
    .trim()
    .isLength({ min: 10, max: 500 })
    .withMessage("El comentario debe tener entre 10 y 500 caracteres"),

  responderErrores,
];

// GET /api/resenas y GET /api/resenas/admin: paginación opcional (?pagina=1&limite=6)
export const validarPaginacion = [
  query("pagina")
    .optional()
    .isInt({ min: 1 })
    .withMessage("La página debe ser un número mayor o igual a 1")
    .toInt(),

  query("limite")
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage("El límite debe ser un número de 1 a 50")
    .toInt(),

  responderErrores,
];

// Rutas con :id
export const validarIdResena = [
  param("id").isMongoId().withMessage("La reseña no es válida"),
  responderErrores,
];

// PATCH /api/resenas/:id/visibilidad
export const validarVisibilidad = [
  param("id").isMongoId().withMessage("La reseña no es válida"),
  body("visible")
    .isBoolean({ strict: true })
    .withMessage("visible debe ser true o false"),
  responderErrores,
];
