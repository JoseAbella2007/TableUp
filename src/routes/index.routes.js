
import { Router } from "express";
import reservasRouter from "./reservas.routes.js";
import autenticacionRoutes from "./autenticacion.routes.js";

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

export default router;
