import Mensaje from "../models/mensajes.js";

export const crearMensaje = async (req, res, next) => {
  try {
    const { nombre, correo, mensaje } = req.body;
    const nuevo = await Mensaje.create({ nombre, correo, mensaje });

    return res.status(201).json({
      ok: true,
      mensaje: "Mensaje recibido. Te respondemos a la brevedad",
      id: nuevo._id,
    });
  } catch (error) {
    return next(error);
  }
};

export const listarMensajes = async (req, res, next) => {
  try {
    const mensajes = await Mensaje.find().sort({ createdAt: -1 });

    return res.status(200).json({
      ok: true,
      mensajes,
    });
  } catch (error) {
    return next(error);
  }
};