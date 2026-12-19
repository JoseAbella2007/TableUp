import { MercadoPagoConfig, Preference, Payment, MerchantOrder } from "mercadopago";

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
      external_reference: reservaId,
      back_urls: {
        success: `${front}/pago/resultado?estado=aprobado&reserva=${reservaId}`,
        pending: `${front}/pago/resultado?estado=pendiente&reserva=${reservaId}`,
        failure: `${front}/pago/resultado?estado=rechazado&reserva=${reservaId}`,
      },
      expires: true,
      expiration_date_from: new Date().toISOString(),
      expiration_date_to: venceEn.toISOString(),
      statement_descriptor: "ONIX RESTO",
    };

    if (esHttps(front)) body.auto_return = "approved";
    if (esHttps(back)) body.notification_url = `${back}/api/pagos/webhook`;

    const preferencia = await new Preference(obtenerCliente()).create({ body });

    const dePrueba = process.env.MP_ACCESS_TOKEN?.startsWith("TEST-");
    return {
      id: preferencia.id,
      link: dePrueba && preferencia.sandbox_init_point ? preferencia.sandbox_init_point : preferencia.init_point,
    };
  },

  async obtenerPago(idPago) {
    return new Payment(obtenerCliente()).get({ id: idPago });
  },

  async buscarPagosDeReserva(reservaId) {
    const resultado = await new Payment(obtenerCliente()).search({
      options: { external_reference: String(reservaId), sort: "date_created", criteria: "desc" },
    });
    return resultado.results ?? [];
  },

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
