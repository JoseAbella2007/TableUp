import { Router } from "express";
import { verificarToken } from "../middleware/validarToken.js";
import { validarPreferencia, validarVerificacion } from "../middleware/validarPagos.js";
import { crearPreferenciaPago, verificarPago, webhookPago } from "../controllers/pagos.controller.js";

const router = Router();

// Crear el pago de la seña de una reserva propia.
router.post("/preferencia", verificarToken, validarPreferencia, crearPreferenciaPago);

// Consultar el estado del pago al volver de Mercado Pago.
router.get("/verificar/:reservaId", verificarToken, validarVerificacion, verificarPago);

// Aviso de Mercado Pago (público: lo llama Mercado Pago).
router.post("/webhook", webhookPago);

export default router;
