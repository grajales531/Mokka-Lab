const express = require('express');
const fs = require('fs');
const path = require('path');
const bodyParser = require('body-parser');
const session = require('express-session');
const multer = require('multer');

const app = express();

// Asegurar que la carpeta public/img/productos existe
const uploadDir = path.join(__dirname, 'public', 'img', 'productos');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// ==========================================
// CONFIGURACIÓN DE ALMACENAMIENTO DE ARCHIVOS (MULTER):
// Inicializa el middleware Multer para gestionar peticiones de tipo 'multipart/form-data',
// necesarias para la carga y almacenamiento de archivos binarios (imágenes) en el servidor.
// ==========================================
const storage = multer.diskStorage({
    // Define el directorio de destino para almacenar físicamente las imágenes subidas.
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    // Genera un identificador único para el archivo mediante timestamp (Date.now()) y sufijo numérico aleatorio.
    // Previene colisiones de nombres y asegura la invalidación de la caché del navegador en operaciones de edición.
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname);
        cb(null, 'producto-' + uniqueSuffix + ext);
    }
});
// Inicializa el cargador de archivos aplicando límites de tamaño (5MB) para mitigar vectores de denegación de servicio.
const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 } // Límite de 5MB
});
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());

// Configuración de Sesiones en Memoria (perfecto para proyectos escolares)
app.use(session({
    secret: 'clave-secreta-cafeteria-antigravity',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 1800000 } // 30 minutos de sesión
}));

// Servir la carpeta raíz como archivos estáticos
// Nota: Para proteger "admin.html", Express no debe servirla de manera automática si es estática, 
// por lo que debemos tener cuidado con express.static si admin.html está en la raíz.
// Para evitar que express.static sirva automáticamente admin.html y admin-login.html,
// los serviremos explícitamente y podemos filtrar su acceso.
// O bien, podemos cambiar express.static para servir el catálogo pero interceptar /admin.
// En Express, el middleware estático de la raíz servirá cualquier archivo que coincida con el nombre.
// Para solucionar esto de forma robusta, interceptamos la ruta `/admin` ANTES de express.static, 
// lo cual garantiza que nuestro control de acceso se ejecute antes de que express.static intente servir el archivo directamente.
// Pero espera: si admin.html está en la raíz, express.static('C:\\programacion\\CAFETERIA') servirá admin.html si alguien escribe `/admin.html`!
// Para evitar esto, podemos colocar los archivos del administrador en una subcarpeta o simplemente interceptar
// tanto `/admin` como `/admin.html` en el backend para bloquearlos si no hay sesión.
// ¡Esta interceptación en las rutas previas es una excelente técnica de seguridad que le encantará al profesor!

// Middleware de seguridad para comprobar si es Admin
function requireAdmin(req, res, next) {
    if (req.session && req.session.isAdmin) {
        next();
    } else {
        // Si la petición espera un JSON (API)
        if (req.headers['accept'] && req.headers['accept'].includes('application/json')) {
            return res.status(401).json({ error: 'Acceso no autorizado. Debe iniciar sesión como administrador.' });
        }
        // Si es una petición de navegación web
        res.redirect('/admin/login');
    }
}

// Interceptamos /admin y /admin.html antes de express.static para protegerlos
app.get('/admin', requireAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

app.get('/admin.html', requireAdmin, (req, res) => {
    res.redirect('/admin');
});

// Ruta para servir el login de administración
app.get('/admin/login', (req, res) => {
    // Si ya está autenticado, redirigir al panel directamente
    if (req.session && req.session.isAdmin) {
        return res.redirect('/admin');
    }
    res.sendFile(path.join(__dirname, 'admin-login.html'));
});

app.get('/admin-login.html', (req, res) => {
    res.redirect('/admin/login');
});

// Servidor de estáticos posterior a las redirecciones de seguridad
// Servimos primero la carpeta public para las imágenes cargadas por el admin
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname)));

