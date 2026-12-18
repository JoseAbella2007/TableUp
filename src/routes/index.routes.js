import { Router } from "express";

import reservasRouter from "./reservas.routes.js";
import autenticacionRoutes from "./autenticacion.routes.js";
import mesasRoutes from "./mesas.routes.js";
import usuariosRoutes from "./administrar.usuario.routes.js";
import contactoRoutes from "./contacto.routes.js";
import adminReservasRoutes from "./adminReservas.routes.js";
import resenasRoutes from "./resenas.routes.js";
import pagosRoutes from "./pagos.routes.js";

const router = Router();

// Ruta para comprobar que la API funciona.
router.get("/health", (req, res) => {
  res.status(200).json({
    ok: true,
  });
});

// Rutas del sistema de reservas.
router.use("/reservas", reservasRouter);

router.use("/admin/usuarios", usuariosRoutes);

// Rutas de autenticación del equipo.
router.use("/autenticacion", autenticacionRoutes);

// Rutas de mesas (CRUD, solo administrador).
router.use("/mesas", mesasRoutes);

// Mensajes del formulario de contacto.
router.use("/contacto", contactoRoutes);

// Rutas de administración de reservas.
// La autenticación y el rol administrador se validan
// dentro de adminReservas.routes.js.
router.use("/admin/reservas", adminReservasRoutes);

// Reseñas de los clientes (públicas para leer; crear con sesión; moderar solo admin).
router.use("/resenas", resenasRoutes);

// Pago de la seña de las reservas con Mercado Pago.
router.use("/pagos", pagosRoutes);

export default router;
