import { Router } from "express";
import { listarUsuarios } from "../controllers/usuarios.controller.js";
import { verificarToken, verificarRol } from "../middlewares/auth.middleware.js";
import { validarListadoUsuarios } from "../middlewares/usuario.middleware.js";

const router = Router();

router.get(
    "/",
    verificarToken,
    verificarRol("administrador"),
    validarListadoUsuarios,
    listarUsuarios
);

export default router;