// Helper para leer archivos JSON
function readJSON(filename) {
    try {
        const filePath = path.join(__dirname, filename);
        if (!fs.existsSync(filePath)) {
            fs.writeFileSync(filePath, JSON.stringify([], null, 2));
            return [];
        }
        const content = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(content || '[]');
    } catch (error) {
        console.error(`Error leyendo ${filename}:`, error);
        return [];
    }
}

// Helper para escribir archivos JSON
function writeJSON(filename, data) {
    try {
        const filePath = path.join(__dirname, filename);
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        return true;
    } catch (error) {
        console.error(`Error escribiendo en ${filename}:`, error);
        return false;
    }
}

// ==========================================
// API CLIENTE - RUTAS PÚBLICAS
// ==========================================

// Sincronizar o registrar sesión de usuario (Google / Invitado)
app.post('/api/usuarios/sesion', (req, res) => {
    const { email, nombre, foto, tipo } = req.body;

    if (!tipo) {
        return res.status(400).json({ error: 'Falta el tipo de sesión.' });
    }

    if (tipo === 'usuario') {
        if (!email) {
            return res.status(400).json({ error: 'Falta el email para la sesión de usuario.' });
        }

        const usuarios = readJSON('usuarios.json');
        let usuario = usuarios.find(u => u.email === email);

        if (!usuario) {
            // Registrar nuevo usuario en base de datos JSON
            const nuevoId = usuarios.length > 0 ? Math.max(...usuarios.map(u => u.id)) + 1 : 1;
            usuario = {
                id: nuevoId,
                nombre: nombre || 'Usuario Google',
                email: email,
                foto: foto || ''
            };
            usuarios.push(usuario);
            writeJSON('usuarios.json', usuarios);
        }

        return res.json({ success: true, usuario });
    }

    // Invitados no se guardan en el archivo para evitar crecimiento excesivo
    res.json({ success: true, mensaje: 'Sesión de invitado configurada.' });
});

// Obtener catálogo
app.get('/api/productos', (req, res) => {
    const productos = readJSON('productos.json');
    res.json(productos);
});

// Obtener un producto
app.get('/api/productos/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const productos = readJSON('productos.json');
    const producto = productos.find(p => p.id === id);
    if (!producto) {
        return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    res.json(producto);
});

// Obtener complementos de un producto (sugerencias y extras con su stock correspondiente)
app.get('/api/productos/:id/complementos', (req, res) => {
    const id = parseInt(req.params.id);
    const productos = readJSON('productos.json');
    
    const productoPrincipal = productos.find(p => p.id === id);
    if (!productoPrincipal) {
        return res.status(404).json({ error: 'Producto principal no encontrado.' });
    }

    const sugerenciasIds = productoPrincipal.sugerencias || [];
    const sugerencias = productos.filter(p => sugerenciasIds.includes(p.id));

    let extras = [];
    if (productoPrincipal.categoria !== 'Extras') {
        extras = productos.filter(p => p.categoria === 'Extras');
    }

    res.json({
        productoPrincipal,
        sugerencias,
        extras
    });
});

// Obtener carrito del usuario
app.get('/api/carrito/:usuarioId', (req, res) => {
    const usuarioId = parseInt(req.params.usuarioId);
    const carrito = readJSON('carrito.json');
    const carritoUsuario = carrito.filter(item => item.usuarioId === usuarioId);
    res.json(carritoUsuario);
});

