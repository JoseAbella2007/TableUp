import { Router } from "express";
import { crearMensaje, listarMensajes } from "../controllers/contacto.controllers.js";
import { validarMensajeContacto } from "../middleware/validarContacto.js";
import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middleware/validarRol.js";

const router = Router();

router.post("/", validarMensajeContacto, crearMensaje);

router.get("/", verificarToken, verificarRol("administrador"), listarMensajes);

export default router;
