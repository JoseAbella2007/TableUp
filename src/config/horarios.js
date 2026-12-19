export const TURNOS_POR_DIA = {
  0: ["12:30", "14:00"],
  1: [],
  2: ["20:00", "21:30"],
  3: ["20:00", "21:30"],
  4: ["20:00", "21:30"],
  5: ["20:00", "21:30"],
  6: ["20:00", "21:30"],
};

export const HORARIOS_RESERVA = [...new Set(Object.values(TURNOS_POR_DIA).flat())].sort();

export const diaDeLaSemana = (fecha) => {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay();
};

export const turnosDelDia = (fecha) => TURNOS_POR_DIA[diaDeLaSemana(fecha)] ?? [];

export const esTurnoDelDia = (fecha, horario) => turnosDelDia(fecha).includes(horario);