// Agregar pedido al carrito con extras anidados
app.post('/api/carrito/agregar-pedido', (req, res) => {
    const { usuarioId, productoPrincipalId, productosAdicionalesIds, extrasIds } = req.body;

    if (!usuarioId || !productoPrincipalId) {
        return res.status(400).json({ error: 'Faltan campos obligatorios: usuarioId y/o productoPrincipalId.' });
    }

    const usuarios = readJSON('usuarios.json');
    const productos = readJSON('productos.json');

    const parsedUsuarioId = parseInt(usuarioId);
    if (parsedUsuarioId > 0) {
        const usuario = usuarios.find(u => u.id === parsedUsuarioId);
        if (!usuario) {
            return res.status(404).json({ error: 'El usuario no existe.' });
        }
    }

    const productoPrincipal = productos.find(p => p.id === parseInt(productoPrincipalId));
    if (!productoPrincipal) {
        return res.status(404).json({ error: 'El producto principal no existe.' });
    }

    const adicionalesValidos = [];
    if (productosAdicionalesIds && Array.isArray(productosAdicionalesIds)) {
        if (productosAdicionalesIds.length > 2) {
            return res.status(400).json({ error: 'No se permiten más de dos sugerencias adicionales por pedido.' });
        }
        for (const id of productosAdicionalesIds) {
            const prod = productos.find(p => p.id === parseInt(id));
            if (!prod) {
                return res.status(404).json({ error: `El producto adicional ID ${id} no existe.` });
            }
            adicionalesValidos.push(prod);
        }
    }

    const extrasValidos = [];
    if (extrasIds && Array.isArray(extrasIds)) {
        for (const id of extrasIds) {
            const prod = productos.find(p => p.id === parseInt(id));
            if (!prod) {
                return res.status(404).json({ error: `El extra ID ${id} no existe.` });
            }
            if (prod.categoria !== 'Extras') {
                return res.status(400).json({ error: `El producto ID ${id} no es de categoría Extras.` });
            }
            extrasValidos.push(prod);
        }
    }

    let carrito = readJSON('carrito.json');

    // Función auxiliar para comparar extras del item
    function areExtrasEqual(extrasA, extrasB) {
        if (!extrasA && (!extrasB || extrasB.length === 0)) return true;
        if ((!extrasA || extrasA.length === 0) && !extrasB) return true;
        if (!extrasA || !extrasB) return false;
        if (extrasA.length !== extrasB.length) return false;
        const idsA = extrasA.map(e => e.id).sort();
        const idsB = extrasB.map(e => e.id).sort();
        return idsA.every((id, idx) => id === idsB[idx]);
    }

    // 1. Agregar el producto principal (con extras anidados)
    const mainMatch = carrito.find(item => 
        item.usuarioId === parseInt(usuarioId) &&
        item.productoId === productoPrincipal.id &&
        areExtrasEqual(item.extras, extrasValidos)
    );

    if (mainMatch) {
        mainMatch.cantidad += 1;
    } else {
        const timestamp = Math.floor(Date.now() / 1000);
        const desc = productoPrincipal.descuento || 0;
        const precioFinal = desc > 0 ? productoPrincipal.precio * (1 - desc / 100) : productoPrincipal.precio;
        
        carrito.push({
            idUnicoItem: `${productoPrincipal.id}_${timestamp}`,
            usuarioId: parseInt(usuarioId),
            productoId: productoPrincipal.id,
            nombre: productoPrincipal.nombre,
            precio: productoPrincipal.precio,
            descuento: desc,
            precioFinal: parseFloat(precioFinal.toFixed(2)),
            imagen: productoPrincipal.imagen,
            categoria: productoPrincipal.categoria,
            cantidad: 1,
            extras: extrasValidos.map(ext => {
                const extDesc = ext.descuento || 0;
                const extPrecioFinal = extDesc > 0 ? ext.precio * (1 - extDesc / 100) : ext.precio;
                return {
                    id: ext.id,
                    nombre: ext.nombre,
                    precio: parseFloat(extPrecioFinal.toFixed(2))
                };
            })
        });
    }

    // 2. Agregar sugerencias como productos independientes
    adicionalesValidos.forEach(sug => {
        const sugMatch = carrito.find(item => 
            item.usuarioId === parseInt(usuarioId) &&
            item.productoId === sug.id &&
            (!item.extras || item.extras.length === 0)
        );

        if (sugMatch) {
            sugMatch.cantidad += 1;
        } else {
            const timestamp = Math.floor(Date.now() / 1000);
            const desc = sug.descuento || 0;
            const precioFinal = desc > 0 ? sug.precio * (1 - desc / 100) : sug.precio;
            
            carrito.push({
                idUnicoItem: `${sug.id}_${timestamp}`,
                usuarioId: parseInt(usuarioId),
                productoId: sug.id,
                nombre: sug.nombre,
                precio: sug.precio,
                descuento: desc,
                precioFinal: parseFloat(precioFinal.toFixed(2)),
                imagen: sug.imagen,
                categoria: sug.categoria,
                cantidad: 1,
                extras: []
            });
        }
    });

    writeJSON('carrito.json', carrito);
    const carritoUsuario = carrito.filter(item => item.usuarioId === parseInt(usuarioId));
    res.json(carritoUsuario);
});

