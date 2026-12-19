import { MercadoPagoConfig, Preference, Payment, MerchantOrder } from "mercadopago";

// Conexión con Mercado Pago (Checkout Pro).
// El Access Token se lee del .env (MP_ACCESS_TOKEN) y nunca va al front ni al repo.
// Se agrupa todo en un objeto para poder reemplazar las funciones en los tests.

let cliente = null;

const obtenerCliente = () => {
  if (!process.env.MP_ACCESS_TOKEN) {
    const error = new Error("Falta configurar MP_ACCESS_TOKEN en el .env del back.");
    error.status = 500;
    throw error;
  }
  if (!cliente) {
    // timeout: si Mercado Pago no responde en 8 segundos, se corta el pedido.
    cliente = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN, options: { timeout: 8000 } });
  }
  return cliente;
};

// Mercado Pago solo acepta "auto_return" y "notification_url" con direcciones https públicas.
const esHttps = (url) => typeof url === "string" && url.startsWith("https://");

export const MENSAJE_SIN_MERCADO_PAGO =
  "No pudimos conectar con Mercado Pago. Intentá de nuevo en unos minutos.";

// Marca los errores de Mercado Pago (caído, lento o rechazo de la API) para responder 502
// con un mensaje claro en vez de "Error interno del servidor".
const conMercadoPago = (funcion) =>
  async function (...argumentos) {
    try {
      return await funcion.apply(this, argumentos);
    } catch (error) {
      if (error.status === 500 && !error.cause) throw error; // falta configurar el token
      const errorMP = new Error(MENSAJE_SIN_MERCADO_PAGO, { cause: error });
      errorMP.mercadoPago = true;
      throw errorMP;
    }
  };

export const mercadoPago = {
  // Crea la preferencia de pago de la seña de una reserva y devuelve { id, link }.
  async crearPreferencia({ reserva, monto, venceEn }) {
    const front = process.env.FRONT_URL || "http://localhost:5173";
    const back = process.env.BACK_URL;
    const reservaId = String(reserva._id);

    const body = {
      items: [
        {
          id: `sena-${reservaId}`,
          title: `Seña de reserva en Ónix · ${reserva.fecha} ${reserva.horario}`,
          description: `Seña para ${reserva.comensales} comensal(es)`,
          quantity: 1,
          unit_price: monto,
          currency_id: "ARS",
        },
      ],
      // Con esto se encuentra el pago de cada reserva (verificación y webhook).
      external_reference: reservaId,
      back_urls: {
        success: `${front}/pago/resultado?estado=aprobado&reserva=${reservaId}`,
        pending: `${front}/pago/resultado?estado=pendiente&reserva=${reservaId}`,
        failure: `${front}/pago/resultado?estado=rechazado&reserva=${reservaId}`,
      },
      // El link de pago deja de funcionar cuando vence la seña.
      expires: true,
      expiration_date_from: new Date().toISOString(),
      expiration_date_to: venceEn.toISOString(),
      statement_descriptor: "ONIX RESTO",
    };

    if (esHttps(front)) body.auto_return = "approved";
    if (esHttps(back)) body.notification_url = `${back}/api/pagos/webhook`;

    const preferencia = await new Preference(obtenerCliente()).create({ body });

    // En modo prueba Mercado Pago devuelve también "sandbox_init_point".
    const dePrueba = process.env.MP_ACCESS_TOKEN?.startsWith("TEST-");
    return {
      id: preferencia.id,
      link: dePrueba && preferencia.sandbox_init_point ? preferencia.sandbox_init_point : preferencia.init_point,
    };
  },

  // Datos de un pago por su id.
  async obtenerPago(idPago) {
    return new Payment(obtenerCliente()).get({ id: idPago });
  },

  // Pagos asociados a una reserva (por external_reference), del más nuevo al más viejo.
  // Ojo: la búsqueda de Mercado Pago puede tardar unos segundos en mostrar un pago nuevo.
  async buscarPagosDeReserva(reservaId) {
    const resultado = await new Payment(obtenerCliente()).search({
      options: { external_reference: String(reservaId), sort: "date_created", criteria: "desc" },
    });
    return resultado.results ?? [];
  },

  // Pagos de la orden de compra de una reserva. La orden se actualiza al instante
  // (sirve para los pagos pendientes, que todavía no aparecen en la búsqueda).
  // Se busca por el id de la orden (merchant_order_id que manda Mercado Pago al volver)
  // o, si no viene, por el id de la preferencia guardado en la reserva.
  async buscarPagosDeOrden({ reservaId, ordenId, preferenciaId }) {
    const ordenes = new MerchantOrder(obtenerCliente());
    let lista = [];
    if (ordenId) {
      lista = [await ordenes.get({ merchantOrderId: ordenId })];
    } else if (preferenciaId) {
      const resultado = await ordenes.search({ options: { preference_id: preferenciaId } });
      lista = resultado.elements ?? [];
    }

    return lista
      .filter((orden) => orden && String(orden.external_reference) === String(reservaId))
      .flatMap((orden) =>
        (orden.payments ?? []).map((pago) => ({ ...pago, external_reference: orden.external_reference }))
      )
      .sort((a, b) => new Date(b.date_created ?? 0) - new Date(a.date_created ?? 0));
  },
};

// Todas las llamadas a Mercado Pago pasan por conMercadoPago.
for (const nombre of ["crearPreferencia", "obtenerPago", "buscarPagosDeReserva", "buscarPagosDeOrden"]) {
  mercadoPago[nombre] = conMercadoPago(mercadoPago[nombre]);
}
