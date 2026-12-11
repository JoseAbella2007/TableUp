import Mensaje from "../models/mensajes.js";

// Guarda un mensaje del formulario de contacto (público).
export const crearMensaje = async (req, res) => {
  try {
    const { nombre, correo, mensaje } = req.body;
    const nuevo = await Mensaje.create({ nombre, correo, mensaje });

    return res.status(201).json({
      mensaje: "Mensaje recibido. Te respondemos a la brevedad",
      id: nuevo._id,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        mensaje: "Faltan campos o existen datos inválidos",
        errores: Object.values(error.errors).map((e) => ({
          campo: e.path,
          mensaje: e.message,
        })),
      });
    }
    console.error("Error en contacto:", error.message);
    return res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};

// Lista los mensajes recibidos, del más nuevo al más viejo (solo administrador).
export const listarMensajes = async (req, res) => {
  try {
    const mensajes = await Mensaje.find().sort({ createdAt: -1 });
    return res.status(200).json(mensajes);
  } catch (error) {
    console.error("Error en contacto:", error.message);
    return res.status(500).json({ mensaje: "Error interno del servidor" });
  }
};
