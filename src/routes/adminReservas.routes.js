import { Router } from "express";

import {
  listarReservasAdmin,
  editarReservaAdmin,
  eliminarReservaAdmin,
} from "../controllers/adminReservas.controller.js";

import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middleware/validarRol.js";

const router = Router();

router.use(verificarToken);

router.use(verificarRol("administrador"));


router.get("/", listarReservasAdmin);

router.put("/:id", editarReservaAdmin);

router.delete("/:id", eliminarReservaAdmin);

export default router;