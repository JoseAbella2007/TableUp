import { Router } from "express";
import { verificarToken } from "../middleware/validarToken.js";
import { validarPreferencia, validarVerificacion } from "../middleware/validarPagos.js";
import { crearPreferenciaPago, verificarPago, webhookPago } from "../controllers/pagos.controller.js";
import { senaActiva, SENA_POR_COMENSAL, MINUTOS_PARA_PAGAR } from "../config/sena.js";

const router = Router();

router.get("/config", (_req, res) => {
  res.status(200).json({
    ok: true,
    senaActiva: senaActiva(),
    senaPorComensal: SENA_POR_COMENSAL,
    minutosParaPagar: MINUTOS_PARA_PAGAR,
  });
});

router.post("/preferencia", verificarToken, validarPreferencia, crearPreferenciaPago);

router.get("/verificar/:reservaId", verificarToken, validarVerificacion, verificarPago);

router.post("/webhook", webhookPago);

export default router;
