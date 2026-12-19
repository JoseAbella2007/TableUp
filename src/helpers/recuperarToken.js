import crypto from "crypto";

export const generarTokenRecuperacion = () => {
    const token = crypto.randomBytes(32).toString("hex");

    const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    const expiracion = new Date(Date.now() + 15 * 60 * 1000);

    return {
        token,
        tokenHash,
        expiracion,
    };
};
