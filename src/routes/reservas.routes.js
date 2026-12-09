
import { Router } from "express";
import {
  crearReserva,
  obtenerMisReservas,
} from "../controllers/reservas.controller.js";

import { validarCrearReserva } from "../validators/reservas.validator.js";
import { verificarToken } from "../middleware/validarToken.js";

const router = Router();

// Obtener las reservas del usuario autenticado.
router.get("/mias", verificarToken, obtenerMisReservas);

// Crear una nueva reserva.
router.post("/", verificarToken, validarCrearReserva, crearReserva);

export default router;
