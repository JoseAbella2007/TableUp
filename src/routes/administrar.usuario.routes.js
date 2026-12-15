import { Router } from "express";
import { listarUsuarios } from "../controllers/administrar.usuarios.controllers.js";
import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middleware/validarRol.js";
import { validarListadoUsuarios } from "../middleware/validarUsuarios.js";
import {
    actualizarUsuario
} from "../controllers/administrar.usuarios.controllers.js";
import { validarActualizarUsuario } from "../middleware/validarUsuarios.js";

const router = Router();

router.get(
    "/",
    verificarToken,
    verificarRol("administrador"),
    validarListadoUsuarios,
    listarUsuarios
);
router.put(
    "/:id",
    verificarToken,
    verificarRol("administrador"),
    validarActualizarUsuario,
    actualizarUsuario
);

export default router;