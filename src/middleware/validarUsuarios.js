import { body, validationResult } from "express-validator";

export const validarRegistro = [
    body("nombre")
        .notEmpty()
        .withMessage("El nombre es obligatorio")
        .bail()
        .isString()
        .withMessage("El nombre debe ser un texto")
        .bail()
        .trim()
        .isLength({ min: 3, max: 100 })
        .withMessage("El nombre debe tener entre 3 y 100 caracteres"),

    body("correo")
        .notEmpty()
        .withMessage("El correo es obligatorio")
        .isEmail()
        .withMessage("El correo electrónico no tiene un formato válido")
        .normalizeEmail(),

    body("contraseña")
        .notEmpty()
        .withMessage("La contraseña es obligatoria")
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\da-zA-Z]).{8,18}$/)
        .withMessage("La contraseña debe tener entre 8 y 18 caracteres e incluir mayúscula, minúscula, número y carácter especial"),

    (req, res, next) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.status(400).json({
                mensaje: "Faltan campos o existen datos inválidos",
                errores: errores.array().map(error => ({
                    campo: error.path,
                    mensaje: error.msg
                }))
            });
        }

        next();
    }
];

export const validarLogin = [
    body("correo")
        .notEmpty()
        .withMessage("El correo es obligatorio")
        .bail()
        .isEmail()
        .withMessage("El correo no tiene un formato válido"),

    body("contraseña")
        .notEmpty()
        .withMessage("La contraseña es obligatoria"),

    (req, res, next) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.status(400).json({
                mensaje: "Los datos de inicio de sesión son inválidos",
                errores: errores.array().map(error => ({
                    campo: error.path,
                    mensaje: error.msg
                }))
            });
        }

        next();
    }
];