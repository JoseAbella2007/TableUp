import { Router } from "express";
import autenticacionRoutes from "./autenticacion.routes.js";
import mesasRoutes from "./mesas.routes.js";

const router = Router();
router.get("/health", (req, res) => {
    res.status(200).json({
        ok: true
    });
});
router.use("/autenticacion", autenticacionRoutes);
router.use("/mesas", mesasRoutes);

export default router;