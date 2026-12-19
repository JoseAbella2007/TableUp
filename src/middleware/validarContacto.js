import { body, validationResult } from "express-validator";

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

// Mismas reglas que el formulario del front: nombre 2-50, correo válido, mensaje 10-500.
export const validarMensajeContacto = [
  body("nombre")
    .isString()
    .withMessage("El nombre es obligatorio")
    .bail()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage("El nombre debe tener entre 2 y 50 caracteres")
    .bail()
    .matches(/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/)
    .withMessage("El nombre solo puede tener letras y espacios"),

  body("correo")
    .isString()
    .withMessage("El correo es obligatorio")
    .bail()
    .trim()
    .isEmail()
    .withMessage("El correo no tiene un formato válido")
    .bail()
    .isLength({ max: 100 })
    .withMessage("El correo admite hasta 100 caracteres"),

  body("mensaje")
    .isString()
    .withMessage("El mensaje es obligatorio")
    .bail()
    .trim()
    .isLength({ min: 10, max: 500 })
    .withMessage("El mensaje debe tener entre 10 y 500 caracteres"),

  responderErrores,
];
