import { body, param, validationResult } from "express-validator";

const ZONAS = ["salon", "ventanal", "terraza"];

const responderErrores = (req, res, next) => {
  const errores = validationResult(req);

  if (!errores.isEmpty()) {
    return res.status(400).json({
      mensaje: "Faltan campos o existen datos inválidos",
      errores: errores.array().map((error) => ({
        campo: error.path,
        mensaje: error.msg,
      })),
    });
  }

  next();
};

const idValido = param("id")
  .isMongoId()
  .withMessage("El id de la mesa no es válido");

const reglasMesa = (opcional) => {
  const campo = (regla) => (opcional ? regla.optional() : regla);

  return [
    campo(body("nombre"))
      .isString()
      .withMessage("El nombre debe ser un texto")
      .bail()
      .trim()
      .isLength({ min: 1, max: 30 })
      .withMessage("El nombre debe tener entre 1 y 30 caracteres"),

    campo(body("zona"))
      .isIn(ZONAS)
      .withMessage("La zona debe ser salon, ventanal o terraza"),

    campo(body("capacidad"))
      .isInt({ min: 1, max: 12 })
      .withMessage("La capacidad debe ser un número entero entre 1 y 12"),

    body("activa")
      .optional()
      .isBoolean()
      .withMessage("El estado activa debe ser verdadero o falso"),
  ];
};

export const validarCrearMesa = [...reglasMesa(false), responderErrores];
export const validarEditarMesa = [idValido, ...reglasMesa(true), responderErrores];
export const validarIdMesa = [idValido, responderErrores];
