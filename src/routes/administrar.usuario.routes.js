import { Router } from "express";
import { listarUsuarios, actualizarUsuario, actualizarEstadoUsuario, eliminarUsuario } from "../controllers/administrar.usuarios.controllers.js";
import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middleware/validarRol.js";
import { validarListadoUsuarios } from "../middleware/validarUsuarios.js";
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
router.patch(
    "/:id/estado",
    verificarToken,
    verificarRol("administrador"),
    actualizarEstadoUsuario
);
router.delete(
    "/:id",
    verificarToken,
    verificarRol("administrador"),
    eliminarUsuario
);

export default router;