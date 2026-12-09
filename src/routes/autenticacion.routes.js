import { Router } from "express";
import { registrarUsuario, iniciarSesion } from "../controllers/autenticacion.controllers.js";
import { validarRegistro } from "../middleware/validarUsuarios.js";
import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middlewares/verificarRol.js";

const router = Router();

router.post("/login", iniciarSesion);
router.post("/registro", validarRegistro, registrarUsuario);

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