# Documentación Técnica e Integral del Sistema: Mokka Lab ☕

**Proyecto:** Sistema Web de Cafetería Universitaria  
**Materia/Área:** Desarrollo de Software Multiplataforma  
**Versión:** 2.0 (Refactorizada con Aislamiento Multiusuario y Dashboard Obsidian)  
**Fecha de Documentación:** Julio 2026  

---

## 📋 1. Resumen Ejecutivo y Visión General

**Mokka Lab** es una plataforma web integral diseñada para optimizar los procesos de pedido, venta, preparación y administración de una cafetería de especialidad orientada a entornos universitarios.

El sistema se compone de dos interfaces principales:
1. **Portal del Cliente (Storefront):** Interfaz pública optimizada estilo Apple con diseño adaptativo en modo oscuro (Obsidian Glassmorphism), catálogo dinámico, personalización de platillos, carrito de compras aislado por usuario, checkout con pago simulado o en caja, generación de ticket térmico de 80mm e historial de compras.
2. **Panel de Administración (Backoffice):** Interfaz protegida para administradores y personal de cocina que permite la gestión de inventario en tiempo real, registro/edición de productos con carga de imágenes (Multer), tablero Kanban de cocina con auto-refresco (Polling), moderación de reseñas, lectura del buzón de sugerencias y reportes financieros con gráficos interactivos (**Chart.js**).

---

## 🛠️ 2. Arquitectura del Sistema y Tecnologías

### 2.1 Stack Tecnológico
* **Backend:** Node.js v18+ con Express v4.19.2.
* **Sesiones y Seguridad:** `express-session` (Sesiones en memoria) y middleware `requireAdmin`.
* **Carga de Archivos:** `multer` v2.2.0 (Imágenes de productos en `public/img/productos`).
* **Base de Datos Simulada:** Persistencia basada en archivos JSON estructurados con escritura/lectura síncrona/asíncrona atómica.
* **Frontend:** HTML5 Semántico, Vanilla CSS (Variables CSS, Glassmorphism, animaciones), JavaScript nativo (ES6+ async/await, Fetch API).
* **Librerías / SDKs Externos:**
  * Google Identity Services SDK (`gsi/client`) para inicio de sesión seguro.
  * Chart.js v4 para gráficos de línea y dona en el panel de control.

### 2.2 Estructura de Directorios del Repositorio
```
CAFETERIA/
├── .gitignore              # Filtro de archivos no rastreados (node_modules, logs, carritos)
├── DOCUMENTACION.md        # Documentación técnica completa del sistema
├── package.json            # Dependencias del proyecto y scripts de arranque
├── server.js               # Servidor principal de Express y API REST
├── index.html              # Vista pública del cliente (Storefront)
├── styles.css              # Estilos CSS globales y animaciones del cliente
├── app.js                  # Lógica JavaScript cliente (interacción, carrito, API)
├── admin.html              # Panel de administración e inventario
├── admin.css               # Estilos del panel de administración (Obsidian Amber)
├── admin.js                # Lógica del panel administrativo, gráficos y cocina
├── admin-login.html        # Pantalla de acceso exclusivo para administradores
├── generate_svgs.js        # Generador de assets vectoriales por defecto
├── productos.json          # Catálogo general de productos y complementos
├── pedidos.json            # Base de datos de ventas registradas
├── usuarios.json           # Registro de usuarios de la plataforma
├── carrito.json            # Estado temporal de carritos activos
├── sugerencias.json        # Registro de comentarios del buzón de sugerencias
├── img/                    # Íconos SVG vectoriales por defecto de alimentos
└── public/                 # Archivos estáticos de acceso público
    └── img/
        └── productos/      # Fotografías reales subidas por el administrador
```

---

## 🔌 3. Endpoints de la API REST

