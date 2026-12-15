import { Router } from "express";
import reservasRouter from "./reservas.routes.js";
import autenticacionRoutes from "./autenticacion.routes.js";
import mesasRoutes from "./mesas.routes.js";
import usuariosRoutes from "./administrar.usuario.routes.js";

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
router.use("/usuarios", usuariosRoutes);

// Rutas de autenticación del equipo.
router.use("/autenticacion", autenticacionRoutes);

// Rutas de mesas (CRUD, solo administrador).
router.use("/mesas", mesasRoutes);

export default router;
