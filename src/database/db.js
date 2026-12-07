import mongoose from "mongoose";
const conectarDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 5000
        });
        console.info("Conexion con MongoDBAtlas exitosa");
    } catch (error) {
        console.error("Error al conectar con MongoDBAtlas");
            if (error.name === "MongoServerError") {
            console.error("Error de autenticación o configuración:", error.message);
        } else if (error.name === "MongooseServerSelectionError") {
            console.error("No se pudo encontrar o alcanzar el servidor MongoDB.");
        } else {
            console.error("Detalle:", error.message);
        }
        process.exit(1);
    }
}
conectarDB()