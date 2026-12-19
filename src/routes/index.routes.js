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

router.get("/health", (req, res) => {
  res.status(200).json({
    ok: true,
  });
});

router.use("/reservas", reservasRouter);

router.use("/admin/usuarios", usuariosRoutes);

router.use("/autenticacion", autenticacionRoutes);

router.use("/mesas", mesasRoutes);

router.use("/contacto", contactoRoutes);

router.use("/admin/reservas", adminReservasRoutes);

router.use("/resenas", resenasRoutes);

router.use("/pagos", pagosRoutes);

export default router;
