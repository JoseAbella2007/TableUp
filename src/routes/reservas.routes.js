
import { Router } from "express";
import { crearReserva } from "../controllers/reservas.controller.js";
import { validarCrearReserva } from "../validators/reservas.validator.js";

const router = Router();

// Crear una nueva reserva.
// Pendiente: incorporar el middleware JWT del equipo.
router.post("/", (req, res, next) => {
  return res.status(401).json({
    ok: false,
    mensaje: "La creación de reservas requiere autenticación.",
  });
});

export default router;
