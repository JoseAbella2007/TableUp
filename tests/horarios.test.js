import test, { afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { diaDeLaSemana, turnosDelDia, esTurnoDelDia, HORARIOS_RESERVA } from "../src/config/horarios.js";
import { validarCrearReserva } from "../src/middleware/validarReservas.js";
import { consultarDisponibilidad, crearReserva } from "../src/controllers/reservas.controller.js";
import Mesa from "../src/models/mesas.js";
import Reserva from "../src/models/Reserva.js";

// Fechas de prueba: 2027-12-13 lunes · 2027-12-14 martes · 2027-12-19 domingo.
const LUNES = "2027-12-13";
const MARTES = "2027-12-14";
const DOMINGO = "2027-12-19";

afterEach(() => mock.restoreAll());

const app = express();
app.use(express.json());
app.post("/prueba", validarCrearReserva, (req, res) => res.status(200).json({ ok: true }));

async function validar(datos) {
  const servidor = app.listen(0);
  try {
    const respuesta = await fetch(`http://127.0.0.1:${servidor.address().port}/prueba`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });
    return { codigo: respuesta.status, datos: await respuesta.json() };
  } finally {
    await new Promise((resolve) => servidor.close(resolve));
  }
}

// Respuesta falsa de Express.
const crearRespuesta = () => ({
  codigo: null,
  datos: null,
  status(codigo) {
    this.codigo = codigo;
    return this;
  },
  json(datos) {
    this.datos = datos;
    return this;
  },
});

test("Horarios: día de la semana de una fecha", () => {
  assert.equal(diaDeLaSemana(LUNES), 1);
  assert.equal(diaDeLaSemana(MARTES), 2);
  assert.equal(diaDeLaSemana(DOMINGO), 0);
});

test("Horarios: turnos de cada día", () => {
  assert.deepEqual(turnosDelDia(MARTES), ["20:00", "21:30"]);
  assert.deepEqual(turnosDelDia(DOMINGO), ["12:30", "14:00"]);
  assert.deepEqual(turnosDelDia(LUNES), []);
  assert.equal(esTurnoDelDia(MARTES, "12:30"), false);
  assert.equal(esTurnoDelDia(DOMINGO, "12:30"), true);
  assert.deepEqual(HORARIOS_RESERVA, ["12:30", "14:00", "20:00", "21:30"]);
});

test("Validación: rechaza reservar un lunes (cerrado)", async () => {
  const { codigo, datos } = await validar({ fecha: LUNES, horario: "20:00", comensales: 2 });
  assert.equal(codigo, 400);
  assert.ok(datos.errores.some((e) => e.mensaje === "El restaurante está cerrado ese día."));
});

test("Validación: rechaza un turno que ese día no existe", async () => {
  const { codigo, datos } = await validar({ fecha: MARTES, horario: "12:30", comensales: 2 });
  assert.equal(codigo, 400);
  assert.ok(datos.errores.some((e) => e.mensaje === "Ese día los turnos son: 20:00, 21:30."));
});

test("Validación: acepta el turno del domingo al mediodía", async () => {
  const { codigo } = await validar({ fecha: DOMINGO, horario: "12:30", comensales: 2 });
  assert.equal(codigo, 200);
});

test("Validación: rechaza un horario que no existe ningún día", async () => {
  const { codigo } = await validar({ fecha: MARTES, horario: "12:00", comensales: 2 });
  assert.equal(codigo, 400);
});

test("Crear reserva: el controlador también rechaza un día cerrado", async () => {
  const res = crearRespuesta();
  await crearReserva(
    { usuario: { id: "507f1f77bcf86cd799439011" }, body: { fecha: LUNES, horario: "20:00", comensales: 2 } },
    res,
    (error) => {
      throw error;
    }
  );
  assert.equal(res.codigo, 400);
});

// Imita la cadena find().select() de Mongoose.
const conSelect = (resultado) => ({ select: async () => resultado });

test("Disponibilidad: devuelve solo los turnos de ese día", async () => {
  mock.method(Mesa, "find", () => conSelect([{ _id: "m1", capacidad: 4 }]));
  mock.method(Reserva, "find", () => conSelect([]));

  const domingo = crearRespuesta();
  await consultarDisponibilidad({ query: { fecha: DOMINGO, comensales: "2" } }, domingo, (e) => {
    throw e;
  });
  assert.deepEqual(
    domingo.datos.horarios.map((h) => h.horario),
    ["12:30", "14:00"]
  );

  const lunes = crearRespuesta();
  await consultarDisponibilidad({ query: { fecha: LUNES, comensales: "2" } }, lunes, (e) => {
    throw e;
  });
  assert.equal(lunes.codigo, 200);
  assert.deepEqual(lunes.datos.horarios, []);
});
