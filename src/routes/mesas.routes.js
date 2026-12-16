import { Router } from "express";
import {
  crearMesa,
  listarMesas,
  listarMesasActivas,
  obtenerPlano,
  editarMesa,
  eliminarMesa,
} from "../controllers/mesas.controllers.js";
import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middleware/validarRol.js";
import {
  validarCrearMesa,
  validarEditarMesa,
  validarIdMesa,
  validarPlano,
} from "../middleware/validarMesas.js";

const router = Router();

// Pública: mesas activas, para calcular disponibilidad
router.get("/activas", listarMesasActivas);

// Pública: plano del salón con el estado de cada mesa para un turno
router.get("/plano", validarPlano, obtenerPlano);

// Solo administrador
router.use(verificarToken, verificarRol("administrador"));

router.get("/", listarMesas);
router.post("/", validarCrearMesa, crearMesa);
router.put("/:id", validarEditarMesa, editarMesa);
router.delete("/:id", validarIdMesa, eliminarMesa);

export default router;
