import express from "express";
import morgan from "morgan";
import cors from "cors";
import { dirname } from "path";
import { fileURLToPath } from "url"; 
import "../database/db.js"
import cookieParser from "cookie-parser";
import {
    manejarRutaNoEncontrada,
    manejarErrores
} from "../middleware/manejarErrores.js";
import router from "../routes/index.routes.js";

class Server {
    constructor() {
        this.app = express();
        this.port = process.env.PORT || 3000;
        this.middlewares();
        this.routes();
        this.errors();
    }

    middlewares() {
        this.app.use(cors({
            origin: process.env.CORS_ORIGINS
                ? process.env.CORS_ORIGINS.split(",").map((o) => o.trim())
                : ["http://localhost:5173"],
            credentials: true,
        }));

        this.app.use(morgan("dev"));
        this.app.use(express.json());
        this.app.use(cookieParser());

        const __dirname = dirname(fileURLToPath(import.meta.url));
        console.info(__dirname + "/../../public");

        this.app.use(express.static(__dirname + "/../../public"));
    }

    routes() {
        this.app.use("/api", router);
        this.app.use(manejarRutaNoEncontrada);
        this.app.use(manejarErrores);
    }

    errors() {
        this.app.use(manejarRutaNoEncontrada);
        this.app.use(manejarErrores);
    }

    listen() {
        this.app.listen(this.port, () => {
            console.info(`Servidor activo en http://localhost:${this.port}`);
        });
    }
}
export default Server;