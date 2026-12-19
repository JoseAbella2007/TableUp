import crypto from "node:crypto";
import Reserva from "../models/Reserva.js";
import { mercadoPago, MENSAJE_SIN_MERCADO_PAGO } from "../services/mercadopago.js";
import { calcularSena } from "../config/sena.js";
import { aplicarPago, liberarSenasVencidas, resolverPagoTardio, guardarReserva } from "../helpers/senas.js";
import { mensajeDelPago } from "../helpers/mensajesPago.js";

// Si Mercado Pago no responde o falla, se avisa con un 502 y un mensaje claro.
const responderErrorMercadoPago = (error, res) => {
  if (!error?.mercadoPago) return false;
  console.error("Mercado Pago no respondió:", error.cause?.message ?? error.message);
  res.status(502).json({ ok: false, mensaje: MENSAJE_SIN_MERCADO_PAGO });
  return true;
};

const esDuenio = (reserva, usuario) => String(reserva.usuario) === String(usuario?.id);

const datosSena = (reserva) => ({
  reservaId: reserva._id,
  estadoReserva: reserva.estado,
  sena: {
    estado: reserva.sena?.estado ?? null,
    monto: reserva.sena?.monto ?? null,
    venceEn: reserva.sena?.venceEn ?? null,
    aDevolver: reserva.sena?.aDevolver ?? false,
  },
});

const buscarReservaPropia = async (req, res) => {
  const reserva = await Reserva.findById(req.params.reservaId ?? req.body.reservaId);

  if (!reserva) {
    res.status(404).json({ ok: false, mensaje: "La reserva no existe." });
    return null;
  }

  if (!esDuenio(reserva, req.usuario)) {
    res.status(403).json({ ok: false, mensaje: "Solo podés pagar la seña de tus propias reservas." });
    return null;
  }

  return reserva;
};

// POST /api/pagos/preferencia
export const crearPreferenciaPago = async (req, res, next) => {
  try {
    await liberarSenasVencidas();

    const reserva = await buscarReservaPropia(req, res);
    if (!reserva) return;

    if (!reserva.sena?.estado) {
      return res.status(400).json({ ok: false, mensaje: "Esta reserva no requiere seña." });
    }

    if (reserva.sena.estado === "pagada") {
      return res.status(409).json({ ok: false, mensaje: "La seña de esta reserva ya está paga.", ...datosSena(reserva) });
    }

    if (reserva.estado === "cancelada" || reserva.sena.estado === "vencida" || reserva.sena.venceEn <= new Date()) {
      return res.status(410).json({
        ok: false,
        mensaje: "Venció el tiempo para pagar la seña y la reserva se canceló. Hacé una nueva reserva.",
      });
    }

    const monto = calcularSena(reserva.comensales);
    reserva.sena.monto = monto;

    const preferencia = await mercadoPago.crearPreferencia({ reserva, monto, venceEn: reserva.sena.venceEn });

    reserva.sena.preferenciaId = preferencia.id;
    await reserva.save();

    return res.status(201).json({
      ok: true,
      mensaje: "Pago creado. Redirigí al cliente al link de Mercado Pago.",
      link: preferencia.link,
      preferenciaId: preferencia.id,
      ...datosSena(reserva),
    });
  } catch (error) {
    if (responderErrorMercadoPago(error, res)) return;
    return next(error);
  }
};

