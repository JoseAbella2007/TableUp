import test, { beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import resenasRoutes from "../src/routes/resenas.routes.js";
import { manejarErrores } from "../src/middleware/manejarErrores.js";
import Resena from "../src/models/resenas.js";
import Reserva from "../src/models/Reserva.js";
import Usuario from "../src/models/usuarios.js";
import { esReservaCumplida, nombrePublico } from "../src/controllers/resenas.controller.js";

// Pruebas sin base de datos: se reemplazan los métodos de los modelos por funciones de prueba.
process.env.JWT_SECRET = "secreto-de-prueba";

const app = express();
app.use(express.json());
app.use("/api/resenas", resenasRoutes);
// El mismo manejador de errores que usa el servidor.
app.use(manejarErrores);

const idCliente = new mongoose.Types.ObjectId();
const idOtro = new mongoose.Types.ObjectId();
const idAdmin = new mongoose.Types.ObjectId();
const idReserva = new mongoose.Types.ObjectId();

const token = (id) => jwt.sign({ id: String(id) }, process.env.JWT_SECRET);
const roles = { [idCliente]: "usuario", [idOtro]: "usuario", [idAdmin]: "administrador" };

const reservaPasada = {
  _id: idReserva,
  usuario: idCliente,
  fecha: "2026-01-10",
  horario: "21:30",
  estado: "confirmada",
};

async function pedir(metodo, ruta, { datos, quien } = {}) {
  const servidor = app.listen(0);
  try {
    const respuesta = await fetch(`http://127.0.0.1:${servidor.address().port}/api/resenas${ruta}`, {
      method: metodo,
      headers: {
        "Content-Type": "application/json",
        ...(quien && { Authorization: `Bearer ${token(quien)}` }),
      },
      body: datos ? JSON.stringify(datos) : undefined,
    });
    return { codigo: respuesta.status, datos: await respuesta.json() };
  } finally {
    servidor.close();
  }
}

const valida = { reserva: String(idReserva), estrellas: 5, comentario: "Todo riquísimo y la atención impecable." };

beforeEach(() => {
  mock.restoreAll();
  mock.method(Usuario, "findById", async (id) => (roles[id] ? { _id: id, rol: roles[id], estado: "activo" } : null));
  mock.method(Reserva, "findById", async () => ({ ...reservaPasada }));
  mock.method(Resena, "exists", async () => null);
  mock.method(Resena, "create", async (datos) => ({ _id: new mongoose.Types.ObjectId(), ...datos }));
});

// ---------- POST /api/resenas ----------
test("reseña correcta: 201", async () => {
  const { codigo, datos } = await pedir("POST", "/", { datos: valida, quien: idCliente });
  assert.equal(codigo, 201);
  assert.equal(datos.resena.estrellas, 5);
});

test("sin sesión: 401", async () => {
  const { codigo } = await pedir("POST", "/", { datos: valida });
  assert.equal(codigo, 401);
});

test("reseña duplicada: 409", async () => {
  mock.method(Resena, "exists", async () => ({ _id: "ya" }));
  const { codigo } = await pedir("POST", "/", { datos: valida, quien: idCliente });
  assert.equal(codigo, 409);
});

test("dos pedidos a la vez (índice único): 409", async () => {
  mock.method(Resena, "create", async () => {
    throw Object.assign(new Error("duplicado"), { code: 11000, keyValue: { reserva: "x" } });
  });
  const { codigo, datos } = await pedir("POST", "/", { datos: valida, quien: idCliente });
  assert.equal(codigo, 409);
  assert.equal(datos.mensaje, "Esta reserva ya tiene una reseña");
});

test("reserva ajena: 403", async () => {
  const { codigo } = await pedir("POST", "/", { datos: valida, quien: idOtro });
  assert.equal(codigo, 403);
});

test("reserva futura: 400", async () => {
  mock.method(Reserva, "findById", async () => ({ ...reservaPasada, fecha: "2099-12-31" }));
  const { codigo, datos } = await pedir("POST", "/", { datos: valida, quien: idCliente });
  assert.equal(codigo, 400);
  assert.match(datos.mensaje, /después de tu visita/);
});

test("reserva cancelada: 400", async () => {
  mock.method(Reserva, "findById", async () => ({ ...reservaPasada, estado: "cancelada" }));
  const { codigo } = await pedir("POST", "/", { datos: valida, quien: idCliente });
  assert.equal(codigo, 400);
});

test("reserva que no existe: 404", async () => {
  mock.method(Reserva, "findById", async () => null);
  const { codigo } = await pedir("POST", "/", { datos: valida, quien: idCliente });
  assert.equal(codigo, 404);
});

test("estrellas fuera de rango (0, 6 y 3.5): 400", async () => {
  for (const estrellas of [0, 6, 3.5, "cinco"]) {
    const { codigo, datos } = await pedir("POST", "/", { datos: { ...valida, estrellas }, quien: idCliente });
    assert.equal(codigo, 400, `estrellas ${estrellas}`);
    assert.equal(datos.errores[0].campo, "estrellas");
  }
});

test("comentario de menos de 10 o más de 500 caracteres: 400", async () => {
  for (const comentario of ["Bueno", "a".repeat(501), "         corto   "]) {
    const { codigo } = await pedir("POST", "/", { datos: { ...valida, comentario }, quien: idCliente });
    assert.equal(codigo, 400);
  }
});

test("reserva con id inválido: 400", async () => {
  const { codigo } = await pedir("POST", "/", { datos: { ...valida, reserva: "123" }, quien: idCliente });
  assert.equal(codigo, 400);
});

// ---------- GET /api/resenas/resumen ----------
test("resumen: promedio, total y cantidad por estrellas", async () => {
  mock.method(Resena, "aggregate", async () => [
    { _id: 5, cantidad: 3 },
    { _id: 4, cantidad: 1 },
    { _id: 2, cantidad: 1 },
  ]);
  const { codigo, datos } = await pedir("GET", "/resumen");
  assert.equal(codigo, 200);
  assert.equal(datos.total, 5);
  assert.equal(datos.promedio, 4.2); // (5·3 + 4 + 2) / 5
  assert.deepEqual(datos.porEstrellas, { 1: 0, 2: 1, 3: 0, 4: 1, 5: 3 });
});

test("resumen sin reseñas: promedio 0 y total 0", async () => {
  mock.method(Resena, "aggregate", async () => []);
  const { datos } = await pedir("GET", "/resumen");
  assert.equal(datos.total, 0);
  assert.equal(datos.promedio, 0);
});

// ---------- GET /api/resenas ----------
test("listado: paginación inválida da 400", async () => {
  assert.equal((await pedir("GET", "/?pagina=0")).codigo, 400);
  assert.equal((await pedir("GET", "/?limite=100")).codigo, 400);
});

test("listado: pagina, limite y totalPaginas vuelven como números (para el botón Ver más)", async () => {
  const consulta = { sort: () => consulta, skip: () => consulta, limit: () => consulta, populate: async () => [] };
  mock.method(Resena, "find", () => consulta);
  mock.method(Resena, "countDocuments", async () => 14);
  const { codigo, datos } = await pedir("GET", "/?pagina=2&limite=6");
  assert.equal(codigo, 200);
  assert.strictEqual(datos.pagina, 2);
  assert.strictEqual(datos.limite, 6);
  assert.strictEqual(datos.totalPaginas, 3);
});

// ---------- Solo admin ----------
test("ocultar y eliminar: un usuario común recibe 403", async () => {
  const id = String(new mongoose.Types.ObjectId());
  assert.equal((await pedir("PATCH", `/${id}/visibilidad`, { datos: { visible: false }, quien: idCliente })).codigo, 403);
  assert.equal((await pedir("DELETE", `/${id}`, { quien: idCliente })).codigo, 403);
});

test("ocultar: el admin puede, y visible tiene que ser true o false", async () => {
  const id = String(new mongoose.Types.ObjectId());
  mock.method(Resena, "findByIdAndUpdate", async (_, cambio) => ({ _id: id, visible: cambio.visible }));
  const bien = await pedir("PATCH", `/${id}/visibilidad`, { datos: { visible: false }, quien: idAdmin });
  assert.equal(bien.codigo, 200);
  assert.equal(bien.datos.resena.visible, false);
  const mal = await pedir("PATCH", `/${id}/visibilidad`, { datos: { visible: "no" }, quien: idAdmin });
  assert.equal(mal.codigo, 400);
});

test("eliminar una reseña que no existe: 404", async () => {
  mock.method(Resena, "findByIdAndDelete", async () => null);
  const { codigo } = await pedir("DELETE", `/${new mongoose.Types.ObjectId()}`, { quien: idAdmin });
  assert.equal(codigo, 404);
});

// ---------- Funciones auxiliares ----------
test("esReservaCumplida usa la hora de Argentina", () => {
  const reserva = { fecha: "2026-12-11", horario: "21:30" };
  assert.equal(esReservaCumplida(reserva, Date.parse("2026-12-12T00:29:00Z")), false); // 21:29 en Argentina
  assert.equal(esReservaCumplida(reserva, Date.parse("2026-12-12T00:30:00Z")), true); // 21:30 en Argentina
});

test("nombrePublico muestra nombre e inicial del apellido", () => {
  assert.equal(nombrePublico("Ana Pérez"), "Ana P.");
  assert.equal(nombrePublico("María del Pilar Molina"), "María M.");
  assert.equal(nombrePublico("Nico"), "Nico");
  assert.equal(nombrePublico(""), "Comensal");
});
