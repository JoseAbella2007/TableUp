
import { Router } from "express";
import { crearReserva } from "../controllers/reservas.controller.js";
import { validarCrearReserva } from "../validators/reservas.validator.js";
import { verificarToken } from "../middleware/validarToken.js";

const router = Router();

// Crear una reserva: requiere autenticación y datos válidos.
router.post("/", verificarToken, validarCrearReserva, crearReserva);

export default router;