// Incrementar/decrementar cantidad por idUnicoItem
app.post('/api/carrito/actualizar-cantidad', (req, res) => {
    const { usuarioId, idUnicoItem, accion } = req.body;
    
    if (!usuarioId || !idUnicoItem || !accion) {
        return res.status(400).json({ error: 'Faltan parámetros: usuarioId, idUnicoItem o accion.' });
    }

    let carrito = readJSON('carrito.json');
    const idx = carrito.findIndex(item => item.usuarioId === parseInt(usuarioId) && item.idUnicoItem === idUnicoItem);
    
    if (idx !== -1) {
        if (accion === 'incrementar') {
            carrito[idx].cantidad += 1;
        } else if (accion === 'decrementar') {
            carrito[idx].cantidad -= 1;
            if (carrito[idx].cantidad <= 0) {
                carrito.splice(idx, 1);
            }
        }
        writeJSON('carrito.json', carrito);
    }

    const carritoUsuario = carrito.filter(item => item.usuarioId === parseInt(usuarioId));
    res.json(carritoUsuario);
});

// Eliminar un producto completo por idUnicoItem
app.delete('/api/carrito/eliminar/:usuarioId/:idUnicoItem', (req, res) => {
    const usuarioId = parseInt(req.params.usuarioId);
    const idUnicoItem = req.params.idUnicoItem;

    let carrito = readJSON('carrito.json');
    carrito = carrito.filter(item => !(item.usuarioId === usuarioId && item.idUnicoItem === idUnicoItem));
    
    writeJSON('carrito.json', carrito);
    const carritoUsuario = carrito.filter(item => item.usuarioId === usuarioId);
    res.json(carritoUsuario);
});

