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

router.get("/activas", listarMesasActivas);

router.get("/plano", validarPlano, obtenerPlano);

router.use(verificarToken, verificarRol("administrador"));

router.get("/", listarMesas);
router.post("/", validarCrearMesa, crearMesa);
router.put("/:id", validarEditarMesa, editarMesa);
router.delete("/:id", validarIdMesa, eliminarMesa);

export default router;
