import { Router } from "express";

import reservasRouter from "./reservas.routes.js";
import autenticacionRoutes from "./autenticacion.routes.js";
import mesasRoutes from "./mesas.routes.js";
import contactoRoutes from "./contacto.routes.js";
import adminReservasRoutes from "./adminReservas.routes.js";

const router = Router();

// Ruta para comprobar que la API funciona.
router.get("/health", (req, res) => {
  res.status(200).json({
    ok: true,
  });
});

// Rutas del sistema de reservas.
router.use("/reservas", reservasRouter);

// Rutas de autenticación del equipo.
router.use("/autenticacion", autenticacionRoutes);

// Rutas de mesas (CRUD, solo administrador).
router.use("/mesas", mesasRoutes);

// Mensajes del formulario de contacto.
router.use("/contacto", contactoRoutes);

export default router;
// Rutas de administración de reservas.
// La autenticación y el rol administrador se validan
// dentro de adminReservas.routes.js.
router.use("/admin/reservas", adminReservasRoutes);

export default router;
