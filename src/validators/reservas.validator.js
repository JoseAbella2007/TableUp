
import { body, validationResult } from "express-validator";

// Horarios de ejemplo, a confirmar con el equipo.
export const HORARIOS_RESERVA = [
  "12:00",
  "13:30",
  "20:00",
  "21:30",
];

export const validarCrearReserva = [
  body("fecha")
    .isString()
    .withMessage("La fecha debe ser un texto.")
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage("La fecha debe tener formato YYYY-MM-DD.")
    .bail()
    .custom((fecha) => {
      const [anio, mes, dia] = fecha.split("-").map(Number);
      const fechaUTC = new Date(Date.UTC(anio, mes - 1, dia));

      if (
        fechaUTC.getUTCFullYear() !== anio ||
        fechaUTC.getUTCMonth() !== mes - 1 ||
        fechaUTC.getUTCDate() !== dia
      ) {
        throw new Error("La fecha ingresada no existe.");
      }

      return true;
    }),

  body("horario")
    .isIn(HORARIOS_RESERVA)
    .withMessage("El horario seleccionado no está permitido."),

  body("comensales")
    .isInt({ min: 1, max: 12 })
    .withMessage("Los comensales deben ser entre 1 y 12."),

  // Verificar que la reserva sea para un momento futuro.
  body("fecha").custom((fecha, { req }) => {
    const { horario } = req.body;

    // Las validaciones anteriores comprueban fecha y horario.
    if (
      typeof fecha !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(fecha) ||
      !HORARIOS_RESERVA.includes(horario)
    ) {
      return true;
    }

    const [anio, mes, dia] = fecha.split("-").map(Number);
    const fechaUTC = new Date(Date.UTC(anio, mes - 1, dia));

    if (
      fechaUTC.getUTCFullYear() !== anio ||
      fechaUTC.getUTCMonth() !== mes - 1 ||
      fechaUTC.getUTCDate() !== dia
    ) {
      return true;
    }

    // Horario local de Argentina (UTC-3).
    const fechaReserva = new Date(`${fecha}T${horario}:00-03:00`);

    if (fechaReserva.getTime() <= Date.now()) {
      throw new Error(
        "La fecha y el horario de la reserva deben ser futuros."
      );
    }

    return true;
  }),


  (req, res, next) => {
    const errores = validationResult(req);

    if (!errores.isEmpty()) {
      return res.status(400).json({
        ok: false,
        mensaje: "Datos de reserva inválidos.",
        errores: errores.array(),
      });
    }

    next();
  },
];
