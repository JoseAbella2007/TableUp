import { Router } from "express";
import { crearMensaje, listarMensajes } from "../controllers/contacto.controllers.js";
import { validarMensajeContacto } from "../middleware/validarContacto.js";
import { verificarToken } from "../middleware/validarToken.js";
import { verificarRol } from "../middleware/validarRol.js";

const router = Router();

// Pública: cualquier visitante puede mandar un mensaje desde la página Contacto.
router.post("/", validarMensajeContacto, crearMensaje);

// Solo administrador: ver los mensajes recibidos.
router.get("/", verificarToken, verificarRol("administrador"), listarMensajes);

export default router;
