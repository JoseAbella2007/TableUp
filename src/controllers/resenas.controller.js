import Resena from "../models/resenas.js";
import Reserva from "../models/Reserva.js";

const LIMITE_POR_DEFECTO = 6;

// Una reserva está "cumplida" cuando su fecha y horario (hora de Argentina) ya pasaron.
export const esReservaCumplida = (reserva, ahora = Date.now()) => {
  const momento = new Date(`${reserva.fecha}T${reserva.horario}:00-03:00`).getTime();
  return !Number.isNaN(momento) && momento <= ahora;
};

// Para mostrar en público solo el nombre y la inicial del apellido: "Ana Pérez" → "Ana P."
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

const paginar = (req) => {
  const pagina = req.query.pagina ?? 1;
  const limite = req.query.limite ?? LIMITE_POR_DEFECTO;
  return { pagina, limite, saltar: (pagina - 1) * limite };
};

// ======================================================
// POST /api/resenas (usuario logueado)
// ======================================================
export const crearResena = async (req, res) => {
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
    // Dos pedidos al mismo tiempo: el índice único frena el segundo.
    if (error?.code === 11000) {
      return res.status(409).json({ mensaje: "Ya dejaste una reseña para esta reserva" });
    }
    if (error?.name === "ValidationError") {
      return res.status(400).json({
        mensaje: "Faltan campos o existen datos inválidos",
        errores: Object.values(error.errors).map((e) => ({ campo: e.path, mensaje: e.message })),
      });
    }
    console.error("Error al crear la reseña:", error.message);
    return res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

// ======================================================
// GET /api/resenas (público): solo visibles, de la más nueva a la más vieja, paginadas
// ======================================================
export const listarResenas = async (req, res) => {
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
    console.error("Error al listar reseñas:", error.message);
    return res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

// ======================================================
// GET /api/resenas/resumen (público): promedio, total y cantidad por estrellas
// ======================================================
export const resumenResenas = async (req, res) => {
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
    console.error("Error al calcular el resumen de reseñas:", error.message);
    return res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

// ======================================================
// GET /api/resenas/mias (usuario logueado): ids de las reservas que ya reseñó
// (el front lo usa para saber si muestra "Dejar reseña" en Mis reservas)
// ======================================================
export const misResenas = async (req, res) => {
  try {
    const resenas = await Resena.find({ usuario: req.usuario.id }).select("reserva estrellas");
    return res.status(200).json({ reservasResenadas: resenas.map((r) => String(r.reserva)) });
  } catch (error) {
    console.error("Error al listar mis reseñas:", error.message);
    return res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

// ======================================================
// ADMINISTRADOR
// ======================================================

// GET /api/resenas/admin: todas (visibles y ocultas), de la más nueva a la más vieja
export const listarResenasAdmin = async (req, res) => {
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
    console.error("Error al listar reseñas (admin):", error.message);
    return res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

// PATCH /api/resenas/:id/visibilidad  { "visible": false }
export const cambiarVisibilidad = async (req, res) => {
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
    console.error("Error al cambiar la visibilidad:", error.message);
    return res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

// DELETE /api/resenas/:id
export const eliminarResena = async (req, res) => {
  try {
    const resena = await Resena.findByIdAndDelete(req.params.id);
    if (!resena) {
      return res.status(404).json({ mensaje: "Reseña no encontrada" });
    }
    return res.status(200).json({ mensaje: "Reseña eliminada" });
  } catch (error) {
    console.error("Error al eliminar la reseña:", error.message);
    return res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};
