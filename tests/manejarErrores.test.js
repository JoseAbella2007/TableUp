import test from "node:test";
import assert from "node:assert/strict";
import { manejarErrores } from "../src/middleware/manejarErrores.js";

// Respuesta falsa para probar el middleware sin levantar el servidor.
const respuestaFalsa = () => {
  const res = { headersSent: false };
  res.status = (codigo) => { res.codigo = codigo; return res; };
  res.json = (datos) => { res.datos = datos; return res; };
  return res;
};

const duplicado = (keyValue) => Object.assign(new Error("E11000"), { code: 11000, keyValue });

const probar = (error) => {
  const res = respuestaFalsa();
  const original = console.error;
  console.error = () => {};
  manejarErrores(error, {}, res, () => {});
  console.error = original;
  return res;
};

test("Duplicados: cada índice único tiene su propio mensaje 409", () => {
  assert.equal(probar(duplicado({ correo: "a@a.com" })).datos.mensaje, "El correo ya está registrado");
  assert.equal(probar(duplicado({ nombre: "V1" })).datos.mensaje, "Ya existe una mesa con ese nombre");
  assert.equal(probar(duplicado({ reserva: "x" })).datos.mensaje, "Esta reserva ya tiene una reseña");
  assert.equal(probar(duplicado({ mesa: "m", fecha: "f", horario: "h" })).datos.mensaje, "Esa mesa ya está reservada para ese día y horario");
  assert.equal(probar(duplicado({})).datos.mensaje, "Ya existe un registro con esos datos");
  assert.equal(probar(duplicado({ nombre: "V1" })).codigo, 409);
});

test("Errores 500 no muestran detalles del servidor", () => {
  const res = probar(new Error("detalle interno"));
  assert.equal(res.codigo, 500);
  assert.equal(res.datos.mensaje, "Error interno del servidor");
});
