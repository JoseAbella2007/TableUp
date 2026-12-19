import { body, param, query, validationResult } from "express-validator";

import { HORARIOS_RESERVA, esTurnoDelDia, turnosDelDia } from "../config/horarios.js";

const ZONAS = ["salon", "ventanal", "patio"];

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
      .withMessage("La zona debe ser salon, ventanal o patio"),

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

// Fecha real con formato YYYY-MM-DD (rechaza, por ejemplo, 2026-02-30).
const esFechaReal = (fecha) => {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  return f.getUTCFullYear() === anio && f.getUTCMonth() === mes - 1 && f.getUTCDate() === dia;
};

export const validarPlano = [
  query("fecha")
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage("La fecha debe tener formato YYYY-MM-DD")
    .bail()
    .custom(esFechaReal)
    .withMessage("La fecha ingresada no existe"),
  query("horario")
    .isIn(HORARIOS_RESERVA)
    .withMessage("El horario no es válido")
    .bail()
    // El restaurante tiene que abrir ese día y tener ese turno (src/config/horarios.js).
    .custom((horario, { req }) => {
      const { fecha } = req.query;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? "") || !esFechaReal(fecha)) return true;
      if (esTurnoDelDia(fecha, horario)) return true;
      const turnos = turnosDelDia(fecha);
      throw new Error(turnos.length ? `Ese día los turnos son: ${turnos.join(", ")}` : "El restaurante está cerrado ese día");
    }),
  query("comensales")
    .isInt({ min: 1, max: 12 })
    .withMessage("Los comensales deben ser entre 1 y 12"),
  responderErrores,
];