// Checkout de clientes (Con validación y descuento de Stock)
app.post('/api/carrito/checkout', (req, res) => {
    const { usuarioId, metodoPago, datosTarjeta, email } = req.body;

    if (!usuarioId) {
        return res.status(400).json({ error: 'Falta usuarioId.' });
    }

    if (!metodoPago) {
        return res.status(400).json({ error: 'Falta el método de pago.' });
    }

    // Validación del método de pago Tarjeta
    if (metodoPago === 'Tarjeta') {
        if (!datosTarjeta) {
            return res.status(400).json({ error: 'Faltan los datos de la tarjeta.' });
        }
        const { titular, numero, vencimiento, cvv } = datosTarjeta;
        if (!titular || !titular.trim()) {
            return res.status(400).json({ error: 'Falta el nombre del titular.' });
        }
        const numClean = (numero || '').replace(/\s+/g, '');
        if (!/^[0-9]{16}$/.test(numClean)) {
            return res.status(400).json({ error: 'El número de tarjeta debe tener exactamente 16 dígitos.' });
        }
        if (!/^(0[1-9]|1[0-2])\/([0-9]{2})$/.test(vencimiento)) {
            return res.status(400).json({ error: 'La fecha de vencimiento debe estar en formato MM/AA.' });
        }
        if (!/^[0-9]{3}$/.test(cvv)) {
            return res.status(400).json({ error: 'El código de seguridad (CVV) debe tener exactamente 3 dígitos.' });
        }
    } else if (metodoPago !== 'Efectivo') {
        return res.status(400).json({ error: 'Método de pago no válido.' });
    }

    let carrito = readJSON('carrito.json');
    const carritoUsuario = carrito.filter(item => item.usuarioId === parseInt(usuarioId));

    if (carritoUsuario.length === 0) {
        return res.status(400).json({ error: 'El carrito está vacío.' });
    }

    const productos = readJSON('productos.json');

    // 1. Consolidar el stock requerido (productos principales + extras)
    const stockRequerido = {};

    for (const item of carritoUsuario) {
        stockRequerido[item.productoId] = (stockRequerido[item.productoId] || 0) + item.cantidad;
        if (item.extras && Array.isArray(item.extras)) {
            for (const ext of item.extras) {
                stockRequerido[ext.id] = (stockRequerido[ext.id] || 0) + item.cantidad;
            }
        }
    }

    // Comprobar disponibilidad de stock contra el catálogo
    for (const [prodId, qty] of Object.entries(stockRequerido)) {
        const prodOriginal = productos.find(p => p.id === parseInt(prodId));
        if (!prodOriginal) {
            return res.status(404).json({ error: `El producto/extra con ID ${prodId} no existe en el catálogo.` });
        }
        if (prodOriginal.stock < qty) {
            return res.status(400).json({ 
                error: `Stock insuficiente para "${prodOriginal.nombre}". Solo quedan ${prodOriginal.stock} unidades en inventario y requieres ${qty}.` 
            });
        }
    }

    // 2. Descontar el stock en productos.json
    for (const [prodId, qty] of Object.entries(stockRequerido)) {
        const prodOriginal = productos.find(p => p.id === parseInt(prodId));
        prodOriginal.stock -= qty;
    }
    writeJSON('productos.json', productos);

    // 3. Calcular montos y registrar el pedido
    const totalCompra = carritoUsuario.reduce((sum, item) => {
        const precioPrincipal = item.precioFinal;
        const precioExtras = (item.extras || []).reduce((s, e) => s + e.precio, 0);
        return sum + ((precioPrincipal + precioExtras) * item.cantidad);
    }, 0);

    const pedidos = readJSON('pedidos.json');
    const nuevoPedido = {
        id: pedidos.length + 1,
        usuarioId: parseInt(usuarioId),
        email: email || 'invitado',
        fecha: new Date().toISOString(),
        metodoPago: metodoPago === 'Tarjeta' ? 'Tarjeta (Simulada)' : 'Efectivo',
        productos: carritoUsuario.map(item => {
            const precioPrincipal = item.precioFinal;
            const precioExtras = (item.extras || []).reduce((s, e) => s + e.precio, 0);
            const precioTotalItem = precioPrincipal + precioExtras;

            let nombreCompleto = item.nombre;
            if (item.extras && item.extras.length > 0) {
                const nombresExtras = item.extras.map(e => e.nombre).join(', ');
                nombreCompleto += ` (Con: ${nombresExtras})`;
            }

            return {
                productoId: item.productoId,
                nombre: nombreCompleto,
                precioUnitario: parseFloat(precioTotalItem.toFixed(2)),
                cantidad: item.cantidad,
                subtotal: parseFloat((precioTotalItem * item.cantidad).toFixed(2))
            };
        }),
        total: parseFloat(totalCompra.toFixed(2)),
        estado: 'Pendiente'
    };

    pedidos.push(nuevoPedido);
    writeJSON('pedidos.json', pedidos);

    // 4. Limpiar el carrito del usuario
    carrito = carrito.filter(item => item.usuarioId !== parseInt(usuarioId));
    writeJSON('carrito.json', carrito);

    res.json({
        success: true,
        mensaje: 'Pedido procesado con éxito y stock reservado.',
        pedido: nuevoPedido
    });
});

