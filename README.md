 # TableUp · Backend

![Node.js](https://img.shields.io/badge/Node.js-22-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Mongoose](https://img.shields.io/badge/Mongoose-ODM-880000?style=for-the-badge&logo=mongoose&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-Authentication-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![Mercado Pago](https://img.shields.io/badge/Mercado_Pago-Checkout_Pro-009EE3?style=for-the-badge&logo=mercadopago&logoColor=white)
![Nodemailer](https://img.shields.io/badge/Nodemailer-Email-22B573?style=for-the-badge&logo=maildotru&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-Package_Manager-F69220?style=for-the-badge&logo=pnpm&logoColor=white)

API REST del sistema de reservas del restaurante **Ónix**, desarrollada como parte del proyecto TableUp. Permite gestionar usuarios, reservas, mesas, reseñas, contacto y pagos de señas mediante Mercado Pago.

Construida con **Node.js 22**, **Express 5** y **MongoDB Atlas**, cuenta con autenticación JWT, control de acceso por roles, validaciones y manejo centralizado de errores.

## ✨ Características

- **Autenticación de usuarios**: registro, inicio de sesión y recuperación de contraseñas mediante correo electrónico.
- **Autorización por roles**: protección de rutas para usuarios y administradores mediante JWT.
- **Gestión de reservas**: creación, consulta, cancelación y administración de reservas.
- **Disponibilidad de mesas**: consulta de horarios según fecha y cantidad de comensales.
- **Gestión de mesas**: alta, edición, eliminación y visualización del plano del salón.
- **Sistema de reseñas**: publicación de reseñas asociadas a reservas cumplidas, puntuaciones y administración de visibilidad.
- **Formulario de contacto**: recepción y almacenamiento de mensajes enviados desde el frontend.
- **Pagos con Mercado Pago**: integración con Checkout Pro para gestionar las señas de las reservas.
- **Cancelación automática**: las reservas cuya seña no se abona dentro de los 15 minutos se cancelan automáticamente y liberan la mesa.
- **Validaciones y errores**: validación de datos de entrada y manejo centralizado de errores.
- **Seeds de inicialización**: scripts para crear el administrador, cargar mesas y reseñas de ejemplo.

## 🛠️ Stack tecnológico

 
| Categoría | Tecnología |
|---|---|
| Entorno de ejecución | Node.js 22 |
| Framework | Express 5.3 |
| Módulos | ES Modules |
| Base de datos | MongoDB Atlas |
| ODM | Mongoose 9 |
| Autenticación | JSON Web Token (JWT) |
| Seguridad de contraseñas | Bcrypt / Bcryptjs |
| Validaciones | Express Validator |
| Pasarela de pago | Mercado Pago SDK |
| Gestión de imágenes | Cloudinary |
| Subida de archivos | Multer |
| Correos electrónicos | Nodemailer |
| Cookies | Cookie Parser |
| CORS | Cors |
| Registro de peticiones | Morgan |
| Tests | Node.js Test Runner (`node --test`) |
| Gestor de paquetes | pnpm 10.34.5 |


## 📂 Estructura del proyecto

```text
TableUp/
├── index.js
├── package.json
├── pnpm-lock.yaml
├── .env.example
├── public/
└── src/
    ├── config/             # Configuraciones generales
    ├── controllers/        # Lógica de las solicitudes HTTP
    ├── middlewares/        # Autenticación, roles y validaciones
    ├── models/             # Modelos y esquemas de MongoDB
    ├── routes/             # Definición de rutas de la API
    ├── seeds/              # Datos iniciales de la aplicación
    ├── helpers/            # Funciones auxiliares
    ├── services/           # Servicios externos y lógica auxiliar
    └── ...
```

## 🗺️ Endpoints principales

Todas las rutas utilizan el prefijo `/api`.

**Niveles de acceso:**
- 🔓 Pública: no requiere autenticación.
- 👤 Usuario: requiere un usuario autenticado.
- 🛡️ Administrador: requiere permisos de administrador.

### 🔐 Autenticación — `/api/autenticacion`

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| POST | `/registro` | 🔓 | Registra un nuevo usuario. |
| POST | `/login` | 🔓 | Inicia sesión y devuelve el token JWT. |
| POST | `/recuperar-contrasena` | 🔓 | Envía el enlace para recuperar la contraseña. |
| POST | `/restablecer-contrasena/:token` | 🔓 | Guarda la nueva contraseña. |
| GET | `/perfil` | 👤 | Obtiene los datos del usuario autenticado. |

### 📅 Reservas — `/api/reservas`

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/disponibilidad` | 🔓 | Consulta horarios disponibles según fecha y comensales. |
| GET | `/mias` | 👤 | Obtiene las reservas del usuario. |
| POST | `/` | 👤 | Crea una reserva. |
| PATCH | `/:id/cancelar` | 👤 | Cancela una reserva propia. |

### 🪑 Mesas — `/api/mesas`

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/activas` | 🔓 | Obtiene las mesas activas. |
| GET | `/plano` | 🔓 | Consulta el plano del salón y el estado de las mesas. |
| GET | `/` | 🛡️ | Lista todas las mesas. |
| POST | `/` | 🛡️ | Crea una mesa. |
| PUT | `/:id` | 🛡️ | Edita una mesa. |
| DELETE | `/:id` | 🛡️ | Elimina una mesa (409 si tiene reservas futuras). |

### ⭐ Reseñas — `/api/resenas`

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/` | 🔓 | Obtiene reseñas visibles y paginadas. |
| GET | `/resumen` | 🔓 | Obtiene el promedio y la distribución de puntuaciones. |
| GET | `/mias` | 👤 | Obtiene las reseñas del usuario. |
| POST | `/` | 👤 | Crea una reseña de una reserva cumplida. |
| GET | `/admin` | 🛡️ | Obtiene todas las reseñas. |
| PATCH | `/:id/visibilidad` | 🛡️ | Oculta o muestra una reseña. |
| DELETE | `/:id` | 🛡️ | Elimina una reseña. |

### 💳 Pagos y señas — `/api/pagos`

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/config` | 🔓 | Consulta si la seña está activa y su monto por comensal. |
| POST | `/preferencia` | 👤 | Crea una preferencia de pago y devuelve el enlace de Mercado Pago. |
| GET | `/verificar/:reservaId` | 👤 | Consulta el estado del pago de una reserva. |
| POST | `/webhook` | 🔓 | Recibe notificaciones de Mercado Pago. |

### 📩 Contacto — `/api/contacto`

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| POST | `/` | 🔓 | Guarda un mensaje del formulario de contacto. |
| GET | `/` | 🛡️ | Lista los mensajes recibidos. |

### ⚙️ Administración — `/api/admin`

**Usuarios**

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/usuarios` | 🛡️ | Lista usuarios con filtros y paginación. |
| PUT | `/usuarios/:id` | 🛡️ | Edita los datos de un usuario. |
| PATCH | `/usuarios/:id/estado` | 🛡️ | Activa o suspende una cuenta. |
| DELETE | `/usuarios/:id` | 🛡️ | Elimina un usuario. |

**Reservas**

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/reservas` | 🛡️ | Lista todas las reservas. |
| PUT | `/reservas/:id` | 🛡️ | Edita una reserva. |
| DELETE | `/reservas/:id` | 🛡️ | Elimina una reserva. |

## 💰 Funcionamiento de la seña con Mercado Pago

El sistema utiliza **Mercado Pago Checkout Pro** para gestionar el pago de las señas de las reservas.

1. Cuando `SENA_ACTIVA=true`, al crear una reserva se calcula el importe de la seña.
2. La seña queda pendiente de pago.
3. El frontend solicita una preferencia de pago al backend.
4. El cliente es redirigido a Mercado Pago para realizar el pago.
5. Al regresar al sitio, el frontend consulta el estado del pago.
6. El Webhook permite recibir notificaciones de Mercado Pago cuando el backend está publicado mediante HTTPS.
7. Si la seña no se abona dentro de los 15 minutos, la reserva se cancela automáticamente y la mesa queda disponible.

**Cálculo de la seña:**

```text
Cantidad de comensales × SENA_POR_COMENSAL
```

Para realizar pruebas se utilizan credenciales y tarjetas de prueba de Mercado Pago:

- **APRO:** pago aprobado.
- **OTHE:** pago rechazado.
- **CONT:** pago pendiente.

## 🚀 Instalación y ejecución

### Requisitos previos

- Node.js 22.
- pnpm.
- Cuenta de MongoDB Atlas.
- Credenciales de Mercado Pago.
- Cuenta de correo para Nodemailer.

### Pasos

```bash
# 1. Clonar el repositorio
git clone https://github.com/JoseAbella2007/TableUp.git

# 2. Ingresar al proyecto
cd TableUp

# 3. Instalar dependencias
pnpm install

# 4. Crear el archivo de variables de entorno
cp .env.example .env

# 5. Completar las variables de entorno y ejecutar
pnpm dev
```

Por defecto, la API estará disponible en:

http://localhost:3000

## 📜 Scripts disponibles

| Script | Descripción |
|---|---|
| `pnpm dev` | Inicia el servidor en modo desarrollo con recarga automática y variables de `.env`. |
| `pnpm start` | Inicia el servidor en modo producción. |
| `pnpm test` | Ejecuta los tests automatizados. |
| `pnpm seed:admin` | Crea el administrador o actualiza su contraseña. |
| `pnpm seed:mesas` | Carga las 12 mesas de ejemplo. |
| `pnpm seed:resenas` | Carga reseñas de ejemplo. |
| `pnpm migrar:zona-patio` | Ejecuta la migración de la zona patio en las mesas. |


## 🔑 Variables de entorno

Todas las variables se encuentran documentadas en `.env.example`.

| Variable | Descripción |
|---|---|
| `MONGO_URI` | Conexión a MongoDB Atlas. |
| `PORT` | Puerto de la API (por defecto 3000). |
| `JWT_SECRET` | Clave para firmar los tokens JWT. |
| `ADMIN_PASSWORD` | Contraseña del administrador para el seed. |
| `CORS_ORIGINS` | Dominios del frontend permitidos, separados por coma. |
| `EMAIL_USER` | Cuenta de correo utilizada para enviar mensajes. |
| `PASSWORD_USER` | Contraseña de la cuenta de correo. |
| `FRONTEND_URL` | URL del frontend para recuperar contraseñas. |
| `MP_ACCESS_TOKEN` | Access Token de Mercado Pago. |
| `MP_WEBHOOK_SECRET` | Secreto opcional para validar la firma del Webhook. |
| `SENA_ACTIVA` | Activa o desactiva el cobro de señas. |
| `SENA_POR_COMENSAL` | Monto de la seña por persona (por defecto 20000). |
| `FRONT_URL` | URL del frontend para los retornos de Mercado Pago. |
| `BACK_URL` | URL del backend para configurar el Webhook. |

> **Importante:** el archivo `.env` contiene información sensible y nunca debe subirse al repositorio. Se debe utilizar `.env.example` como referencia.

## 🧪 Tests

El proyecto utiliza el ejecutor de pruebas integrado de Node.js.

Para ejecutar las pruebas:

```bash
pnpm test
```

🛡️ Usuario administrador

Para probar las funcionalidades del panel de administración, es necesario crear un usuario administrador.

El backend incluye un comando para generar este usuario:

pnpm seed:admin

Antes de ejecutarlo, asegurarse de haber configurado las variables de entorno necesarias en el archivo .env, especialmente MONGO_URI y ADMIN_PASSWORD.

Una vez creado, se puede iniciar sesión desde el frontend utilizando el correo y la contraseña configurados para el administrador.

El usuario administrador cuenta con permisos para acceder al panel de administración y gestionar usuarios, reservas, mesas y reseñas.

Importante: Las credenciales del administrador se configuran en el backend y no deben publicarse en el repositorio.

## 🛫 Deploy

El backend está desplegado en **Render** y utiliza **MongoDB Atlas** como servicio de base de datos.

**URL de producción:**

https://tableup-backend.onrender.com

## 🔗 Repositorios relacionados

- [TableUp · Backend](https://github.com/JoseAbella2007/TableUp)
- [TableUp · Frontend](https://github.com/JoseAbella2007/TableUp_Frontend)

## Tablero de trello

[![Trello](https://img.shields.io/badge/Trello-Tablero-0052CC?logo=trello&logoColor=white)](https://trello.com/b/BJ9f704B/tableup)
 
## 👥 Equipo de desarrollo

José Abella: ![Líder técnico](https://img.shields.io/badge/L%C3%ADder_T%C3%A9cnico-blue?style=for-the-badge)

María del Pilar Molina: ![Scrum Master](https://img.shields.io/badge/Scrum_Master-blueviolet?style=for-the-badge)

Nicolás Brizuela: ![Desarrollador](https://img.shields.io/badge/Desarrollador-green?style=for-the-badge)

---

**TableUp** · Proyecto final de desarrollo web.