// GET /api/pagos/verificar/:reservaId
// Opcionales (los manda Mercado Pago al volver): ?pago=<payment_id> y ?orden=<merchant_order_id>
// Funciona sin webhook: sirve en local y en la demo.
export const verificarPago = async (req, res, next) => {
  try {
    await liberarSenasVencidas();

    const reserva = await buscarReservaPropia(req, res);
    if (!reserva) return;

    // También se revisan las señas vencidas: el pago puede haberse aprobado tarde.
    if (["pendiente", "vencida"].includes(reserva.sena?.estado)) {
      // 1) Si el front manda el id del pago, se consulta ese pago.
      let pagos = [];

      if (req.query.pago) {
        const pago = await mercadoPago.obtenerPago(req.query.pago);
        if (String(pago?.external_reference) === String(reserva._id)) pagos = [pago];
      }

      // 2) Si no, se buscan los pagos de la reserva.
      if (pagos.length === 0) {
        pagos = await mercadoPago.buscarPagosDeReserva(reserva._id);
      }

      // 3) Si la búsqueda todavía no los muestra (pasa con los pendientes), se mira la orden de compra.
      if (pagos.length === 0 && (req.query.orden || reserva.sena.preferenciaId)) {
        pagos = await mercadoPago.buscarPagosDeOrden({
          reservaId: reserva._id,
          ordenId: req.query.orden,
          preferenciaId: reserva.sena.preferenciaId,
        });
      }

      const aprobado = pagos.find((pago) => pago.status === "approved");
      // Solo se reactiva si se canceló por vencimiento, no si la canceló el cliente.
      const vencioSinPagar = reserva.sena.estado === "vencida";

      if (aprobado && aplicarPago(reserva, aprobado)) {
        await resolverPagoTardio(reserva, { sePuedeReactivar: vencioSinPagar });
        await guardarReserva(reserva);
      }

      // Último estado informado por Mercado Pago (para mostrar "pendiente" o "rechazado").
      // detallePago y mensajePago explican el motivo (por ejemplo, fondos insuficientes).
      const ultimo = aprobado ?? pagos[0];
      return res.status(200).json({
        ok: true,
        estadoPago: ultimo?.status ?? null,
        detallePago: ultimo?.status_detail ?? null,
        mensajePago: mensajeDelPago(ultimo?.status, ultimo?.status_detail),
        ...datosSena(reserva),
      });
    }

    return res.status(200).json({ ok: true, estadoPago: null, detallePago: null, mensajePago: null, ...datosSena(reserva) });
  } catch (error) {
    if (responderErrorMercadoPago(error, res)) return;
    return next(error);
  }
};

// Verifica la firma del webhook.
const firmaValida = (req, idPago) => {
  const secreto = process.env.MP_WEBHOOK_SECRET;
  if (!secreto) return true;

  const firma = req.headers["x-signature"] ?? "";
  const requestId = req.headers["x-request-id"] ?? "";

  const partes = Object.fromEntries(
    firma.split(",").map((parte) => parte.split("=").map((valor) => valor.trim()))
  );

  if (!partes.ts || !partes.v1) return false;

  const manifiesto = `id:${idPago};request-id:${requestId};ts:${partes.ts};`;
  const esperado = crypto.createHmac("sha256", secreto).update(manifiesto).digest("hex");

  return (
    esperado.length === partes.v1.length &&
    crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(partes.v1))
  );
};

// POST /api/pagos/webhook
export const webhookPago = async (req, res, next) => {
  const tipo = req.body?.type ?? req.query.type ?? req.query.topic;
  const idPago = req.body?.data?.id ?? req.query["data.id"] ?? req.query.id;

  if (tipo !== "payment" || !idPago) return res.sendStatus(200);

  if (!firmaValida(req, idPago)) {
    return res.status(401).json({ ok: false, mensaje: "Firma del webhook inválida." });
  }

  try {
    const pago = await mercadoPago.obtenerPago(idPago);
    const reserva = pago?.external_reference ? await Reserva.findById(pago.external_reference) : null;

    const vencioSinPagar = reserva?.sena?.estado === "vencida";

    if (reserva && aplicarPago(reserva, pago)) {
      await resolverPagoTardio(reserva, { sePuedeReactivar: vencioSinPagar });
      await guardarReserva(reserva);
    }

    return res.sendStatus(200);
  } catch (error) {
    return next(error);
  }
};

