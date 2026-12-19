import test, { beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import pagosRoutes from "../src/routes/pagos.routes.js";
import Reserva from "../src/models/Reserva.js";
import Mesa from "../src/models/mesas.js";
import Usuario from "../src/models/usuarios.js";
import { mercadoPago } from "../src/services/mercadopago.js";
import { calcularSena, calcularVencimiento, MINUTOS_PARA_PAGAR } from "../src/config/sena.js";
import { aplicarPago, resolverPagoTardio } from "../src/helpers/senas.js";
import { mensajeDelPago } from "../src/helpers/mensajesPago.js";
import { crearReserva } from "../src/controllers/reservas.controller.js";

// Pruebas sin base de datos ni Mercado Pago real: se reemplazan los métodos por funciones de prueba.
process.env.JWT_SECRET = "secreto-de-prueba";
delete process.env.MP_WEBHOOK_SECRET;

const app = express();
app.use(express.json());
app.use("/api/pagos", pagosRoutes);

const idCliente = new mongoose.Types.ObjectId();
const idOtro = new mongoose.Types.ObjectId();
const idReserva = new mongoose.Types.ObjectId();
const token = (id) => jwt.sign({ id: String(id) }, process.env.JWT_SECRET);

// Reserva falsa con save() para ver qué se guarda.
let guardadas;
const reservaFalsa = (cambios = {}) => {
  const reserva = {
    _id: idReserva,
    usuario: idCliente,
    fecha: "2027-12-15",
    horario: "20:00",
    comensales: 3,
    estado: "confirmada",
    sena: { estado: "pendiente", monto: 60000, venceEn: new Date(Date.now() + 10 * 60 * 1000) },
    ...cambios,
  };
  reserva.save = async () => {
    guardadas.push(structuredClone({ ...reserva, save: undefined }));
    return reserva;
  };
  return reserva;
};

let preferenciaPedida;

// Versión real de la búsqueda por orden (antes de reemplazarla en cada prueba).
const buscarPagosDeOrdenReal = mercadoPago.buscarPagosDeOrden;

async function pedir(metodo, ruta, { datos, quien, headers = {} } = {}) {
  const servidor = app.listen(0);
  try {
    const respuesta = await fetch(`http://127.0.0.1:${servidor.address().port}/api/pagos${ruta}`, {
      method: metodo,
      headers: {
        "Content-Type": "application/json",
        ...(quien && { Authorization: `Bearer ${token(quien)}` }),
        ...headers,
      },
      body: datos ? JSON.stringify(datos) : undefined,
    });
    const texto = await respuesta.text();
    return { codigo: respuesta.status, datos: texto.startsWith("{") ? JSON.parse(texto) : texto };
  } finally {
    servidor.close();
  }
}

beforeEach(() => {
  mock.restoreAll();
  guardadas = [];
  preferenciaPedida = null;
  mock.method(Usuario, "findById", async (id) =>
    [String(idCliente), String(idOtro)].includes(String(id)) ? { _id: id, rol: "usuario", estado: "activo" } : null
  );
  mock.method(Reserva, "findById", async () => reservaFalsa());
  mock.method(mercadoPago, "crearPreferencia", async (datos) => {
    preferenciaPedida = datos;
    return { id: "pref-123", link: "https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=pref-123" };
  });
  mock.method(mercadoPago, "buscarPagosDeReserva", async () => []);
  mock.method(mercadoPago, "obtenerPago", async () => null);
  mock.method(mercadoPago, "buscarPagosDeOrden", async () => []);
});

// ---------- Monto ----------
test("Seña: $20.000 por comensal y 15 minutos para pagar", () => {
  assert.equal(calcularSena(1), 20000);
  assert.equal(calcularSena(4), 80000);
  const ahora = new Date("2027-01-01T20:00:00Z");
  assert.equal(calcularVencimiento(ahora).getTime() - ahora.getTime(), MINUTOS_PARA_PAGAR * 60 * 1000);
});

// ---------- POST /api/pagos/preferencia ----------
test("Preferencia: crea el pago de una reserva propia y devuelve el link (201)", async () => {
  const { codigo, datos } = await pedir("POST", "/preferencia", { datos: { reservaId: String(idReserva) }, quien: idCliente });
  assert.equal(codigo, 201);
  assert.match(datos.link, /mercadopago/);
  assert.equal(datos.sena.estado, "pendiente");
  assert.equal(guardadas.at(-1).sena.preferenciaId, "pref-123");
});

test("Preferencia: el monto lo calcula el servidor (comensales × seña)", async () => {
  // Aunque el cliente mande un monto, se ignora.
  await pedir("POST", "/preferencia", { datos: { reservaId: String(idReserva), monto: 1 }, quien: idCliente });
  assert.equal(preferenciaPedida.monto, 60000);
});

test("Preferencia: sin sesión 401", async () => {
  const { codigo } = await pedir("POST", "/preferencia", { datos: { reservaId: String(idReserva) } });
  assert.equal(codigo, 401);
});

test("Preferencia: reserva de otra persona 403", async () => {
  const { codigo, datos } = await pedir("POST", "/preferencia", { datos: { reservaId: String(idReserva) }, quien: idOtro });
  assert.equal(codigo, 403);
  assert.equal(datos.mensaje, "Solo podés pagar la seña de tus propias reservas.");
  assert.equal(preferenciaPedida, null);
});

test("Preferencia: reserva inexistente 404 e id inválido 400", async () => {
  mock.method(Reserva, "findById", async () => null);
  assert.equal((await pedir("POST", "/preferencia", { datos: { reservaId: String(idReserva) }, quien: idCliente })).codigo, 404);
  assert.equal((await pedir("POST", "/preferencia", { datos: { reservaId: "abc" }, quien: idCliente })).codigo, 400);
});

test("Preferencia: seña ya paga 409", async () => {
  mock.method(Reserva, "findById", async () => reservaFalsa({ sena: { estado: "pagada", monto: 60000 } }));
  const { codigo } = await pedir("POST", "/preferencia", { datos: { reservaId: String(idReserva) }, quien: idCliente });
  assert.equal(codigo, 409);
});

test("Preferencia: seña vencida 410", async () => {
  mock.method(Reserva, "findById", async () =>
    reservaFalsa({ sena: { estado: "pendiente", monto: 60000, venceEn: new Date(Date.now() - 1000) } })
  );
  const { codigo, datos } = await pedir("POST", "/preferencia", { datos: { reservaId: String(idReserva) }, quien: idCliente });
  assert.equal(codigo, 410);
  assert.match(datos.mensaje, /Venció el tiempo/);
});

test("Preferencia: reserva vieja sin seña 400", async () => {
  mock.method(Reserva, "findById", async () => reservaFalsa({ sena: undefined }));
  const { codigo } = await pedir("POST", "/preferencia", { datos: { reservaId: String(idReserva) }, quien: idCliente });
  assert.equal(codigo, 400);
});

// ---------- GET /api/pagos/verificar/:reservaId ----------
test("Verificar: pago aprobado → la seña pasa a pagada y guarda el id del pago", async () => {
  mock.method(mercadoPago, "buscarPagosDeReserva", async () => [
    { id: 999, status: "approved", external_reference: String(idReserva), date_approved: "2027-12-01T20:05:00Z" },
  ]);
  const { codigo, datos } = await pedir("GET", `/verificar/${idReserva}`, { quien: idCliente });
  assert.equal(codigo, 200);
  assert.equal(datos.sena.estado, "pagada");
  assert.equal(guardadas.at(-1).sena.idPago, "999");
});

test("Verificar: pago rechazado → la seña sigue pendiente", async () => {
  mock.method(mercadoPago, "buscarPagosDeReserva", async () => [{ id: 5, status: "rejected", external_reference: String(idReserva) }]);
  const { datos } = await pedir("GET", `/verificar/${idReserva}`, { quien: idCliente });
  assert.equal(datos.sena.estado, "pendiente");
  assert.equal(datos.estadoPago, "rejected");
  assert.equal(guardadas.length, 0);
});

test("Verificar: con ?pago= consulta ese pago y no acepta uno de otra reserva", async () => {
  mock.method(mercadoPago, "obtenerPago", async () => ({ id: 7, status: "approved", external_reference: "otra-reserva" }));
  const { datos } = await pedir("GET", `/verificar/${idReserva}?pago=7`, { quien: idCliente });
  assert.equal(datos.sena.estado, "pendiente");
});

test("Verificar: pago pendiente (CONT) que todavía no aparece en la búsqueda → se lee de la orden", async () => {
  mock.method(Reserva, "findById", async () =>
    reservaFalsa({ sena: { estado: "pendiente", monto: 60000, preferenciaId: "pref-123", venceEn: new Date(Date.now() + 600000) } })
  );
  let pedido;
  mock.method(mercadoPago, "buscarPagosDeOrden", async (datos) => {
    pedido = datos;
    return [{ id: 31, status: "in_process", external_reference: String(idReserva) }];
  });
  const { codigo, datos } = await pedir("GET", `/verificar/${idReserva}`, { quien: idCliente });
  assert.equal(codigo, 200);
  assert.equal(datos.estadoPago, "in_process");
  assert.equal(datos.sena.estado, "pendiente");
  assert.equal(pedido.preferenciaId, "pref-123");
});

test("Verificar: con ?orden= usa la orden que manda Mercado Pago al volver", async () => {
  let pedido;
  mock.method(mercadoPago, "buscarPagosDeOrden", async (datos) => {
    pedido = datos;
    return [{ id: 32, status: "pending", external_reference: String(idReserva) }];
  });
  const { datos } = await pedir("GET", `/verificar/${idReserva}?orden=4455`, { quien: idCliente });
  assert.equal(datos.estadoPago, "pending");
  assert.equal(pedido.ordenId, "4455");
});

test("Verificar: pago aprobado que solo figura en la orden → la seña pasa a pagada", async () => {
  mock.method(Reserva, "findById", async () =>
    reservaFalsa({ sena: { estado: "pendiente", monto: 60000, preferenciaId: "pref-123", venceEn: new Date(Date.now() + 600000) } })
  );
  mock.method(mercadoPago, "buscarPagosDeOrden", async () => [
    { id: 33, status: "approved", external_reference: String(idReserva), date_approved: "2027-12-01T20:05:00Z" },
  ]);
  const { datos } = await pedir("GET", `/verificar/${idReserva}`, { quien: idCliente });
  assert.equal(datos.sena.estado, "pagada");
  assert.equal(guardadas.at(-1).sena.idPago, "33");
});

test("Verificar: sin pagos en ningún lado → estadoPago null (se puede reintentar)", async () => {
  const { datos } = await pedir("GET", `/verificar/${idReserva}`, { quien: idCliente });
  assert.equal(datos.estadoPago, null);
  assert.equal(datos.sena.estado, "pendiente");
});

test("Verificar: ?orden= con letras → 400", async () => {
  const { codigo } = await pedir("GET", `/verificar/${idReserva}?orden=abc`, { quien: idCliente });
  assert.equal(codigo, 400);
});

test("Verificar: rechazo por fondos insuficientes (FUND) → devuelve el motivo y un mensaje claro", async () => {
  mock.method(mercadoPago, "buscarPagosDeReserva", async () => [
    { id: 41, status: "rejected", status_detail: "cc_rejected_insufficient_amount", external_reference: String(idReserva) },
  ]);
  const { datos } = await pedir("GET", `/verificar/${idReserva}`, { quien: idCliente });
  assert.equal(datos.estadoPago, "rejected");
  assert.equal(datos.detallePago, "cc_rejected_insufficient_amount");
  assert.match(datos.mensajePago, /fondos suficientes/);
  assert.equal(datos.sena.estado, "pendiente");
});

test("Verificar: rechazo por código de seguridad (SECU) → mensaje del código", async () => {
  mock.method(mercadoPago, "buscarPagosDeReserva", async () => [
    { id: 42, status: "rejected", status_detail: "cc_rejected_bad_filled_security_code", external_reference: String(idReserva) },
  ]);
  const { datos } = await pedir("GET", `/verificar/${idReserva}`, { quien: idCliente });
  assert.match(datos.mensajePago, /código de seguridad/);
});

test("Mensajes: cada resultado de prueba de Mercado Pago tiene su mensaje", () => {
  assert.match(mensajeDelPago("approved", "accredited"), /seña está paga/);
  assert.match(mensajeDelPago("in_process", "pending_contingency"), /procesando/);
  assert.match(mensajeDelPago("rejected", "cc_rejected_insufficient_amount"), /fondos/);
  assert.match(mensajeDelPago("rejected", "cc_rejected_bad_filled_date"), /vencimiento/);
  assert.match(mensajeDelPago("rejected", "cc_rejected_call_for_authorize"), /autorizar/);
  assert.match(mensajeDelPago("rejected", "cc_rejected_other_reason"), /rechazado/);
  assert.match(mensajeDelPago("rejected", "algo_nuevo"), /rechazado/);
  assert.equal(mensajeDelPago(null, null), null);
});

test("Verificar: reserva de otra persona 403", async () => {
  const { codigo } = await pedir("GET", `/verificar/${idReserva}`, { quien: idOtro });
  assert.equal(codigo, 403);
});

// ---------- POST /api/pagos/webhook ----------
test("Webhook: pago aprobado marca la seña como pagada", async () => {
  mock.method(mercadoPago, "obtenerPago", async (id) => ({ id, status: "approved", external_reference: String(idReserva) }));
  const { codigo } = await pedir("POST", "/webhook", { datos: { type: "payment", data: { id: "321" } } });
  assert.equal(codigo, 200);
  assert.equal(guardadas.at(-1).sena.estado, "pagada");
});

test("Webhook: avisos que no son de pagos se ignoran con 200", async () => {
  const { codigo } = await pedir("POST", "/webhook", { datos: { type: "merchant_order", data: { id: "1" } } });
  assert.equal(codigo, 200);
  assert.equal(guardadas.length, 0);
});

test("Webhook: con clave secreta, rechaza una firma inválida y acepta una válida", async () => {
  process.env.MP_WEBHOOK_SECRET = "clave-webhook";
  mock.method(mercadoPago, "obtenerPago", async (id) => ({ id, status: "approved", external_reference: String(idReserva) }));
  try {
    const mala = await pedir("POST", "/webhook", {
      datos: { type: "payment", data: { id: "321" } },
      headers: { "x-signature": "ts=1,v1=abc", "x-request-id": "r1" },
    });
    assert.equal(mala.codigo, 401);

    const v1 = crypto.createHmac("sha256", "clave-webhook").update("id:321;request-id:r1;ts:1;").digest("hex");
    const buena = await pedir("POST", "/webhook", {
      datos: { type: "payment", data: { id: "321" } },
      headers: { "x-signature": `ts=1,v1=${v1}`, "x-request-id": "r1" },
    });
    assert.equal(buena.codigo, 200);
  } finally {
    delete process.env.MP_WEBHOOK_SECRET;
  }
});

// ---------- Reglas ----------
test("aplicarPago: solo cambia con pagos aprobados y una sola vez", () => {
  const reserva = reservaFalsa();
  assert.equal(aplicarPago(reserva, { id: 1, status: "pending" }), false);
  assert.equal(aplicarPago(reserva, { id: 2, status: "approved" }), true);
  assert.equal(aplicarPago(reserva, { id: 3, status: "approved" }), false);
  assert.equal(reserva.sena.idPago, "2");
});

const crearConMocks = async () => {
  const consulta = (resultado) => ({ sort: async () => resultado, select: async () => resultado });
  mock.method(Mesa, "find", () => consulta([{ _id: new mongoose.Types.ObjectId(), capacidad: 4 }]));
  mock.method(Reserva, "find", () => consulta([]));
  let creada;
  mock.method(Reserva, "create", async (datos) => (creada = { _id: idReserva, ...datos }));

  const res = { status(c) { this.codigo = c; return this; }, json(d) { this.datos = d; return this; } };
  await crearReserva(
    { usuario: { id: String(idCliente) }, body: { fecha: "2027-12-15", horario: "20:00", comensales: 3 } },
    res,
    (e) => { throw e; }
  );
  return { res, creada };
};

test("Crear reserva con SENA_ACTIVA=true: nace con la seña pendiente, el monto y el vencimiento", async () => {
  process.env.SENA_ACTIVA = "true";
  const { res, creada } = await crearConMocks();
  delete process.env.SENA_ACTIVA;
  assert.equal(res.codigo, 201);
  assert.equal(creada.sena.estado, "pendiente");
  assert.equal(creada.sena.monto, 60000);
  const minutos = (creada.sena.venceEn.getTime() - Date.now()) / 60000;
  assert.ok(minutos > 14 && minutos <= 15);
});

test("Crear reserva sin SENA_ACTIVA: funciona como antes, sin seña", async () => {
  delete process.env.SENA_ACTIVA;
  const { res, creada } = await crearConMocks();
  assert.equal(res.codigo, 201);
  assert.equal(creada.sena, undefined);
});

// ---------- Servicio: pagos desde la orden de compra ----------
test("Orden: devuelve los pagos de la orden de esta reserva e ignora órdenes de otra", async () => {
  const { MerchantOrder } = await import("mercadopago");
  process.env.MP_ACCESS_TOKEN = process.env.MP_ACCESS_TOKEN || "APP_USR-prueba";
  mock.method(MerchantOrder.prototype, "search", async () => ({
    elements: [
      { external_reference: String(idReserva), payments: [{ id: 1, status: "in_process", date_created: "2027-12-01T20:00:00Z" }] },
      { external_reference: "otra-reserva", payments: [{ id: 2, status: "approved" }] },
    ],
  }));
  const pagos = await buscarPagosDeOrdenReal.call(mercadoPago, { reservaId: idReserva, preferenciaId: "pref-123" });
  assert.deepEqual(pagos.map((p) => p.id), [1]);
  assert.equal(pagos[0].external_reference, String(idReserva));
});

// ---------- Configuración pública de la seña ----------
test("Config: informa si la seña está activa y el monto por comensal", async () => {
  const anterior = process.env.SENA_ACTIVA;
  process.env.SENA_ACTIVA = "false";
  let { codigo, datos } = await pedir("GET", "/config");
  assert.equal(codigo, 200);
  assert.equal(datos.senaActiva, false);
  assert.equal(datos.senaPorComensal, 20000);
  process.env.SENA_ACTIVA = "true";
  ({ datos } = await pedir("GET", "/config"));
  assert.equal(datos.senaActiva, true);
  process.env.SENA_ACTIVA = anterior;
});

// ---------- Mercado Pago caído ----------
test("Preferencia: si Mercado Pago no responde → 502 con mensaje claro", async () => {
  mock.method(mercadoPago, "crearPreferencia", async () => {
    throw Object.assign(new Error("No pudimos conectar con Mercado Pago. Intentá de nuevo en unos minutos."), { mercadoPago: true });
  });
  const original = console.error;
  console.error = () => {};
  const { codigo, datos } = await pedir("POST", "/preferencia", { datos: { reservaId: String(idReserva) }, quien: idCliente });
  console.error = original;
  assert.equal(codigo, 502);
  assert.match(datos.mensaje, /No pudimos conectar con Mercado Pago/);
});

// ---------- Pago tardío ----------
test("Pago tardío: vencida por tiempo y la mesa sigue libre → se reactiva", async () => {
  mock.method(Reserva, "exists", async () => null);
  const reserva = { estado: "cancelada", mesa: "m1", fecha: "2027-01-10", horario: "20:00", sena: { estado: "pagada" } };
  assert.equal(await resolverPagoTardio(reserva, { sePuedeReactivar: true }), true);
  assert.equal(reserva.estado, "confirmada");
  assert.equal(reserva.sena.aDevolver, false);
});

test("Pago tardío: la mesa ya la tomó otra persona → queda cancelada y a devolver", async () => {
  mock.method(Reserva, "exists", async () => ({ _id: "otra" }));
  const reserva = { estado: "cancelada", mesa: "m1", fecha: "2027-01-10", horario: "20:00", sena: { estado: "pagada" } };
  await resolverPagoTardio(reserva, { sePuedeReactivar: true });
  assert.equal(reserva.estado, "cancelada");
  assert.equal(reserva.sena.aDevolver, true);
});

test("Pago tardío: la canceló el cliente → no se reactiva, queda a devolver", async () => {
  mock.method(Reserva, "exists", async () => null);
  const reserva = { estado: "cancelada", mesa: "m1", fecha: "2027-01-10", horario: "20:00", sena: { estado: "pagada" } };
  await resolverPagoTardio(reserva, { sePuedeReactivar: false });
  assert.equal(reserva.estado, "cancelada");
  assert.equal(reserva.sena.aDevolver, true);
});