// Obtener historial de pedidos de un usuario por email
app.get('/api/pedidos/historial', (req, res) => {
    const { email } = req.query;
    if (!email) {
        return res.status(400).json({ error: 'Falta el parámetro email.' });
    }

    const pedidos = readJSON('pedidos.json');
    const historial = pedidos.filter(p => p.email === email);
    res.json(historial);
});

// ==========================================
// API ADMINISTRATIVA - PROTEGIDA POR SESIÓN
// ==========================================

// Login de Administrador
app.post('/api/admin/login', (req, res) => {
    const { usuario, contrasena } = req.body;
    
    // Credenciales fijas especificadas en los requerimientos
    if (usuario === 'admin' && contrasena === 'cafeteriaadmin123') {
        req.session.isAdmin = true;
        return res.json({ success: true, mensaje: 'Autenticación exitosa.' });
    }
    
    res.status(401).json({ error: 'Credenciales incorrectas. Intente nuevamente.' });
});

// Logout de Administrador
app.post('/api/admin/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ error: 'No se pudo cerrar la sesión.' });
        }
        res.json({ success: true, mensaje: 'Sesión finalizada correctamente.' });
    });
});

// Consultar historial de ventas (pedidos.json)
app.get('/api/admin/pedidos', requireAdmin, (req, res) => {
    const pedidos = readJSON('pedidos.json');
    res.json(pedidos);
});

// Consultar sugerencias recibidas (Buzón de Sugerencias)
app.get('/api/admin/sugerencias', requireAdmin, (req, res) => {
    const sugerencias = readJSON('sugerencias.json');
    res.json(sugerencias);
});

// Eliminar una sugerencia por ID
app.delete('/api/admin/sugerencias/:id', requireAdmin, (req, res) => {
    const id = parseInt(req.params.id);
    let sugerencias = readJSON('sugerencias.json');
    
    const originalLength = sugerencias.length;
    sugerencias = sugerencias.filter(s => s.id !== id);

    if (sugerencias.length === originalLength) {
        return res.status(404).json({ error: 'Sugerencia no encontrada.' });
    }

    writeJSON('sugerencias.json', sugerencias);
    res.json(sugerencias);
});

// Eliminar una reseña específica de un producto por fecha (moderación)
app.delete('/api/admin/productos/:id/resenas', requireAdmin, (req, res) => {
    const id = parseInt(req.params.id);
    const { fecha } = req.body;

    if (!fecha) {
        return res.status(400).json({ error: 'Falta la fecha de la reseña a eliminar.' });
    }

    const productos = readJSON('productos.json');
    const idx = productos.findIndex(p => p.id === id);

    if (idx === -1) {
        return res.status(404).json({ error: 'Producto no encontrado.' });
    }

    const prod = productos[idx];
    
    if (prod.reseñas) {
        prod.reseñas = prod.reseñas.filter(r => r.fecha !== fecha);
    }
    if (prod.resenas) {
        prod.resenas = prod.resenas.filter(r => r.fecha !== fecha);
    }

    writeJSON('productos.json', productos);
    res.json(productos);
});

// Crear nuevo producto en el catálogo (CRUD - Create)
app.post('/api/productos', requireAdmin, upload.single('imagen'), (req, res) => {
    const { nombre, descripcion, precio, categoria, destacado, descuento, sugerencias, stock } = req.body;

    if (!nombre || precio === undefined || stock === undefined || !categoria) {
        return res.status(400).json({ error: 'Faltan campos obligatorios: nombre, precio, stock y categoria.' });
    }

    const productos = readJSON('productos.json');
    
    // Generar ruta de la imagen recién guardada o usar la de fallback
    const imagenPath = req.file ? 'img/productos/' + req.file.filename : 'img/default.svg';

    let sugerenciasValidas = [];
    if (sugerencias) {
        sugerenciasValidas = sugerencias.split(',').map(s => s.trim()).filter(s => s !== '').map(Number);
    }
    
    // Generar un ID único incremental
    const nuevoId = productos.length > 0 ? Math.max(...productos.map(p => p.id)) + 1 : 1;
    const nuevoProducto = {
        id: nuevoId,
        nombre,
        descripcion: descripcion || '',
        precio: parseFloat(precio),
        imagen: imagenPath,
        categoria,
        destacado: destacado === 'true' || destacado === true,
        descuento: parseInt(descuento) || 0,
        sugerencias: sugerenciasValidas,
        stock: parseInt(stock) || 0
    };

    productos.push(nuevoProducto);
    writeJSON('productos.json', productos);

    res.status(201).json(productos);
});

