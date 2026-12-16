import { Router } from "express";
import {
  crearResena,
  listarResenas,
  resumenResenas,
  misResenas,
  listarResenasAdmin,
  cambiarVisibilidad,
  eliminarResena,
} from "../controllers/resenas.controller.js";
import {
  validarCrearResena,
  validarPaginacion,
  validarIdResena,
  validarVisibilidad,
} from "../middleware/validarResenas.js";
import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middleware/validarRol.js";

const router = Router();
const soloAdmin = [verificarToken, verificarRol("administrador")];

// Públicas
router.get("/", validarPaginacion, listarResenas);
router.get("/resumen", resumenResenas);

// Usuario logueado
router.get("/mias", verificarToken, misResenas);
router.post("/", verificarToken, validarCrearResena, crearResena);

// Solo administrador
router.get("/admin", soloAdmin, validarPaginacion, listarResenasAdmin);
router.patch("/:id/visibilidad", soloAdmin, validarVisibilidad, cambiarVisibilidad);
router.delete("/:id", soloAdmin, validarIdResena, eliminarResena);

export default router;
