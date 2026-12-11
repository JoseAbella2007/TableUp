import { Router } from "express";

import {
  crearReserva,
  obtenerMisReservas,
  cancelarMiReserva,
  consultarDisponibilidad,
} from "../controllers/reservas.controller.js";

import { validarCrearReserva } from "../validators/reservas.validator.js";
import { verificarToken } from "../middleware/validarToken.js";

const router = Router();

// Consultar disponibilidad de mesas por fecha y comensales.
// Ruta pública: no requiere iniciar sesión.
router.get("/disponibilidad", consultarDisponibilidad);

// Consultar las reservas del usuario autenticado.
router.get("/mias", verificarToken, obtenerMisReservas);

// Crear una nueva reserva.
router.post("/", verificarToken, validarCrearReserva, crearReserva);

// Cancelar una reserva propia.
router.patch("/:id/cancelar", verificarToken, cancelarMiReserva);

export default router;