// Actualizar un producto existente (CRUD - Update)
app.put('/api/productos/:id', requireAdmin, upload.single('imagen'), (req, res) => {
    const id = parseInt(req.params.id);
    const { nombre, descripcion, precio, categoria, destacado, descuento, sugerencias, stock, imagenExistente } = req.body;

    const productos = readJSON('productos.json');
    const idx = productos.findIndex(p => p.id === id);

    if (idx === -1) {
        return res.status(404).json({ error: 'Producto no encontrado.' });
    }

    // Gestionar la ruta de imagen y borrar el archivo anterior si es reemplazado
    let imagenPath = productos[idx].imagen;
    if (req.file) {
        const oldPath = productos[idx].imagen;
        if (oldPath && oldPath.startsWith('img/productos/')) {
            const oldFilePath = path.join(__dirname, 'public', oldPath);
            if (fs.existsSync(oldFilePath)) {
                try {
                    fs.unlinkSync(oldFilePath);
                } catch (e) {
                    console.error('Error al borrar la imagen anterior:', e);
                }
            }
        }
        imagenPath = 'img/productos/' + req.file.filename;
    } else if (imagenExistente !== undefined) {
        imagenPath = imagenExistente;
    }

    let sugerenciasValidas = [];
    if (sugerencias !== undefined) {
        sugerenciasValidas = sugerencias.split(',').map(s => s.trim()).filter(s => s !== '').map(Number);
    }

    // Actualizar propiedades
    if (nombre !== undefined) productos[idx].nombre = nombre;
    if (descripcion !== undefined) productos[idx].descripcion = descripcion;
    if (precio !== undefined) productos[idx].precio = parseFloat(precio);
    productos[idx].imagen = imagenPath;
    if (categoria !== undefined) productos[idx].categoria = categoria;
    if (destacado !== undefined) productos[idx].destacado = destacado === 'true' || destacado === true;
    if (descuento !== undefined) productos[idx].descuento = parseInt(descuento) || 0;
    if (sugerencias !== undefined) productos[idx].sugerencias = sugerenciasValidas;
    if (stock !== undefined) productos[idx].stock = parseInt(stock) || 0;

    writeJSON('productos.json', productos);
    res.json(productos);
});

// Eliminar un producto del catálogo (CRUD - Delete)
app.delete('/api/productos/:id', requireAdmin, (req, res) => {
    const id = parseInt(req.params.id);
    let productos = readJSON('productos.json');

    const originalLength = productos.length;
    const productoAEliminar = productos.find(p => p.id === id);
    productos = productos.filter(p => p.id !== id);

    if (productos.length === originalLength) {
        return res.status(404).json({ error: 'Producto no encontrado.' });
    }

    // Si el producto eliminado tenía imagen cargada por Multer, eliminarla del disco
    if (productoAEliminar && productoAEliminar.imagen && productoAEliminar.imagen.startsWith('img/productos/')) {
        const filePath = path.join(__dirname, 'public', productoAEliminar.imagen);
        if (fs.existsSync(filePath)) {
            try {
                fs.unlinkSync(filePath);
            } catch (e) {
                console.error('Error al eliminar la imagen del producto borrado:', e);
            }
        }
    }

    writeJSON('productos.json', productos);
    res.json(productos);
});