### 3.1 Rutas Públicas (Cliente)

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/productos` | Obtiene el catálogo completo de productos. |
| `GET` | `/api/productos/:id` | Obtiene el detalle de un producto por su ID. |
| `GET` | `/api/productos/:id/complementos` | Obtiene sugerencias (cross-selling) y extras permitidos para un producto. |
| `POST` | `/api/usuarios/sesion` | Registra o busca usuarios mediante Google Sign-In y asigna IDs únicos. |
| `GET` | `/api/carrito/:usuarioId` | Consulta los productos en el carrito del usuario (soporta IDs negativos para invitados). |
| `POST` | `/api/carrito/agregar-pedido` | Agrega un producto principal con sus extras y sugerencias al carrito. |
| `POST` | `/api/carrito/actualizar-cantidad` | Incrementa o decrementa la cantidad de un ítem en el carrito. |
| `DELETE` | `/api/carrito/eliminar/:usuarioId/:idUnicoItem` | Elimina un ítem específico del carrito. |
| `POST` | `/api/carrito/checkout` | Procesa la compra, descuenta stock del catálogo y crea el pedido en `pedidos.json`. |
| `GET` | `/api/pedidos/historial?email=...` | Consulta las compras previas realizadas por un correo electrónico. |
| `POST` | `/api/productos/:id/like` | Incrementa el contador de "Me gusta" de un producto. |
| `POST` | `/api/productos/:id/resenas` | Guarda una nueva calificación con estrellas y opinión en el producto. |
| `POST` | `/api/sugerencias` | Guarda un comentario o queja anónima en el buzón de sugerencias. |

### 3.2 Rutas Administrativas (Protegidas por `requireAdmin`)

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `POST` | `/api/admin/login` | Autentica las credenciales administrativas (`admin` / `cafeteriaadmin123`). |
| `POST` | `/api/admin/logout` | Destruye la sesión del servidor Express. |
| `GET` | `/api/admin/pedidos` | Obtiene el historial completo de ventas registradas. |
| `PUT` | `/api/admin/pedidos/:id/estado` | Actualiza el estado de preparación o entrega de un pedido (`Pendiente`, `En preparación`, `Listo para entregar`, `Entregado`). |
| `POST` | `/api/productos` | Registra un nuevo producto en el catálogo (Soporta `multipart/form-data` con Multer). |
| `PUT` | `/api/productos/:id` | Modifica las propiedades o imagen de un producto existente. |
| `DELETE` | `/api/productos/:id` | Elimina un producto del catálogo e inmuniza su imagen en disco. |
| `GET` | `/api/admin/sugerencias` | Obtiene el listado de comentarios recibidos en el buzón. |
| `DELETE` | `/api/admin/sugerencias/:id` | Elimina una sugerencia del buzón por su ID. |
| `DELETE` | `/api/admin/productos/:id/resenas` | Modera y elimina una reseña específica de un producto por su fecha. |

---

## 🎯 4. Matriz de Casos de Uso

```mermaid
graph TD
    subgraph Cliente / Estudiante
        UC01[UC-01: Explorar Catálogo]
        UC02[UC-02: Autenticarse Google / Invitado]
        UC03[UC-03: Personalizar Platillo]
        UC04[UC-04: Gestionar Carrito]
        UC05[UC-05: Realizar Checkout]
        UC06[UC-06: Imprimir Ticket 80mm]
        UC07[UC-07: Ver Historial Compras]
        UC08[UC-08: Calificar y Dejar Reseña]
        UC09[UC-09: Enviar Sugerencia]
    end

    subgraph Administrador / Personal
        UC10[UC-10: Login Administrativo]
        UC11[UC-11: Control de Inventario y Stock]
        UC12[UC-12: CRUD de Productos e Imágenes]
        UC13[UC-13: Ver Gráficos de Ventas Chart.js]
        UC14[UC-14: Cambiar Estado de Pedidos]
        UC15[UC-15: Monitorear Cocina Kanban]
        UC16[UC-16: Gestionar Buzón de Sugerencias]
        UC17[UC-17: Moderar Reseñas]
    end
