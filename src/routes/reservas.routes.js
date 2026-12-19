import { Router } from "express";

import {
  crearReserva,
  obtenerMisReservas,
  cancelarMiReserva,
  consultarDisponibilidad,
} from "../controllers/reservas.controller.js";

import { validarCrearReserva } from "../middleware/validarReservas.js";
import { verificarToken } from "../middleware/validarToken.js";

const router = Router();

router.get("/disponibilidad", consultarDisponibilidad);

router.get("/mias", verificarToken, obtenerMisReservas);

router.post("/", verificarToken, validarCrearReserva, crearReserva);

router.patch("/:id/cancelar", verificarToken, cancelarMiReserva);

export default router;