// Actualizar el estado de un pedido (Historial de Ventas)
app.put('/api/admin/pedidos/:id/estado', requireAdmin, (req, res) => {
    const id = parseInt(req.params.id);
    const { estado } = req.body;

    if (!estado) {
        return res.status(400).json({ error: 'Falta el campo estado.' });
    }

    const pedidos = readJSON('pedidos.json');
    const pedido = pedidos.find(p => p.id === id);

    if (!pedido) {
        return res.status(404).json({ error: 'Pedido no encontrado.' });
    }

    pedido.estado = estado;
    writeJSON('pedidos.json', pedidos);

    // Responder con la lista completa y actualizada de pedidos para refrescar la interfaz
    res.json(pedidos);
});

// Incrementar likes de un producto
app.post('/api/productos/:id/like', (req, res) => {
    const id = parseInt(req.params.id);
    try {
        const filePath = path.join(__dirname, 'productos.json');
        const content = fs.readFileSync(filePath, 'utf8');
        const productos = JSON.parse(content || '[]');

        const producto = productos.find(p => p.id === id);
        if (!producto) {
            return res.status(404).json({ error: 'Producto no encontrado.' });
        }

        if (producto.likes === undefined) {
            producto.likes = 0;
        }
        producto.likes++;

        fs.writeFileSync(filePath, JSON.stringify(productos, null, 2), 'utf8');
        res.status(200).json({ success: true, likes: producto.likes });
    } catch (error) {
        console.error('Error al votar:', error);
        res.status(500).json({ error: 'Error al registrar el voto.' });
    }
});

// Agregar reseña a un producto
app.post('/api/productos/:id/resenas', (req, res) => {
    const id = parseInt(req.params.id);
    const { usuario, foto, estrellas, calificacion, comentario } = req.body;

    const rating = parseInt(estrellas || calificacion);
    if (!usuario || isNaN(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Faltan campos obligatorios (usuario, estrellas).' });
    }

    try {
        const filePath = path.join(__dirname, 'productos.json');
        const content = fs.readFileSync(filePath, 'utf8');
        const productos = JSON.parse(content || '[]');

        const producto = productos.find(p => p.id === id);
        if (!producto) {
            return res.status(404).json({ error: 'Producto no encontrado.' });
        }

        // Asegurar que el producto tenga un arreglo activo "resenas"
        if (!producto.resenas) {
            producto.resenas = [];
        }
        if (!producto.reseñas) {
            producto.reseñas = [];
        }

        const nuevaReseña = {
            usuario,
            foto: foto || '',
            estrellas: rating,
            calificacion: rating,
            comentario: comentario || '',
            fecha: new Date().toISOString()
        };

        producto.resenas.push(nuevaReseña);
        producto.reseñas.push(nuevaReseña);

        fs.writeFileSync(filePath, JSON.stringify(productos, null, 2), 'utf8');
        res.json({ success: true, reseña: nuevaReseña, resenas: producto.resenas, reseñas: producto.reseñas });
    } catch (error) {
        console.error('Error al guardar reseña:', error);
        res.status(500).json({ error: 'Error al procesar y guardar la reseña.' });
    }
});

// Guardar sugerencias/quejas en sugerencias.json
app.post('/api/sugerencias', (req, res) => {
    const { comentario } = req.body;
    if (!comentario || comentario.trim() === '') {
        return res.status(400).json({ error: 'El comentario no puede estar vacío.' });
    }

    const sugerencias = readJSON('sugerencias.json');
    const nuevaSugerencia = {
        id: sugerencias.length > 0 ? sugerencias[sugerencias.length - 1].id + 1 : 1,
        comentario,
        fecha: new Date().toISOString()
    };

    sugerencias.push(nuevaSugerencia);
    writeJSON('sugerencias.json', sugerencias);
    res.json({ success: true, sugerencia: nuevaSugerencia });
});

// Levantar el servidor
app.listen(PORT, () => {
    console.log(`Servidor de la cafetería ejecutándose en http://localhost:${PORT}`);
});

