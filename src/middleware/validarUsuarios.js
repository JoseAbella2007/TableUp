import { body, query, validationResult, param } from "express-validator";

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
        .bail()
        .trim()
        .toLowerCase()
        .isEmail()
        .withMessage("El correo electrónico no tiene un formato válido")
        .bail()
        .isLength({ min: 10, max: 50 })
        .withMessage("El correo debe tener entre 10 y 50 caracteres"),

    body("contraseña")
        .notEmpty()
        .withMessage("La contraseña es obligatoria")
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\da-zA-Z]).{8,18}$/)
        .withMessage("La contraseña debe tener entre 8 y 18 caracteres e incluir mayúscula, minúscula, número y carácter especial"),

    (req, res, next) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.status(400).json({
                ok: false,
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
        .trim()
        .toLowerCase()
        .isEmail()
        .withMessage("El correo electrónico no tiene un formato válido"),

    body("contraseña")
        .notEmpty()
        .withMessage("La contraseña es obligatoria"),

    (req, res, next) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.status(400).json({
                ok: false,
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

export const validarListadoUsuarios = [
    query("nombre")
        .optional()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage("El nombre debe tener entre 2 y 100 caracteres"),

    query("estado")
        .optional()
        .isIn(["activo", "suspendido"])
        .withMessage("El estado debe ser activo o suspendido"),

    query("pagina")
        .optional()
        .isInt({ min: 1 })
        .withMessage("La página debe ser un número mayor a 0"),

    query("limite")
        .optional()
        .isInt({ min: 1, max: 50 })
        .withMessage("El límite debe estar entre 1 y 50"),

    (req, res, next) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.status(400).json({
                mensaje: "Los datos del listado son inválidos",
                errores: errores.array().map(error => ({
                    campo: error.path,
                    mensaje: error.msg
                }))
            });
        }

        next();
    }
];

export const validarIdUsuario = [
    param("id")
        .isMongoId()
        .withMessage("El ID del usuario no es válido"),

    (req, res, next) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.status(400).json({
                ok: false,
                mensaje: "El ID del usuario no es válido",
                errores: errores.array().map(error => ({
                    campo: error.path,
                    mensaje: error.msg
                }))
            });
        }

        next();
    }
];

export const validarActualizarUsuario = [
    param("id")
        .isMongoId()
        .withMessage("El ID del usuario no es válido"),

    body("nombre")
        .notEmpty()
        .withMessage("El nombre es obligatorio")
        .bail()
        .trim()
        .isLength({ min: 3, max: 100 })
        .withMessage("El nombre debe tener entre 3 y 100 caracteres"),

    body("correo")
        .notEmpty()
        .withMessage("El correo es obligatorio")
        .bail()
        .trim()
        .toLowerCase()
        .isEmail()
        .withMessage("El correo electrónico no tiene un formato válido")
        .bail()
        .isLength({ min: 10, max: 50 })
        .withMessage("El correo debe tener entre 10 y 50 caracteres"),

    body("rol")
        .notEmpty()
        .withMessage("El rol es obligatorio")
        .bail()
        .isIn(["usuario", "administrador"])
        .withMessage("El rol debe ser usuario o administrador"),

    (req, res, next) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.status(400).json({
                ok: false,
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

export const validarRestablecimiento = [
    param("token")
        .notEmpty()
        .withMessage("El token de recuperación es obligatorio"),

    body("contraseña")
        .notEmpty()
        .withMessage("La contraseña es obligatoria")
        .bail()
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\da-zA-Z]).{8,18}$/)
        .withMessage(
            "La contraseña debe tener entre 8 y 18 caracteres e incluir mayúscula, minúscula, número y carácter especial"
        ),

    (req, res, next) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.status(400).json({
                ok: false,
                mensaje: "La nueva contraseña es inválida",
                errores: errores.array().map(error => ({
                    campo: error.path,
                    mensaje: error.msg
                }))
            });
        }

        next();
    }
];

// POST /api/auth/recuperar-contrasena: el correo es obligatorio y tiene que tener formato válido.
export const validarRecuperacion = [
    body("correo")
        .notEmpty()
        .withMessage("El correo es obligatorio")
        .bail()
        .isString()
        .withMessage("El correo electrónico no tiene un formato válido")
        .bail()
        .trim()
        .toLowerCase()
        .isEmail()
        .withMessage("El correo electrónico no tiene un formato válido"),

    (req, res, next) => {
        const errores = validationResult(req);

        if (!errores.isEmpty()) {
            return res.status(400).json({
                ok: false,
                mensaje: "El correo para recuperar la contraseña es inválido",
                errores: errores.array().map(error => ({
                    campo: error.path,
                    mensaje: error.msg
                }))
            });
        }

        next();
    }
];
