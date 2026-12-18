// Traduce el resultado de un pago de Mercado Pago (status y status_detail)
// a un mensaje claro para el cliente. Así el front solo tiene que mostrarlo.

const POR_DETALLE = {
  // Aprobado
  accredited: "¡Listo! Tu seña está paga y tu reserva quedó confirmada.",

  // Pendientes
  pending_contingency: "Estamos procesando tu pago. En unos minutos te confirmamos el resultado.",
  pending_review_manual: "Tu pago está en revisión. En unos minutos te confirmamos el resultado.",
  pending_waiting_payment: "Tu pago todavía no se acreditó. Cuando se acredite, tu seña queda paga.",

  // Rechazados
  cc_rejected_insufficient_amount: "Tu tarjeta no tiene fondos suficientes. Probá con otra tarjeta o medio de pago.",
  cc_rejected_bad_filled_security_code: "El código de seguridad de la tarjeta es incorrecto. Revisalo e intentá de nuevo.",
  cc_rejected_bad_filled_date: "La fecha de vencimiento de la tarjeta es incorrecta. Revisala e intentá de nuevo.",
  cc_rejected_bad_filled_card_number: "El número de la tarjeta es incorrecto. Revisalo e intentá de nuevo.",
  cc_rejected_bad_filled_other: "Algún dato de la tarjeta es incorrecto. Revisalos e intentá de nuevo.",
  cc_rejected_call_for_authorize: "Tu banco tiene que autorizar este pago. Comunicate con ellos o probá con otra tarjeta.",
  cc_rejected_card_disabled: "Tu tarjeta no está activa. Comunicate con tu banco o probá con otra tarjeta.",
  cc_rejected_duplicated_payment: "Ya hiciste un pago por este mismo monto. Si necesitás pagar de nuevo, usá otra tarjeta.",
  cc_rejected_max_attempts: "Llegaste al límite de intentos con esta tarjeta. Probá con otra tarjeta.",
  cc_rejected_invalid_installments: "La tarjeta no acepta esa cantidad de cuotas. Probá en 1 cuota.",
  cc_rejected_high_risk: "El pago fue rechazado por seguridad. Probá con otra tarjeta o medio de pago.",
  cc_rejected_blacklist: "El pago fue rechazado por seguridad. Probá con otra tarjeta o medio de pago.",
};

const POR_ESTADO = {
  approved: POR_DETALLE.accredited,
  pending: "Tu pago está pendiente. Cuando se acredite, tu seña queda paga.",
  in_process: POR_DETALLE.pending_contingency,
  rejected: "El pago fue rechazado. Probá con otra tarjeta o medio de pago.",
  cancelled: "El pago se canceló. Podés intentar de nuevo.",
};

export const mensajeDelPago = (estado, detalle) => {
  if (!estado) return null;
  // Un detalle de "pendiente" no tiene que pisar un rechazo, y viceversa.
  if (detalle && POR_DETALLE[detalle]) {
    const esRechazo = detalle.startsWith("cc_rejected");
    if ((estado === "rejected") === esRechazo) return POR_DETALLE[detalle];
  }
  return POR_ESTADO[estado] ?? null;
};
