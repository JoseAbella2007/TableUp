import { Router } from "express";
import { registrarUsuario } from "../controllers/autenticacion.controllers.js";
import { validarRegistro } from "../middleware/validarUsuarios.js";
import { iniciarSesion } from "../controllers/autenticacion.controllers.js";
import { verificarToken } from "../middleware/validarToken.js";

const router = Router();

router.post("/login", iniciarSesion);
router.post("/registro", validarRegistro, registrarUsuario);

router.get("/perfil", verificarToken, (req, res) => {
    res.status(200).json({
    mensaje: "Acceso autorizado",
    usuario: req.usuario,
});
});
export default router;