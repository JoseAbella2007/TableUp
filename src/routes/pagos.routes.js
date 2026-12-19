import { Router } from "express";
import { verificarToken } from "../middleware/validarToken.js";
import { validarPreferencia, validarVerificacion } from "../middleware/validarPagos.js";
import { crearPreferenciaPago, verificarPago, webhookPago } from "../controllers/pagos.controller.js";

const router = Router();

router.post("/preferencia", verificarToken, validarPreferencia, crearPreferenciaPago);

router.get("/verificar/:reservaId", verificarToken, validarVerificacion, verificarPago);

router.post("/webhook", webhookPago);

export default router;
