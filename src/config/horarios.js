// Turnos de reserva del restaurante, por día de la semana (0 = domingo … 6 = sábado).
// Tienen que coincidir con los horarios que muestra el sitio (front: src/assets/data/restaurante.js):
//   martes a sábado 20:00 a 23:30 · domingo 12:30 a 15:30 · lunes cerrado.
// Si cambia un horario, se cambia solo acá: reservas, panel admin y plano de mesas lo importan.
export const TURNOS_POR_DIA = {
  0: ["12:30", "14:00"], // domingo
  1: [], // lunes: cerrado
  2: ["20:00", "21:30"],
  3: ["20:00", "21:30"],
  4: ["20:00", "21:30"],
  5: ["20:00", "21:30"],
  6: ["20:00", "21:30"], // sábado
};

// Todos los turnos que existen en algún día (sirve para validar el formato del horario).
export const HORARIOS_RESERVA = [...new Set(Object.values(TURNOS_POR_DIA).flat())].sort();

// Día de la semana de una fecha "YYYY-MM-DD" (0 = domingo … 6 = sábado).
// Se calcula en UTC para que no cambie según la zona horaria del servidor.
export const diaDeLaSemana = (fecha) => {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay();
};

// Turnos habilitados para una fecha (un día cerrado devuelve []).
export const turnosDelDia = (fecha) => TURNOS_POR_DIA[diaDeLaSemana(fecha)] ?? [];

// true si el restaurante tiene ese turno ese día.
export const esTurnoDelDia = (fecha, horario) => turnosDelDia(fecha).includes(horario);
