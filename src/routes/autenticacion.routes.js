import { Router } from "express";
import { registrarUsuario } from "../controllers/autenticacion.controllers.js";
import { validarRegistro } from "../middleware/validarUsuarios.js";

const router = Router();

router.post("/registro",validarRegistro, registrarUsuario);

export default router;