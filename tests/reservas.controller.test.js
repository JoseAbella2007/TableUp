
import test from "node:test";
import assert from "node:assert/strict";
import { crearReserva } from "../src/controllers/reservas.controller.js";

// Simula una respuesta del servidor Express.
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

// PRUEBA 1: Usuario sin iniciar sesión.
test("Rechazar reserva sin autenticación", async () => {
  const req = {
    body: {
      fecha: "2027-12-15",
      horario: "20:00",
      comensales: 4,
    },
  };

  const res = crearRespuesta();

  await crearReserva(req, res, (error) => {
    throw error;
  });

  assert.equal(res.codigo, 401);
  assert.equal(res.datos.ok, false);
});

// PRUEBA 2: Usuario autenticado con fecha pasada.
test("Rechazar reserva con fecha pasada", async () => {
  const req = {
    usuario: {
      id: "507f1f77bcf86cd799439011",
    },
    body: {
      fecha: "2020-01-01",
      horario: "20:00",
      comensales: 4,
    },
  };

  const res = crearRespuesta();

  await crearReserva(req, res, (error) => {
    throw error;
  });

  assert.equal(res.codigo, 400);
  assert.equal(res.datos.ok, false);
});
