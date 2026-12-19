
import { Router } from "express";
import {
    registrarUsuario,
    iniciarSesion,
    solicitarRecuperacion,
    restablecerContrasena
} from "../controllers/autenticacion.controllers.js";

import { validarRegistro, validarLogin, validarRestablecimiento, validarRecuperacion } from "../middleware/validarUsuarios.js";
import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middleware/validarRol.js";

const router = Router();

router.post("/login", validarLogin, iniciarSesion);
router.post("/registro", validarRegistro, registrarUsuario);
router.post("/recuperar-contrasena", validarRecuperacion, solicitarRecuperacion);
router.post(
    "/restablecer-contrasena/:token",
    validarRestablecimiento,
    restablecerContrasena
);
router.get("/perfil", verificarToken, (req, res) => {
    res.status(200).json({
        mensaje: "Acceso autorizado",
        usuario: req.usuario,
    });
});
router.get(
    "/administrador",
    verificarToken,
    verificarRol("administrador"),
    (_req, res) => {
        res.status(200).json({
            mensaje: "Bienvenido al panel de administración"
        });
    }
);
export default router;
