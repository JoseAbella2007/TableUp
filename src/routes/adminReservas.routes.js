import { Router } from "express";

import {
  listarReservasAdmin,
  editarReservaAdmin,
  eliminarReservaAdmin,
} from "../controllers/adminReservas.controller.js";

import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middleware/validarRol.js";

const router = Router();

// ======================================================
// PROTECCIÓN DE TODAS LAS RUTAS ADMINISTRATIVAS
// ======================================================

// Primero comprobar el JWT.
router.use(verificarToken);

// Después comprobar que sea administrador.
router.use(verificarRol("administrador"));

// ======================================================
// ENDPOINTS ADMINISTRATIVOS
// ======================================================

// Listar reservas con filtros opcionales.
router.get("/", listarReservasAdmin);

// Editar una reserva.
router.put("/:id", editarReservaAdmin);

// Eliminar una reserva.
router.delete("/:id", eliminarReservaAdmin);

export default router;