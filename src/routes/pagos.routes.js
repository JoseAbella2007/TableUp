import { Router } from "express";
import { verificarToken } from "../middleware/validarToken.js";
import { validarPreferencia, validarVerificacion } from "../middleware/validarPagos.js";
import { crearPreferenciaPago, verificarPago, webhookPago } from "../controllers/pagos.controller.js";
import { senaActiva, SENA_POR_COMENSAL, MINUTOS_PARA_PAGAR } from "../config/sena.js";

const router = Router();

// Configuración pública de la seña: el front la usa para saber si tiene que cobrarla y cuánto.
router.get("/config", (_req, res) => {
  res.status(200).json({
    ok: true,
    senaActiva: senaActiva(),
    senaPorComensal: SENA_POR_COMENSAL,
    minutosParaPagar: MINUTOS_PARA_PAGAR,
  });
});

// Crear el pago de la seña de una reserva propia.
router.post("/preferencia", verificarToken, validarPreferencia, crearPreferenciaPago);

// Consultar el estado del pago al volver de Mercado Pago.
router.get("/verificar/:reservaId", verificarToken, validarVerificacion, verificarPago);

// Aviso de Mercado Pago (público: lo llama Mercado Pago).
router.post("/webhook", webhookPago);

export default router;
