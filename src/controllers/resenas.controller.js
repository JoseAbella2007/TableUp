import Resena from "../models/resenas.js";
import Reserva from "../models/Reserva.js";

const LIMITE_POR_DEFECTO = 6;

// Una reserva está "cumplida" cuando su fecha y horario (hora de Argentina) ya pasaron.
export const esReservaCumplida = (reserva, ahora = Date.now()) => {
  const momento = new Date(`${reserva.fecha}T${reserva.horario}:00-03:00`).getTime();
  return !Number.isNaN(momento) && momento <= ahora;
};

// Para mostrar en público solo el nombre y la inicial del apellido.
export const nombrePublico = (nombre = "") => {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "Comensal";
  if (partes.length === 1) return partes[0];
  return `${partes[0]} ${partes[partes.length - 1][0].toUpperCase()}.`;
};

const formatear = (resena, completo = false) => ({
  _id: resena._id,
  nombre: completo ? resena.usuario?.nombre ?? "Usuario eliminado" : nombrePublico(resena.usuario?.nombre),
  estrellas: resena.estrellas,
  comentario: resena.comentario,
  fecha: resena.createdAt,
  ...(completo && { visible: resena.visible, reserva: resena.reserva, correo: resena.usuario?.correo }),
});

// En Express 5 los valores de req.query siempre llegan como texto: se pasan a número acá.
const paginar = (req) => {
  const pagina = Number(req.query.pagina) || 1;
  const limite = Number(req.query.limite) || LIMITE_POR_DEFECTO;
  return { pagina, limite, saltar: (pagina - 1) * limite };
};

// ======================================================
// POST /api/resenas
// ======================================================
export const crearResena = async (req, res, next) => {
  try {
    const { reserva: reservaId, estrellas, comentario } = req.body;

    const reserva = await Reserva.findById(reservaId);
    if (!reserva) {
      return res.status(404).json({ mensaje: "La reserva no existe" });
    }

    if (String(reserva.usuario) !== String(req.usuario.id)) {
      return res.status(403).json({ mensaje: "Solo podés reseñar tus propias reservas" });
    }

    if (reserva.estado !== "confirmada") {
      return res.status(400).json({ mensaje: "Solo se pueden reseñar reservas confirmadas" });
    }

    if (!esReservaCumplida(reserva)) {
      return res.status(400).json({ mensaje: "Vas a poder dejar tu reseña después de tu visita" });
    }

    const yaExiste = await Resena.exists({ reserva: reserva._id });
    if (yaExiste) {
      return res.status(409).json({ mensaje: "Ya dejaste una reseña para esta reserva" });
    }

    const resena = await Resena.create({
      usuario: req.usuario.id,
      reserva: reserva._id,
      estrellas,
      comentario,
    });

    return res.status(201).json({ mensaje: "¡Gracias por tu reseña!", resena });
  } catch (error) {
    return next(error);
  }
};

// ======================================================
// GET /api/resenas
// ======================================================
export const listarResenas = async (req, res, next) => {
  try {
    const { pagina, limite, saltar } = paginar(req);
    const filtro = { visible: true };

    const [resenas, total] = await Promise.all([
      Resena.find(filtro).sort({ createdAt: -1 }).skip(saltar).limit(limite).populate("usuario", "nombre"),
      Resena.countDocuments(filtro),
    ]);

    return res.status(200).json({
      resenas: resenas.map((r) => formatear(r)),
      pagina,
      limite,
      total,
      totalPaginas: Math.ceil(total / limite),
    });
  } catch (error) {
    return next(error);
  }
};

// ======================================================
// GET /api/resenas/resumen
// ======================================================
export const resumenResenas = async (req, res, next) => {
  try {
    const grupos = await Resena.aggregate([
      { $match: { visible: true } },
      { $group: { _id: "$estrellas", cantidad: { $sum: 1 } } },
    ]);

    const porEstrellas = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let total = 0;
    let suma = 0;

    for (const { _id: estrellas, cantidad } of grupos) {
      porEstrellas[estrellas] = cantidad;
      total += cantidad;
      suma += estrellas * cantidad;
    }

    return res.status(200).json({
      promedio: total ? Math.round((suma / total) * 10) / 10 : 0,
      total,
      porEstrellas,
    });
  } catch (error) {
    return next(error);
  }
};

// ======================================================
// GET /api/resenas/mias
// ======================================================
export const misResenas = async (req, res, next) => {
  try {
    const resenas = await Resena.find({ usuario: req.usuario.id }).select("reserva estrellas");
    return res.status(200).json({
      reservasResenadas: resenas.map((r) => String(r.reserva)),
    });
  } catch (error) {
    return next(error);
  }
};

// ======================================================
// ADMINISTRADOR
// ======================================================

export const listarResenasAdmin = async (req, res, next) => {
  try {
    const { pagina, limite, saltar } = paginar(req);

    const [resenas, total] = await Promise.all([
      Resena.find().sort({ createdAt: -1 }).skip(saltar).limit(limite).populate("usuario", "nombre correo"),
      Resena.countDocuments(),
    ]);

    return res.status(200).json({
      resenas: resenas.map((r) => formatear(r, true)),
      pagina,
      limite,
      total,
      totalPaginas: Math.ceil(total / limite),
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/resenas/:id/visibilidad
export const cambiarVisibilidad = async (req, res, next) => {
  try {
    const resena = await Resena.findByIdAndUpdate(
      req.params.id,
      { visible: req.body.visible },
      { new: true }
    );

    if (!resena) {
      return res.status(404).json({ mensaje: "Reseña no encontrada" });
    }

    return res.status(200).json({
      mensaje: resena.visible ? "Reseña visible" : "Reseña oculta",
      resena,
    });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/resenas/:id
export const eliminarResena = async (req, res, next) => {
  try {
    const resena = await Resena.findByIdAndDelete(req.params.id);

    if (!resena) {
      return res.status(404).json({ mensaje: "Reseña no encontrada" });
    }

    return res.status(200).json({ mensaje: "Reseña eliminada" });
  } catch (error) {
    return next(error);
  }
};

