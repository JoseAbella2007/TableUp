
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { validarCrearReserva } from "../src/validators/reservas.validator.js";

// Creamos un servidor de prueba independiente.
const app = express();

app.use(express.json());

app.post("/prueba-reservas", validarCrearReserva, (req, res) => {
  res.status(200).json({
    ok: true,
    mensaje: "Datos válidos",
  });
});

// Enviamos datos al servidor de prueba.
async function probarReserva(datos) {
  const servidor = app.listen(0);

  try {
    const puerto = servidor.address().port;

    const respuesta = await fetch(
      `http://127.0.0.1:${puerto}/prueba-reservas`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(datos),
      }
    );

    return {
      codigo: respuesta.status,
      datos: await respuesta.json(),
    };
  } finally {
    await new Promise((resolve) => servidor.close(resolve));
  }
}

test("Rechazar una fecha pasada", async () => {
  const resultado = await probarReserva({
    fecha: "2020-01-01",
    horario: "20:00",
    comensales: 4,
  });

  assert.equal(resultado.codigo, 400);
});

test("Rechazar una fecha inexistente", async () => {
  const resultado = await probarReserva({
    fecha: "2027-02-30",
    horario: "20:00",
    comensales: 4,
  });

  assert.equal(resultado.codigo, 400);
});

test("Rechazar un horario no permitido", async () => {
  const resultado = await probarReserva({
    fecha: "2027-12-15",
    horario: "03:00",
    comensales: 4,
  });

  assert.equal(resultado.codigo, 400);
});

test("Rechazar cero comensales", async () => {
  const resultado = await probarReserva({
    fecha: "2027-12-15",
    horario: "20:00",
    comensales: 0,
  });

  assert.equal(resultado.codigo, 400);
});

test("Rechazar más de 12 comensales", async () => {
  const resultado = await probarReserva({
    fecha: "2027-12-15",
    horario: "20:00",
    comensales: 13,
  });

  assert.equal(resultado.codigo, 400);
});

test("Aceptar datos válidos de una reserva futura", async () => {
  const resultado = await probarReserva({
    fecha: "2027-12-15",
    horario: "20:00",
    comensales: 4,
  });

  assert.equal(resultado.codigo, 200);
  assert.equal(resultado.datos.ok, true);
});
