import test, { beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import mongoose from "mongoose";
import mesasRoutes from "../src/routes/mesas.routes.js";
import Mesa from "../src/models/mesas.js";
import Reserva from "../src/models/Reserva.js";

// Pruebas sin base de datos: se reemplazan los métodos de los modelos por funciones de prueba.
const app = express();
app.use(express.json());
app.use("/api/mesas", mesasRoutes);

const id = () => new mongoose.Types.ObjectId();
const mesaSalon = { _id: id(), nombre: "S1", zona: "salon", capacidad: 4 };
const mesaChica = { _id: id(), nombre: "V1", zona: "ventanal", capacidad: 2 };
const mesaPatio = { _id: id(), nombre: "P1", zona: "patio", capacidad: 6 };

// Imita la cadena find().sort().select().lean() de Mongoose.
const cadena = (resultado) => {
  const consulta = {
    sort: () => consulta,
    select: () => consulta,
    lean: async () => resultado,
  };
  return consulta;
};

let filtroReservas;

async function pedir(consulta) {
  const servidor = app.listen(0);
  try {
    const respuesta = await fetch(`http://127.0.0.1:${servidor.address().port}/api/mesas/plano?${consulta}`);
    return { codigo: respuesta.status, datos: await respuesta.json() };
  } finally {
    servidor.close();
  }
}

beforeEach(() => {
  mock.restoreAll();
  filtroReservas = null;
  mock.method(Mesa, "find", () => cadena([mesaSalon, mesaChica, mesaPatio]));
  mock.method(Reserva, "find", (filtro) => {
    filtroReservas = filtro;
    return cadena([{ mesa: mesaPatio._id }]);
  });
});

test("Plano: marca cada mesa como disponible, chica u ocupada", async () => {
  const { codigo, datos } = await pedir("fecha=2027-01-15&horario=21:30&comensales=3");
  assert.equal(codigo, 200);
  const estados = Object.fromEntries(datos.mesas.map((m) => [m.nombre, m.estado]));
  assert.deepEqual(estados, { S1: "disponible", V1: "chica", P1: "ocupada" });
  assert.equal(datos.comensales, 3);
});

test("Plano: es público y no necesita token", async () => {
  const { codigo } = await pedir("fecha=2027-01-15&horario=20:00&comensales=2");
  assert.equal(codigo, 200);
});

test("Plano: busca solo reservas confirmadas de ese turno", async () => {
  await pedir("fecha=2027-01-15&horario=20:00&comensales=2");
  assert.equal(filtroReservas.fecha, "2027-01-15");
  assert.equal(filtroReservas.horario, "20:00");
  assert.equal(filtroReservas.estado, "confirmada");
});

test("Plano: devuelve zona y capacidad, sin datos de quién reservó", async () => {
  const { datos } = await pedir("fecha=2027-01-15&horario=21:30&comensales=2");
  const ocupada = datos.mesas.find((m) => m.nombre === "P1");
  assert.equal(ocupada.zona, "patio");
  assert.equal(ocupada.capacidad, 6);
  assert.equal(ocupada.usuario, undefined);
});

test("Plano: una mesa ocupada sigue ocupada aunque además sea chica", async () => {
  mock.method(Reserva, "find", () => cadena([{ mesa: mesaChica._id }]));
  const { datos } = await pedir("fecha=2027-01-15&horario=21:30&comensales=5");
  assert.equal(datos.mesas.find((m) => m.nombre === "V1").estado, "ocupada");
});

test("Plano: el domingo acepta el turno de las 12:30", async () => {
  const { codigo } = await pedir("fecha=2027-01-17&horario=12:30&comensales=2");
  assert.equal(codigo, 200);
});

test("Plano: un lunes responde que está cerrado", async () => {
  const { codigo, datos } = await pedir("fecha=2027-01-18&horario=20:00&comensales=2");
  assert.equal(codigo, 400);
  assert.equal(datos.errores[0].mensaje, "El restaurante está cerrado ese día");
});

test("Plano: rechaza datos inválidos con 400", async () => {
  for (const consulta of [
    "horario=21:30&comensales=2",
    "fecha=15-01-2027&horario=21:30&comensales=2",
    "fecha=2027-02-30&horario=21:30&comensales=2",
    "fecha=2027-01-15&horario=23:00&comensales=2",
    "fecha=2027-01-15&horario=21:30&comensales=0",
    "fecha=2027-01-15&horario=21:30&comensales=13",
    "fecha=2027-01-15&horario=21:30&comensales=dos",
    "fecha=2027-01-15&horario=12:30&comensales=2", // viernes: no hay turno al mediodía
    "fecha=2027-01-18&horario=20:00&comensales=2", // lunes: cerrado
  ]) {
    const { codigo, datos } = await pedir(consulta);
    assert.equal(codigo, 400, consulta);
    assert.ok(datos.errores.length > 0, consulta);
  }
});