```

### Detalle de Casos de Uso

#### UC-01: Exploración y Búsqueda del Catálogo
* **Actor:** Cliente / Invitado.
* **Precondición:** Ninguna.
* **Flujo Principal:** El usuario ingresa a la aplicación. Puede filtrar los productos por categoría (*Desayunos, Bebidas, Postres, etc.*), buscar términos en tiempo real desde la barra superior u ordenar la vista por recomendaciones, popularidad de likes o precios.

#### UC-02: Autenticación (Google Sign-In / Invitado)
* **Actor:** Cliente / Invitado.
* **Flujo Principal:** Al ingresar por primera vez, un modal de bienvenida bloquea la vista. El cliente elige entre acceder con su cuenta institucional de Google (sincronizando su perfil y recibiendo un `usuarioId` único en `usuarios.json`) o continuar como "Invitado" (generando un `usuarioId` negativo único e impreservable).

#### UC-03: Personalización de Platillo (Cross-selling & Extras)
* **Actor:** Cliente.
* **Flujo Principal:** Al hacer clic en un producto, se despliega una ventana modal. El cliente puede seleccionar hasta 2 productos recomendados de acompañamiento y personalizar extras permitidos (ej. azúcar extra, crema whipped, jarabe de vainilla) observando el costo estimado en tiempo real.

#### UC-04: Gestión de Carrito Aislado por Usuario
* **Actor:** Cliente.
* **Flujo Principal:** El cliente añade artículos a su pedido. El sistema envía las solicitudes REST utilizando su `usuarioIdActivo`. Los carritos se guardan aislados en `carrito.json`, garantizando que dos usuarios navegando al mismo tiempo jamás vean o modifiquen los productos del otro.

#### UC-05: Checkout y Pago Simulado
* **Actor:** Cliente.
* **Flujo Principal:** El cliente abre el carrito lateral y presiona "Finalizar Compra". Selecciona entre **Tarjeta** (con validación e inserción de datos formateados en vivo) o **Efectivo en Caja**. Al confirmar, el servidor valida el stock disponible en `productos.json`, descuenta las unidades en inventario y registra el pedido en `pedidos.json`.

#### UC-06: Impresión de Ticket de Caja (80mm)
* **Actor:** Cliente.
* **Flujo Principal:** Tras confirmarse la compra, se despliega un comprobante térmico digital diseñado para impresoras de 80mm con desglose de precios, método de pago y folio. El usuario puede imprimir el ticket con `window.print()`.

#### UC-07: Consulta de Historial de Compras
* **Actor:** Cliente Autenticado.
* **Flujo Principal:** El cliente presiona su foto de perfil en el encabezado. El sistema consulta las compras registradas con su correo electrónico en `pedidos.json` y las muestra ordenadas cronológicamente con su estado de preparación actual.

#### UC-08: Emisión de Reseñas
* **Actor:** Cliente.
* **Flujo Principal:** Dentro del modal de personalización del producto, el cliente puede seleccionar de 1 a 5 estrellas y escribir una opinión breve que se almacena inmediatamente en el arreglo `reseñas` del producto.

#### UC-09: Envío de Sugerencias Anónimas
* **Actor:** Cliente / Invitado.
* **Flujo Principal:** Desde el pie de página, el usuario hace clic en "Buzón de Sugerencias", redacta un comentario o queja y presiona "Enviar". El comentario se guarda con fecha en `sugerencias.json`.

---

#### UC-10: Autenticación Administrativa
* **Actor:** Administrador.
* **Flujo Principal:** El usuario accede a `/admin/login`, ingresa las credenciales fijas (`admin` / `cafeteriaadmin123`) y el servidor establece `req.session.isAdmin = true`. Al cerrar sesión, la aplicación destruye la sesión en Express y limpia la clave `usuario_sesion` de `localStorage`.

#### UC-11: Control de Inventario y Stock Rápido
* **Actor:** Administrador.
* **Flujo Principal:** En la pestaña "📋 Inventario", el administrador consulta la lista de productos con alertas visuales para stock bajo (≤ 2 piezas). Puede editar el stock directamente en un campo numérico y guardarlo con un clic sin necesidad de abrir el formulario completo.

#### UC-12: CRUD de Productos e Imágenes (Multer)
* **Actor:** Administrador.
* **Flujo Principal:** En la pestaña "➕ Registrar Producto", el administrador puede crear nuevos ítems o editar existentes. La zona de carga de imágenes admite la función Arrastrar y Soltar (*Drag & Drop*). La imagen se sube mediante `Multer` a `public/img/productos` con un nombre único anti-caché.

#### UC-13: Métricas y Reportes Visuales (Chart.js)
* **Actor:** Administrador.
* **Flujo Principal:** En la pestaña "📊 Historial de Ventas", el administrador consulta el monto recaudado total y los gráficos interactivos de **Ventas en el Tiempo** (líneas de ingresos diarios) y **Categorías más Vendidas** (dona porcentual).

#### UC-14: Gestión de Estado de Pedidos
* **Actor:** Administrador.
* **Flujo Principal:** En la tabla de ventas, los pedidos en efectivo pendientes muestran el botón "Cobrar y Entregar". Al presionarlo, el backend cambia el estado del pedido a `Entregado` y actualiza las métricas financieras sumando los fondos recaudados a la caja.

#### UC-15: Monitoreo de Cocina (Tablero Kanban + Polling)
* **Actor:** Personal de Cocina / Administrador.
* **Flujo Principal:** La pestaña "🍳 Pantalla de Cocina" muestra los pedidos activos en 3 columnas (*Recibido, Preparando, Listo para Entrega*). Mientras la pestaña se encuentra abierta, un temporizador en segundo plano (Polling de 10 segundos) refresca automáticamente la pantalla sin interacción manual para mostrar nuevos pedidos en tiempo real.

#### UC-16: Gestión del Buzón de Sugerencias
* **Actor:** Administrador.
* **Flujo Principal:** En la pestaña "✉️ Sugerencias", el administrador lee las opiniones anónimas recibidas de los estudiantes y puede presionar "Eliminar" para descartar comentarios atendidos.

#### UC-17: Moderación de Reseñas
* **Actor:** Administrador.
* **Flujo Principal:** En la tabla de inventario, el administrador presiona el botón "Reseñas" en la fila de un producto. Se abre un modal flotante que lista todos los comentarios asociados a ese producto, permitiéndole eliminar cualquier reseña ofensiva o inapropiada.

---

## 🗄️ 5. Modelo y Estructura de la Base de Datos (JSON)

### 5.1 Diagrama Entidad-Relación (Lógico)

```mermaid
erDiagram
    USUARIO ||--o{ PEDIDO : realiza
    USUARIO ||--o{ CARRITO : posee
    PRODUCTO ||--o{ CARRITO : contiene
    PRODUCTO ||--o{ RESENA : recibe
    PEDIDO ||--|{ DETALLE_PEDIDO : contiene
    SUGERENCIA

    PRODUCTO {
        int id PK
        string nombre
        string descripcion
        float precio
        string imagen
        string categoria
        boolean destacado
        int descuento
        array sugerencias
        int stock
        array extrasPermitidos
        int likes
    }

    USUARIO {
        int id PK
        string nombre
        string email
        string foto
    }

    PEDIDO {
        int id PK
        int usuarioId FK
        string email
        datetime fecha
        string metodoPago
        float total
        string estado
    }

    CARRITO {
        string idUnicoItem PK
        int usuarioId FK
        int productoId FK
        int cantidad
        array extras
    }

    SUGERENCIA {
        int id PK
        string comentario
        datetime fecha
    }
```

### 5.2 Estructura de Colecciones JSON

#### `productos.json`
```json
[
  {
    "id": 1,
    "nombre": "Capuchino",
    "descripcion": "Café espresso con leche cremosa y espuma suave.",
    "precio": 65,
    "imagen": "https://images.unsplash.com/...",
    "categoria": "Bebidas",
    "destacado": true,
    "descuento": 0,
    "sugerencias": [8, 16, 17],
    "stock": 10,
    "extrasPermitidos": [25, 26, 32],
    "likes": 5,
    "reseñas": [
      {
        "usuario": "Carlos Estudiante",
        "foto": "https://...",
        "estrellas": 5,
        "calificacion": 5,
        "comentario": "Excelente sabor y temperatura.",
        "fecha": "2026-07-14T18:00:00.000Z"
      }
    ]
  }
]
```

#### `pedidos.json`
```json
[
  {
    "id": 1,
    "usuarioId": 1,
    "email": "carlos@universidad.edu.mx",
    "fecha": "2026-07-14T18:30:00.000Z",
    "metodoPago": "Tarjeta (Simulada)",
    "productos": [
      {
        "productoId": 1,
        "nombre": "Capuchino (Con: Crema Whipped)",
        "precioUnitario": 75,
        "cantidad": 1,
        "subtotal": 75
      }
    ],
    "total": 75,
    "estado": "Entregado"
  }
]
```

#### `usuarios.json`
```json
[
  {
    "id": 1,
    "nombre": "Carlos Estudiante",
    "email": "carlos@universidad.edu.mx",
    "foto": "https://lh3.googleusercontent.com/..."
  }
]
```

#### `carrito.json`
```json
[
  {
    "idUnicoItem": "1_1784052400",
    "usuarioId": 1,
    "productoId": 1,
    "nombre": "Capuchino",
    "precio": 65,
    "descuento": 0,
    "precioFinal": 65,
    "imagen": "https://...",
    "categoria": "Bebidas",
    "cantidad": 1,
    "extras": [
      { "id": 25, "nombre": "Crema Whipped", "precio": 10 }
    ]
  }
]
```

#### `sugerencias.json`
```json
[
  {
    "id": 1,
    "comentario": "Excelente servicio, me gustaría ver más opciones veganas.",
    "fecha": "2026-07-14T19:00:00.000Z"
  }
]
```

---

## 📈 6. Resumen de Mejoras Realizadas en el Proyecto

1. **Aislamiento Multiusuario de Carritos:** Eliminación de la constante `USUARIO_ID = 1` fija. Implementación de IDs dinámicos para cuentas de Google y generación de IDs negativos únicos en `localStorage` para usuarios invitados.
2. **Corrección de Seguridad en Logout de Administrador:** Limpieza automática de la clave `usuario_sesion` en `localStorage` al hacer logout para prevenir vistas cacheadas del panel sin autenticación activa.
3. **Buzón de Sugerencias Administrativo:** Creación de endpoints `GET` y `DELETE` para `/api/admin/sugerencias` y diseño del panel de lectura con tarjetas y eliminación en `admin.html`.
4. **Auto-Refresco (Polling) de Cocina:** Implementación de un temporizador de 10 segundos que actualiza las columnas Kanban de cocina automáticamente sin recargar la página.
5. **Moderación de Opiniones:** Implementación de ventana modal en la tabla del inventario para revisar y borrar reseñas inapropiadas en productos.
6. **Gráficos Financieros Interactivos:** Integración de `Chart.js` para visualización de ingresos diarios en el tiempo (gráfico de líneas) y categorías de mayor facturación (gráfico de dona).
7. **Control de Versiones y Git:** Creación de `.gitignore` para ignorar `node_modules` y datos temporales locales, inicialización del repositorio Git y sincronización con GitHub ([github.com/grajales531/Mokka-Lab](https://github.com/grajales531/Mokka-Lab)).

---

## 🚀 7. Guía de Instalación y Ejecución Local

### Requisitos Previos
* Node.js (v18.0.0 o superior).
* Administrador de paquetes `npm`.

### Pasos de Ejecución
1. Clonar o abrir la carpeta del proyecto:
   ```bash
   cd c:\programacion\CAFETERIA
   ```
2. Instalar las dependencias (si es la primera vez):
   ```bash
   npm install
   ```
3. Iniciar el servidor local:
   ```bash
   npm start
   ```
4. Acceder en el navegador:
   * **Cliente:** `http://localhost:3000`
   * **Administración:** `http://localhost:3000/admin` (Credenciales: `admin` / `cafeteriaadmin123`)
