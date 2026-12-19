export const senaActiva = () => process.env.SENA_ACTIVA === "true";

export const SENA_POR_COMENSAL = Number(process.env.SENA_POR_COMENSAL) || 20000;

export const MINUTOS_PARA_PAGAR = 15;

export const calcularSena = (comensales) => Number(comensales) * SENA_POR_COMENSAL;

export const calcularVencimiento = (desde = new Date()) =>
  new Date(desde.getTime() + MINUTOS_PARA_PAGAR * 60 * 1000);
