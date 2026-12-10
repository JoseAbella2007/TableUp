import { Router } from "express";
import {
  crearMesa,
  listarMesas,
  listarMesasActivas,
  editarMesa,
  eliminarMesa,
} from "../controllers/mesas.controllers.js";
import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middleware/validarRol.js";

const router = Router();

// Pública: mesas activas, para calcular disponibilidad
router.get("/activas", listarMesasActivas);

// Solo administrador
router.use(verificarToken, verificarRol("administrador"));

router.get("/", listarMesas);
router.post("/", crearMesa);
router.put("/:id", editarMesa);
router.delete("/:id", eliminarMesa);

export default router;
