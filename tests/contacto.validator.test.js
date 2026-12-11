import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { validarMensajeContacto } from "../src/middleware/validarContacto.js";

// Servidor de prueba solo con la validación del formulario de contacto.
const app = express();
app.use(express.json());
app.post("/prueba-contacto", validarMensajeContacto, (req, res) => {
  res.status(200).json({ ok: true });
});

async function enviar(datos) {
  const servidor = app.listen(0);
  try {
    const puerto = servidor.address().port;
    const respuesta = await fetch(`http://127.0.0.1:${puerto}/prueba-contacto`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });
    return { codigo: respuesta.status, datos: await respuesta.json() };
  } finally {
    servidor.close();
  }
}

const valido = {
  nombre: "Ana Pérez",
  correo: "ana@correo.com",
  mensaje: "Quisiera saber si tienen menú sin TACC.",
};

test("acepta un mensaje válido", async () => {
  const { codigo } = await enviar(valido);
  assert.equal(codigo, 200);
});

test("rechaza el formulario vacío con los tres errores", async () => {
  const { codigo, datos } = await enviar({});
  assert.equal(codigo, 400);
  const campos = datos.errores.map((e) => e.campo).sort();
  assert.deepEqual(campos, ["correo", "mensaje", "nombre"]);
});

test("rechaza un correo inválido como ana@", async () => {
  const { codigo, datos } = await enviar({ ...valido, correo: "ana@" });
  assert.equal(codigo, 400);
  assert.equal(datos.errores[0].campo, "correo");
});

test("rechaza un nombre de 1 caracter y uno de más de 50", async () => {
  assert.equal((await enviar({ ...valido, nombre: "A" })).codigo, 400);
  assert.equal((await enviar({ ...valido, nombre: "A".repeat(51) })).codigo, 400);
});

test("rechaza un mensaje de menos de 10 o más de 500 caracteres", async () => {
  assert.equal((await enviar({ ...valido, mensaje: "Hola" })).codigo, 400);
  assert.equal((await enviar({ ...valido, mensaje: "a".repeat(501) })).codigo, 400);
});

test("no cuenta los espacios de los bordes", async () => {
  const { codigo } = await enviar({ ...valido, nombre: "   A   " });
  assert.equal(codigo, 400);
});

test("acepta nombres con tildes, ñ, apóstrofo y guion", async () => {
  for (const nombre of ["María José", "Ñandú Peña", "O'Connor", "Ana-Laura"]) {
    assert.equal((await enviar({ ...valido, nombre })).codigo, 200, nombre);
  }
});

test("rechaza nombres con números o símbolos", async () => {
  for (const nombre of ["Ana3", "<script>", "Ana@"]) {
    const { codigo, datos } = await enviar({ ...valido, nombre });
    assert.equal(codigo, 400, nombre);
    assert.equal(datos.errores[0].campo, "nombre");
  }
});
