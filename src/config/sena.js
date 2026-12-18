// La seña se activa con SENA_ACTIVA=true en el .env.
// Mientras el front no tenga el botón de pago, dejarla en false: si no, las reservas
// quedarían con la seña pendiente y se cancelarían solas a los 15 minutos.
export const senaActiva = () => process.env.SENA_ACTIVA === "true";

// Seña que paga el cliente al reservar, por comensal.
// El monto se define en el .env (SENA_POR_COMENSAL) y lo calcula SIEMPRE el servidor:
// el front nunca manda el monto.
export const SENA_POR_COMENSAL = Number(process.env.SENA_POR_COMENSAL) || 20000;

// Minutos que tiene el cliente para pagar la seña. Si no paga, la reserva se cancela
// y la mesa vuelve a estar disponible.
export const MINUTOS_PARA_PAGAR = 15;

export const calcularSena = (comensales) => Number(comensales) * SENA_POR_COMENSAL;

export const calcularVencimiento = (desde = new Date()) =>
  new Date(desde.getTime() + MINUTOS_PARA_PAGAR * 60 * 1000);
