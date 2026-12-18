import crypto from "crypto";

export const generarTokenRecuperacion = () => {
    // Genera un token aleatorio seguro
    const token = crypto.randomBytes(32).toString("hex");

    // Genera el hash que guardaremos en MongoDB
    const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    // El token vence en 15 minutos
    const expiracion = new Date(Date.now() + 15 * 60 * 1000);

    return {
        token,
        tokenHash,
        expiracion,
    };
};
