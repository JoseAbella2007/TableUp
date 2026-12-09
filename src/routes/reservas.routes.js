
import { Router } from "express";

import {
  crearReserva,
  obtenerMisReservas,
  cancelarMiReserva,
} from "../controllers/reservas.controller.js";

import { validarCrearReserva } from "../validators/reservas.validator.js";
import { verificarToken } from "../middleware/validarToken.js";

const router = Router();

// Consultar las reservas del usuario autenticado.
router.get("/mias", verificarToken, obtenerMisReservas);

// Crear una nueva reserva.
router.post("/", verificarToken, validarCrearReserva, crearReserva);

// Cancelar una reserva propia.
router.patch("/:id/cancelar", verificarToken, cancelarMiReserva);

export default router;
