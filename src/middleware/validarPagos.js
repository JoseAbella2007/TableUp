import { body, param, query, validationResult } from "express-validator";

const responderErrores = (req, res, next) => {
  const errores = validationResult(req);
  if (!errores.isEmpty()) {
    return res.status(400).json({
      ok: false,
      mensaje: "Faltan campos o existen datos inválidos",
      errores: errores.array().map((e) => ({ campo: e.path, mensaje: e.msg })),
    });
  }
  next();
};

export const validarPreferencia = [
  body("reservaId").isMongoId().withMessage("El ID de la reserva no es válido"),
  responderErrores,
];

export const validarVerificacion = [
  param("reservaId").isMongoId().withMessage("El ID de la reserva no es válido"),
  query("pago").optional().isNumeric().withMessage("El ID del pago no es válido"),
  query("orden").optional().isNumeric().withMessage("El ID de la orden no es válido"),
  responderErrores,
];
