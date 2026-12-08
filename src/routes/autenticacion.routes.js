import { Router } from "express";
import { registrarUsuario } from "../controllers/autenticacion.controllers.js";

const router = Router();

router.post("/registro", registrarUsuario);

export default router;