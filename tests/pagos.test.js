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
import { aplicarPago } from "../src/helpers/senas.js";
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
