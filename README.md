# TableUp · Backend

API REST del sistema de reservas del restaurante **Ónix**: usuarios, reservas, mesas, reseñas, contacto y pago de la seña con Mercado Pago.

## Tecnologías

- Node.js 22 + Express 5 (ES Modules)
- MongoDB Atlas + Mongoose
- JWT para la autenticación, bcrypt para las contraseñas
- express-validator para validar los datos
- Mercado Pago (Checkout Pro) para la seña
- Nodemailer para recuperar la contraseña
- Tests con `node --test`

## Cómo levantarlo

```bash
pnpm install
cp .env.example .env     # y completar los valores
pnpm dev                 # http://localhost:3000
```

Scripts:

| Script | Qué hace |
|---|---|
| `pnpm dev` | Levanta la API con recarga automática (lee el `.env`) |
| `pnpm start` | Levanta la API (producción: las variables las da el hosting) |
| `pnpm test` | Corre los tests |
| `pnpm seed:admin` | Crea el administrador o le cambia la contraseña (usa `ADMIN_PASSWORD`) |
| `pnpm seed:mesas` | Carga las 12 mesas de ejemplo (ventanal, salón y patio) |
| `pnpm seed:resenas` | Carga reseñas de ejemplo |

## Variables de entorno

Están todas en `.env.example`. El `.env` **nunca** se sube al repositorio.

| Variable | Para qué sirve |
|---|---|
| `MONGO_URI` | Conexión a MongoDB Atlas |
| `PORT` | Puerto de la API (por defecto 3000) |
| `JWT_SECRET` | Clave para firmar los tokens |
| `ADMIN_PASSWORD` | Contraseña del administrador para `pnpm seed:admin` |
| `CORS_ORIGINS` | Dominios del front permitidos, separados por coma |
| `EMAIL_USER` / `PASSWORD_USER` | Cuenta que envía los correos de recuperar contraseña |
| `FRONTEND_URL` | URL del front para el enlace de restablecer contraseña |
| `MP_ACCESS_TOKEN` | Access Token de Mercado Pago (de prueba) |
| `MP_WEBHOOK_SECRET` | Opcional: valida la firma del webhook |
| `SENA_ACTIVA` | `true` para cobrar la seña al reservar |
| `SENA_POR_COMENSAL` | Monto de la seña por persona (20000) |
| `FRONT_URL` / `BACK_URL` | URLs del front y del back para volver de Mercado Pago y para el webhook |

## Endpoints

Todas las rutas empiezan con `/api`. 🔓 pública · 👤 usuario logueado · 🛡️ administrador

### Autenticación — `/api/autenticacion`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| POST | `/registro` | 🔓 | Crea una cuenta |
| POST | `/login` | 🔓 | Inicia sesión y devuelve el token |
| POST | `/recuperar-contrasena` | 🔓 | Envía el enlace para restablecer la contraseña |
| POST | `/restablecer-contrasena/:token` | 🔓 | Guarda la contraseña nueva |
| GET | `/perfil` | 👤 | Datos del usuario de la sesión |

### Reservas — `/api/reservas`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/disponibilidad` | 🔓 | Horarios disponibles para una fecha y cantidad de comensales |
| GET | `/mias` | 👤 | Reservas del usuario (con el estado de la seña) |
| POST | `/` | 👤 | Crea una reserva (mesa opcional) |
| PATCH | `/:id/cancelar` | 👤 | Cancela una reserva propia |

### Mesas — `/api/mesas`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/activas` | 🔓 | Mesas activas (para la disponibilidad) |
| GET | `/plano` | 🔓 | Plano del salón con el estado de cada mesa en un turno |
| GET | `/` | 🛡️ | Lista todas las mesas |
| POST | `/` | 🛡️ | Crea una mesa (capacidad de 1 a 12) |
| PUT | `/:id` | 🛡️ | Edita una mesa |
| DELETE | `/:id` | 🛡️ | Elimina una mesa (409 si tiene reservas futuras) |

### Reseñas — `/api/resenas`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/` | 🔓 | Reseñas visibles, paginadas (`?pagina=1&limite=6`) |
| GET | `/resumen` | 🔓 | Promedio, total y cantidad por estrellas |
| GET | `/mias` | 👤 | Reseñas del usuario |
| POST | `/` | 👤 | Crea la reseña de una reserva cumplida |
| GET | `/admin` | 🛡️ | Todas las reseñas |
| PATCH | `/:id/visibilidad` | 🛡️ | Oculta o muestra una reseña |
| DELETE | `/:id` | 🛡️ | Elimina una reseña |

### Pagos (seña) — `/api/pagos`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/config` | 🔓 | Si la seña está activa y el monto por comensal |
| POST | `/preferencia` | 👤 | Crea el pago de la seña y devuelve el link de Mercado Pago |
| GET | `/verificar/:reservaId` | 👤 | Consulta el resultado del pago (estado y mensaje para el cliente) |
| POST | `/webhook` | 🔓 | Aviso de Mercado Pago (solo con el back publicado en https) |

### Contacto — `/api/contacto`
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| POST | `/` | 🔓 | Guarda un mensaje del formulario de contacto |
| GET | `/` | 🛡️ | Lista los mensajes recibidos |

### Administración
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/admin/usuarios` | 🛡️ | Lista usuarios (filtro por nombre y estado, paginado) |
| PUT | `/admin/usuarios/:id` | 🛡️ | Edita un usuario |
| PATCH | `/admin/usuarios/:id/estado` | 🛡️ | Activa o suspende un usuario |
| DELETE | `/admin/usuarios/:id` | 🛡️ | Elimina un usuario |
| GET | `/admin/reservas` | 🛡️ | Lista todas las reservas |
| PUT | `/admin/reservas/:id` | 🛡️ | Edita una reserva |
| DELETE | `/admin/reservas/:id` | 🛡️ | Elimina una reserva |

## Seña con Mercado Pago

1. Con `SENA_ACTIVA=true`, al crear una reserva la seña queda **pendiente** (comensales × `SENA_POR_COMENSAL`).
2. El front pide el link de pago (`POST /api/pagos/preferencia`) y el cliente paga en Mercado Pago.
3. Al volver, el front consulta `GET /api/pagos/verificar/:reservaId`. Con el back publicado, el webhook hace lo mismo.
4. Si no se paga en 15 minutos, la reserva se cancela sola y la mesa queda libre.

Para probar, usar credenciales y tarjetas de prueba de Mercado Pago (titular `APRO` aprobado, `OTHE` rechazado, `CONT` pendiente).

## Equipo

- José Abella: líder técnico y desarrollador
- María del Pilar Molina: Scrum Master y desarrolladora
- Nicolás Brizuela: desarrollador
