// Seguridad: Redirección si no es admin en el frontend
(function() {
    const userSession = JSON.parse(localStorage.getItem('usuario_sesion') || '{}');
    if (!userSession || userSession.rol !== 'admin') {
        window.location.replace('/');
    }
})();

// Estado del Administrador
let productos = [];
let pedidos = [];
let editMode = false;
let filtroCategoria = 'Todos';
let queryBusqueda = '';
let selectedFile = null;
let currentImagePath = "";
let kitchenPollingInterval = null;
let salesTimeChart = null;
let categorySalesChart = null;

// Función para obtener la imagen SVG por defecto de un producto según su nombre
function obtenerImagenDefecto(nombre) {
    const normalizado = nombre.toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // Eliminar acentos
        .replace(/[^a-z0-9]/g, ""); // Dejar solo letras/números
    
    if (normalizado.includes("hotcakes") || normalizado.includes("hotcake")) return "img/hotcakes.svg";
    if (normalizado.includes("chilaquiles")) return "img/chilaquiles.svg";
    if (normalizado.includes("sandwich")) return "img/sandwich.svg";
    if (normalizado.includes("hamburguesa")) return "img/hamburguesa.svg";
    if (normalizado.includes("cheesecake")) return "img/cheesecake.svg";
    if (normalizado.includes("crepa")) return "img/crepa.svg";
    if (normalizado.includes("tacosdorados")) return "img/tacosdorados.svg";
    if (normalizado.includes("tacos")) return "img/tacos.svg";
    if (normalizado.includes("omelette")) return "img/omelette.svg";
    if (normalizado.includes("ensalada")) return "img/ensalada.svg";
    if (normalizado.includes("helado")) return "img/helado.svg";
    if (normalizado.includes("tarta")) return "img/tarta.svg";
    if (normalizado.includes("galleta")) return "img/galleta.svg";
    if (normalizado.includes("muffin")) return "img/muffin.svg";
    if (normalizado.includes("brownie")) return "img/brownie.svg";
    if (normalizado.includes("chocolate")) return "img/chocolate.svg";
    if (normalizado.includes("jugo")) return "img/jugo.svg";
    if (normalizado.includes("limonada")) return "img/limonada.svg";
    if (normalizado.includes("chai")) return "img/chai.svg";
    if (normalizado.includes("latte")) return "img/latte.svg";
    if (normalizado.includes("americano")) return "img/americano.svg";
    if (normalizado.includes("capuchino")) return "img/capuchino.svg";
    
    return "img/americano.svg"; // Fallback general
}

// Elementos del DOM
const menuButtons = document.querySelectorAll('.menu-item');
const tabs = document.querySelectorAll('.dashboard-tab');
const inventoryTableBody = document.querySelector('#inventoryTable tbody');
const salesTableBody = document.querySelector('#salesTable tbody');
const btnLogout = document.getElementById('btnLogout');

// Elementos de Estadísticas
const totalOrdersCount = document.getElementById('totalOrdersCount');
const totalEarningsVal = document.getElementById('totalEarningsVal');

// Elementos del Formulario CRUD
const productForm = document.getElementById('productForm');
const btnTabCrud = document.getElementById('btnTabCrud');
const crudFormTitle = document.getElementById('crudFormTitle');
const crudFormSubtitle = document.getElementById('crudFormSubtitle');
const editProductId = document.getElementById('editProductId');
const prodNombre = document.getElementById('prodNombre');
const prodCategoria = document.getElementById('prodCategoria');
const prodPrecio = document.getElementById('prodPrecio');
const prodStock = document.getElementById('prodStock');
const prodDescuento = document.getElementById('prodDescuento');
const imageDropZone = document.getElementById('imageDropZone');
const prodImagenFile = document.getElementById('prodImagenFile');
const dropZoneContent = document.getElementById('dropZoneContent');
const thumbnailPreview = document.getElementById('thumbnailPreview');
const previewImg = document.getElementById('previewImg');
const btnRemovePreview = document.getElementById('btnRemovePreview');
const fileInfo = document.getElementById('fileInfo');
const prodSugerencias = document.getElementById('prodSugerencias');
const prodDescripcion = document.getElementById('prodDescripcion');
const btnCancelEdit = document.getElementById('btnCancelEdit');

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
    inicializarNavegacion();
    cargarInventario();
    cargarVentas();
    inicializarDragAndDrop();

    // Eventos del buscador e inventario
    const inventorySearch = document.getElementById('inventorySearch');
    const inventoryFilters = document.getElementById('inventoryFilters');

    inventorySearch.addEventListener('input', (e) => {
        queryBusqueda = e.target.value.trim();
        renderizarInventario();
    });

    inventoryFilters.addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-btn')) {
            inventoryFilters.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
            e.target.classList.add('active');
            filtroCategoria = e.target.getAttribute('data-category');
            renderizarInventario();
        }
    });

    // Eventos generales
    btnLogout.addEventListener('click', cerrarSesion);
    productForm.addEventListener('submit', guardarProducto);
    btnCancelEdit.addEventListener('click', cancelarEdicion);
});

// Navegación entre pestañas del Dashboard
function inicializarNavegacion() {
    menuButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');
            
            menuButtons.forEach(b => b.classList.remove('active'));
            tabs.forEach(t => t.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(targetTab).classList.add('active');

            // Control de Polling de Cocina
            if (targetTab === 'tab-cocina') {
                cargarPedidosCocina();
                if (!kitchenPollingInterval) {
                    kitchenPollingInterval = setInterval(cargarPedidosCocina, 10000); // Polling cada 10 seg
                }
            } else {
                if (kitchenPollingInterval) {
                    clearInterval(kitchenPollingInterval);
                    kitchenPollingInterval = null;
                }
            }

            // Recargar datos si es necesario
            if (targetTab === 'tab-inventario') {
                cargarInventario();
            } else if (targetTab === 'tab-ventas') {
                cargarVentas();
            } else if (targetTab === 'tab-sugerencias') {
                cargarSugerencias();
            }
        });
    });
}

// Cargar la lista de productos para inventario
async function cargarInventario() {
    try {
        const response = await fetch('/api/productos');
        if (!response.ok) throw new Error('Error al cargar catálogo');
        productos = await response.json();
        renderizarInventario();
    } catch (error) {
        console.error(error);
        mostrarToast('Error al cargar inventario.', 'error');
    }
}

// Renderizar la tabla de inventario
function renderizarInventario() {
    inventoryTableBody.innerHTML = '';
    
    // Filtrar productos por búsqueda y categoría
    const productosFiltrados = productos.filter(prod => {
        const coincideCategoria = (filtroCategoria === 'Todos' || prod.categoria === filtroCategoria);
        const coincideBusqueda = prod.nombre.toLowerCase().includes(queryBusqueda.toLowerCase()) || 
                                 prod.id.toString() === queryBusqueda;
        return coincideCategoria && coincideBusqueda;
    });

    if (productos.length === 0) {
        inventoryTableBody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; color: var(--text-secondary); padding: 40px;">
                    No hay productos registrados en el catálogo.
                </td>
            </tr>
        `;
        return;
    }

    if (productosFiltrados.length === 0) {
        inventoryTableBody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; color: var(--text-secondary); padding: 40px;">
                    No se encontraron productos que coincidan con la búsqueda o categoría seleccionada.
                </td>
            </tr>
        `;
        return;
    }

    productosFiltrados.forEach(prod => {
        const row = document.createElement('tr');
        const warningClass = prod.stock <= 2 ? 'warning' : '';

        row.innerHTML = `
            <td><strong>#${prod.id}</strong></td>
            <td><img class="table-img" src="${prod.imagen}" alt="${prod.nombre}" onerror="this.onerror=null; this.src='img/default.svg';"></td>
            <td><strong>${prod.nombre}</strong></td>
            <td><span class="order-status-badge">${prod.categoria}</span></td>
            <td>$${prod.precio.toFixed(2)}</td>
            <td>${prod.descuento > 0 ? `<span style="color:var(--danger); font-weight:bold;">${prod.descuento}% OFF</span>` : 'Sin dcto.'}</td>
            <td>
                <div class="quick-stock-form">
                    <span class="stock-badge ${warningClass}">${prod.stock}</span>
                    <input type="number" class="stock-input" id="stock-input-${prod.id}" value="${prod.stock}" min="0">
                    <button class="btn-update-stock" onclick="actualizarStockRapido(${prod.id})" title="Actualizar Stock">✓</button>
                </div>
            </td>
            <td><strong>${prod.likes || 0}</strong></td>
            <td>
                <div class="actions-cell">
                    <button class="btn-edit" onclick="iniciarEdicion(${prod.id})">Editar</button>
                    <button class="btn-edit" style="background:#4a372c;" onclick="abrirModeracionResenas(${prod.id})">Reseñas</button>
                    <button class="btn-delete" onclick="eliminarProducto(${prod.id})">Eliminar</button>
                </div>
            </td>
        `;
        inventoryTableBody.appendChild(row);
    });
}

// Actualizar el stock rápidamente desde la tabla de inventario
async function actualizarStockRapido(id) {
    const stockInput = document.getElementById(`stock-input-${id}`);
    const nuevoStock = parseInt(stockInput.value);

    if (isNaN(nuevoStock) || nuevoStock < 0) {
        mostrarToast('Por favor, ingresa un número de stock válido.', 'error');
        return;
    }

    try {
        const response = await fetch(`/api/productos/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stock: nuevoStock })
        });

        if (!response.ok) throw new Error('Error al actualizar stock');
        productos = await response.json();
        renderizarInventario();
        mostrarToast('Stock actualizado correctamente.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast('Error al actualizar stock.', 'error');
    }
}

// Cargar pedidos y estadísticas de ventas
async function cargarVentas() {
    try {
        const response = await fetch('/api/admin/pedidos');
        if (!response.ok) {
            if (response.status === 401) {
                window.location.href = '/admin/login';
                return;
            }
            throw new Error('Error al obtener ventas');
        }
        pedidos = await response.json();
        renderizarVentas();
    } catch (error) {
        console.error(error);
        mostrarToast('Error al obtener historial de ventas.', 'error');
    }
}

// Renderizar la tabla de historial de ventas y totalizadores
function renderizarVentas() {
    salesTableBody.innerHTML = '';
    
    // ==========================================
    // CÁLCULO DE RECAUDACIÓN TOTAL (MÉTRICA FINANCIERA):
    // Aplica reducción sobre el arreglo de pedidos acumulando el total únicamente
    // si el método de pago es Tarjeta (ya ingresado electrónicamente al sistema)
    // o si es Efectivo y el estado es 'Entregado' (ingreso físico en caja confirmado).
    // Previene la inclusión de saldos pendientes en efectivo en los informes contables.
    // ==========================================
    const totalPedidos = pedidos.length;
    const totalRecaudado = pedidos.reduce((sum, p) => {
        const esTarjeta = p.metodoPago && p.metodoPago.includes('Tarjeta');
        const esEfectivoEntregado = (!p.metodoPago || !p.metodoPago.includes('Tarjeta')) && p.estado === 'Entregado';
        if (esTarjeta || esEfectivoEntregado) {
            return sum + p.total;
        }
        return sum;
    }, 0);

    totalOrdersCount.textContent = totalPedidos;
    totalEarningsVal.textContent = `$${totalRecaudado.toFixed(2)}`;
    
    // Dibujar gráficos interactivos Chart.js
    renderizarGraficosVentas();

    if (pedidos.length === 0) {
        salesTableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 40px;">
                    Aún no se han registrado compras.
                </td>
            </tr>
        `;
        return;
    }

    // ==========================================
    // ORDEN CRONOLÓGICO INVERSO (OPTIMIZACIÓN DE EXPERIENCIA DE USUARIO):
    // Clona el arreglo 'pedidos' mediante el operador de propagación y aplica .reverse()
    // para priorizar los pedidos más recientes en la parte superior de la tabla
    // sin alterar la estructura original de datos ni los identificadores.
    // ==========================================
    const pedidosInvertidos = [...pedidos].reverse();

    pedidosInvertidos.forEach(ped => {
        const row = document.createElement('tr');
        row.className = 'fade-in-row'; // Añade la clase que activa la animación fade-in premium del CSS
        
        // Formatear lista de productos del pedido
        let itemsListHtml = '<ul class="order-items-list">';
        ped.productos.forEach(item => {
            itemsListHtml += `<li>${item.nombre} x${item.cantidad} - <strong>$${item.subtotal.toFixed(2)}</strong></li>`;
        });
        itemsListHtml += '</ul>';

        // Formatear Fecha
        const fechaObj = new Date(ped.fecha);
        const fechaFormateada = fechaObj.toLocaleString('es-MX', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        // Formatear método de pago
        let paymentLabel = '';
        const metodo = ped.metodoPago || 'Efectivo';
        if (metodo.includes('Tarjeta')) {
            paymentLabel = `<span class="payment-badge card">💳 Tarjeta (Pagado)</span>`;
        } else {
            paymentLabel = `<span class="payment-badge cash">💵 Efectivo (Cobrar)</span>`;
        }

        // Definir botón de acción condicional para pedidos pendientes
        let actionButtonMarkup = '';
        if (ped.estado === 'Pendiente') {
            if (metodo.includes('Tarjeta')) {
                actionButtonMarkup = `<button class="btn-entregar" onclick="entregarPedido(event, ${ped.id})" title="Marcar como Entregado">Entregar ✓</button>`;
            } else {
                actionButtonMarkup = `<button class="btn-entregar" onclick="entregarPedido(event, ${ped.id})" title="Cobrar y entregar pedido">Cobrar y Entregar</button>`;
            }
        }

        row.innerHTML = `
            <td><strong>#${ped.id}</strong></td>
            <td>${fechaFormateada}</td>
            <td>${itemsListHtml}</td>
            <td><strong style="color:var(--primary); font-size:15px;">$${ped.total.toFixed(2)}</strong></td>
            <td>${paymentLabel}</td>
            <td>
                ${ped.estado === 'Pendiente' ? `
                    <div style="display:flex; align-items:center; gap:8px;">
                        <span class="order-status-badge" style="background-color:rgba(255, 159, 10, 0.1); color:#ff9f0a;">${ped.estado}</span>
                        ${actionButtonMarkup}
                    </div>
                ` : `
                    <span class="order-status-badge" style="background-color:rgba(48, 209, 88, 0.1); color:var(--success); opacity:0.85;">${ped.estado}</span>
                `}
            </td>
        `;
        salesTableBody.appendChild(row);
    });
}

// Marcar un pedido como Entregado
async function entregarPedido(event, id) {
    let btn = null;
    if (event) {
        // ==========================================
        // CONTROL DE CONCURRENCIA (PREVENCIÓN DE SOLICITUDES DUPLICADAS):
        // Captura el elemento botón disparador, deshabilita su interacción (disabled = true)
        // y modifica el texto visual a 'Procesando...' de forma síncrona inmediata.
        // Previene la emisión de peticiones HTTP concurrentes duplicadas hacia el backend.
        // ==========================================
        btn = event.currentTarget || event.target;
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Procesando...';
        }
    }

    try {
        const response = await fetch(`/api/admin/pedidos/${id}/estado`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado: 'Entregado' })
        });

        if (!response.ok) throw new Error('Error al actualizar el estado del pedido');
        
        pedidos = await response.json();
        renderizarVentas();
        mostrarToast('Pedido cobrado y entregado con éxito.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast('Error al actualizar el pedido.', 'error');
        // Si hay error en la petición, rehabilitamos el botón para permitir reintentar
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Cobrar y Entregar';
        }
    }
}


// Guardar producto nuevo o editar existente (CRUD - Create & Update)
async function guardarProducto(e) {
    e.preventDefault();

    const nombre = prodNombre.value;
    const precio = parseFloat(prodPrecio.value);
    const stock = parseInt(prodStock.value);
    const categoria = prodCategoria.value;
    const descuento = parseInt(prodDescuento.value) || 0;
    const descripcion = prodDescripcion.value;
    const destacado = false;
    
    // Sugerencias (ids separados por coma)
    const sugerenciasStr = prodSugerencias.value.trim();

    const formData = new FormData();
    formData.append('nombre', nombre);
    formData.append('precio', precio);
    formData.append('stock', stock);
    formData.append('categoria', categoria);
    formData.append('descuento', descuento);
    formData.append('descripcion', descripcion);
    formData.append('destacado', destacado);
    formData.append('sugerencias', sugerenciasStr);

    if (selectedFile) {
        formData.append('imagen', selectedFile);
    } else if (editMode && currentImagePath) {
        formData.append('imagenExistente', currentImagePath);
    } else {
        formData.append('imagenExistente', 'img/default.svg');
    }

    try {
        let response;
        if (editMode) {
            // Modo Edición: PUT
            const id = editProductId.value;
            response = await fetch(`/api/productos/${id}`, {
                method: 'PUT',
                body: formData
            });
        } else {
            // Modo Registro: POST
            response = await fetch('/api/productos', {
                method: 'POST',
                body: formData
            });
        }

        if (!response.ok) throw new Error('Error al procesar el producto');
        
        productos = await response.json();
        cancelarEdicion(); // Limpia y restablece el form
        
        // Cambiar a la pestaña de Inventario
        document.querySelector('.menu-item[data-tab="tab-inventario"]').click();
        
        mostrarToast(editMode ? 'Producto actualizado con éxito.' : 'Producto registrado con éxito.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast('Error al guardar el producto.', 'error');
    }
}

// Cargar producto al formulario para editar (CRUD - Iniciar Edición)
function iniciarEdicion(id) {
    const prod = productos.find(p => p.id === id);
    if (!prod) return;

    editMode = true;
    crudFormTitle.textContent = `📝 Editar Producto #${prod.id}`;
    crudFormSubtitle.textContent = `Modifica las propiedades de ${prod.nombre} y presiona guardar.`;

    editProductId.value = prod.id;
    prodNombre.value = prod.nombre;
    prodPrecio.value = prod.precio;
    prodStock.value = prod.stock;
    prodCategoria.value = prod.categoria;
    prodDescuento.value = prod.descuento || 0;
    
    // Configurar imagen existente
    currentImagePath = prod.imagen;
    selectedFile = null;
    if (prod.imagen) {
        previewImg.src = prod.imagen;
        thumbnailPreview.style.display = 'flex';
        dropZoneContent.style.display = 'none';
        fileInfo.textContent = 'Imagen cargada';
    } else {
        limpiarPrevisualización();
    }
    
    prodSugerencias.value = prod.sugerencias ? prod.sugerencias.join(', ') : '';
    prodDescripcion.value = prod.descripcion || '';

    btnCancelEdit.style.display = 'inline-block';
    
    // Cambiar a pestaña CRUD
    btnTabCrud.click();
}

// Cancelar el estado de edición y limpiar formulario
function cancelarEdicion() {
    editMode = false;
    crudFormTitle.textContent = '➕ Registrar Nuevo Producto';
    crudFormSubtitle.textContent = 'Ingresa los detalles para agregar un producto al catálogo de Mokka Lab.';
    
    editProductId.value = '';
    productForm.reset();
    limpiarPrevisualización();
    
    btnCancelEdit.style.display = 'none';
}

// Eliminar un producto del catálogo (CRUD - Delete)
async function eliminarProducto(id) {
    const prod = productos.find(p => p.id === id);
    if (!prod) return;

    if (!confirm(`¿Estás seguro de que deseas eliminar permanentemente "${prod.nombre}" del catálogo?`)) {
        return;
    }

    try {
        const response = await fetch(`/api/productos/${id}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error('Error al eliminar producto');
        productos = await response.json();
        renderizarInventario();
        mostrarToast('Producto eliminado exitosamente.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast('Error al eliminar producto.', 'error');
    }
}

// Cerrar sesión del administrador
async function cerrarSesion() {
    if (kitchenPollingInterval) {
        clearInterval(kitchenPollingInterval);
        kitchenPollingInterval = null;
    }
    try {
        const response = await fetch('/api/admin/logout', { method: 'POST' });
        if (response.ok) {
            localStorage.removeItem('usuario_sesion');
            window.location.href = '/admin/login';
        } else {
            throw new Error('Error al cerrar sesión');
        }
    } catch (error) {
        console.error(error);
        mostrarToast('Error al cerrar sesión.', 'error');
    }
}

// Notificación Toast flotante
function mostrarToast(mensaje, tipo = 'info') {
    const toastContainer = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;
    
    let icon = 'ℹ️';
    if (tipo === 'success') icon = '✅';
    if (tipo === 'error') icon = '❌';

    toast.innerHTML = `
        <span>${icon}</span>
        <span>${mensaje}</span>
    `;

    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('fade-out');
        toast.addEventListener('transitionend', () => {
            toast.remove();
        });
    }, 3000);
}

// Inicializar Drag and Drop y File Input
function inicializarDragAndDrop() {
    imageDropZone.addEventListener('click', (e) => {
        if (e.target.id === 'btnRemovePreview' || e.target.classList.contains('btn-remove-preview')) {
            return;
        }
        prodImagenFile.click();
    });

    prodImagenFile.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            manejarArchivoSeleccionado(e.target.files[0]);
        }
    });

    imageDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        imageDropZone.classList.add('dragover');
    });

    imageDropZone.addEventListener('dragleave', () => {
        imageDropZone.classList.remove('dragover');
    });

    imageDropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        imageDropZone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            manejarArchivoSeleccionado(e.dataTransfer.files[0]);
        }
    });
}

function manejarArchivoSeleccionado(file) {
    if (!file.type.startsWith('image/')) {
        mostrarToast('Solo se permiten archivos de imagen.', 'error');
        return;
    }
    selectedFile = file;
    fileInfo.textContent = `${file.name} (${(file.size / 1024).toFixed(1)} KB)`;

    const reader = new FileReader();
    reader.onload = (e) => {
        previewImg.src = e.target.result;
        thumbnailPreview.style.display = 'flex';
        dropZoneContent.style.display = 'none';
    };
    reader.readAsDataURL(file);
}

function limpiarPrevisualización() {
    selectedFile = null;
    prodImagenFile.value = '';
    fileInfo.textContent = '';
    previewImg.src = '';
    thumbnailPreview.style.display = 'none';
    dropZoneContent.style.display = 'flex';
    currentImagePath = "";
}

// Cargar pedidos y renderizar pantalla de cocina (Kanban)
async function cargarPedidosCocina() {
    try {
        const response = await fetch('/api/admin/pedidos');
        if (!response.ok) {
            if (response.status === 401) {
                window.location.href = '/admin/login';
                return;
            }
            throw new Error('Error al obtener pedidos');
        }
        pedidos = await response.json();
        renderizarTableroCocina();
    } catch (error) {
        console.error(error);
        mostrarToast('Error al obtener pedidos de cocina.', 'error');
    }
}

// Renderizar las columnas del tablero Kanban de Cocina
function renderizarTableroCocina() {
    const colPendiente = document.getElementById('cards-pendiente');
    const colPreparando = document.getElementById('cards-preparando');
    const colListo = document.getElementById('cards-listo');

    if (!colPendiente || !colPreparando || !colListo) return;

    colPendiente.innerHTML = '';
    colPreparando.innerHTML = '';
    colListo.innerHTML = '';

    let countPendiente = 0;
    let countPreparando = 0;
    let countListo = 0;

    pedidos.forEach(ped => {
        // Ignorar pedidos entregados en el Kanban
        if (ped.estado === 'Entregado' || ped.estado === 'Cancelado') return;
        
        let targetContainer = null;
        let actionButtonMarkup = '';

        if (ped.estado === 'Pendiente') {
            targetContainer = colPendiente;
            countPendiente++;
            actionButtonMarkup = `<button class="kanban-action-btn prepare-btn" onclick="actualizarEstadoPedido(${ped.id}, 'En preparación')">🔥 Preparar</button>`;
        } else if (ped.estado === 'En preparación') {
            targetContainer = colPreparando;
            countPreparando++;
            actionButtonMarkup = `<button class="kanban-action-btn ready-btn" onclick="actualizarEstadoPedido(${ped.id}, 'Listo para entregar')">✅ Listo</button>`;
        } else if (ped.estado === 'Listo para entregar') {
            targetContainer = colListo;
            countListo++;
            actionButtonMarkup = `<button class="kanban-action-btn deliver-btn" onclick="actualizarEstadoPedido(${ped.id}, 'Entregado')">📦 Entregar</button>`;
        }

        if (targetContainer) {
            const card = document.createElement('div');
            card.className = 'kanban-card';
            
            const dateStr = new Date(ped.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            let itemsHtml = '';
            ped.productos.forEach(item => {
                itemsHtml += `<li><strong>${item.cantidad}x</strong> ${item.nombre}</li>`;
            });

            card.innerHTML = `
                <div class="kanban-card-header">
                    <span class="order-id">Pedido #${ped.id}</span>
                    <span class="order-time">⏰ ${dateStr}</span>
                </div>
                <div class="kanban-card-body">
                    <ul class="kanban-items-list">
                        ${itemsHtml}
                    </ul>
                    <div class="kanban-card-footer">
                        <span class="payment-method-lbl">${ped.metodoPago || 'Efectivo'}</span>
                        <span class="total-lbl">$${ped.total.toFixed(2)}</span>
                    </div>
                </div>
                <div class="kanban-card-actions">
                    ${actionButtonMarkup}
                </div>
            `;
            targetContainer.appendChild(card);
        }
    });

    document.getElementById('badge-pendiente').textContent = countPendiente;
    document.getElementById('badge-preparando').textContent = countPreparando;
    document.getElementById('badge-listo').textContent = countListo;
}

// Actualizar el estado de preparación de un pedido
async function actualizarEstadoPedido(id, nuevoEstado) {
    try {
        const response = await fetch(`/api/admin/pedidos/${id}/estado`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado: nuevoEstado })
        });

        if (!response.ok) throw new Error('Error al actualizar estado');
        
        pedidos = await response.json();
        renderizarTableroCocina();
        mostrarToast('Pedido actualizado correctamente', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast('Error al actualizar estado del pedido.', 'error');
    }
}

// ==========================================
// MÓDULO DE REPORTES GRÁFICOS (CHART.JS)
// ==========================================
function renderizarGraficosVentas() {
    const ctxTime = document.getElementById('salesTimeChart');
    const ctxCat = document.getElementById('categorySalesChart');
    if (!ctxTime || !ctxCat) return;

    // Destruir gráficos anteriores para evitar superposiciones de canvas
    if (salesTimeChart) salesTimeChart.destroy();
    if (categorySalesChart) categorySalesChart.destroy();

    // 1. Procesar datos para Ventas en el Tiempo (Agrupar por día)
    const ventasPorDia = {};
    pedidos.forEach(p => {
        // Formato DD/MM
        const date = new Date(p.fecha).toLocaleDateString('es-MX', { month: 'short', day: '2-digit' });
        const esTarjeta = p.metodoPago && p.metodoPago.includes('Tarjeta');
        const esEfectivoEntregado = (!p.metodoPago || !p.metodoPago.includes('Tarjeta')) && p.estado === 'Entregado';
        if (esTarjeta || esEfectivoEntregado) {
            ventasPorDia[date] = (ventasPorDia[date] || 0) + p.total;
        }
    });

    const labelsTime = Object.keys(ventasPorDia);
    const dataTime = Object.values(ventasPorDia);

    // 2. Procesar datos de Ventas por Categoría
    const ventasPorCategoria = {};
    pedidos.forEach(p => {
        const esTarjeta = p.metodoPago && p.metodoPago.includes('Tarjeta');
        const esEfectivoEntregado = (!p.metodoPago || !p.metodoPago.includes('Tarjeta')) && p.estado === 'Entregado';
        if (esTarjeta || esEfectivoEntregado) {
            p.productos.forEach(item => {
                // Buscamos la categoría en el inventario de productos por nombre
                const prodInventario = productos.find(prod => item.nombre.startsWith(prod.nombre));
                const cat = prodInventario ? prodInventario.categoria : 'Otros';
                ventasPorCategoria[cat] = (ventasPorCategoria[cat] || 0) + item.subtotal;
            });
        }
    });

    const labelsCat = Object.keys(ventasPorCategoria);
    const dataCat = Object.values(ventasPorCategoria);

    // 3. Crear Gráfico de Ventas Diarias (Líneas)
    salesTimeChart = new Chart(ctxTime, {
        type: 'line',
        data: {
            labels: labelsTime.length > 0 ? labelsTime : ['Sin datos'],
            datasets: [{
                label: 'Ingresos ($)',
                data: dataTime.length > 0 ? dataTime : [0],
                borderColor: '#C5A059',
                backgroundColor: 'rgba(197, 160, 89, 0.15)',
                borderWidth: 2,
                fill: true,
                tension: 0.3,
                pointBackgroundColor: '#C5A059',
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#8E8E93' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#8E8E93' }
                }
            }
        }
    });

    // 4. Crear Gráfico de Categorías (Dona)
    categorySalesChart = new Chart(ctxCat, {
        type: 'doughnut',
        data: {
            labels: labelsCat.length > 0 ? labelsCat : ['Sin datos'],
            datasets: [{
                data: dataCat.length > 0 ? dataCat : [1],
                backgroundColor: [
                    '#C5A059', // Ámbar principal
                    '#FF9F0A', // Naranja
                    '#30D158', // Verde
                    '#FF453A', // Rojo
                    '#5E5CE6', // Morado
                    '#64D2FF'  // Celeste
                ],
                borderWidth: 1,
                borderColor: '#1C1C1E'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#FFFFFF', font: { size: 10 } }
                }
            }
        }
    });
}

// ==========================================
// MÓDULO DE SUGERENCIAS (BUZÓN ADMIN)
// ==========================================
let sugerencias = [];

async function cargarSugerencias() {
    const container = document.getElementById('suggestionsContainer');
    if (!container) return;

    container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:40px; color:var(--text-secondary);">Cargando sugerencias...</div>`;

    try {
        const response = await fetch('/api/admin/sugerencias');
        if (!response.ok) throw new Error('Error al cargar buzón');
        sugerencias = await response.json();
        renderizarSugerencias();
    } catch (e) {
        console.error(e);
        mostrarToast('Error al conectar con el buzón de sugerencias.', 'error');
    }
}

function renderizarSugerencias() {
    const container = document.getElementById('suggestionsContainer');
    if (!container) return;

    container.innerHTML = '';
    if (sugerencias.length === 0) {
        container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:40px; color:var(--text-secondary);">El buzón está vacío. ¡Buen trabajo!</div>`;
        return;
    }

    const sugerenciasInvertidas = [...sugerencias].reverse();

    sugerenciasInvertidas.forEach(sug => {
        const dateStr = new Date(sug.fecha).toLocaleString('es-MX', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });

        const card = document.createElement('div');
        card.className = 'stat-card';
        card.style.cssText = 'flex-direction:column; align-items:start; gap:12px; padding:20px; background:var(--bg-card); border:1px solid var(--border-color); border-radius:16px; position:relative; min-height:140px;';
        card.innerHTML = `
            <div style="font-size:11px; color:var(--text-secondary); font-weight:600;">📩 ENVIADO: ${dateStr}</div>
            <p style="font-size:13px; color:var(--text-primary); line-height:1.4; word-break:break-word; flex:1;">"${sug.comentario}"</p>
            <div style="display:flex; width:100%; justify-content:flex-end; border-top:1px solid var(--border-color); padding-top:10px; margin-top:8px;">
                <button class="btn-delete" onclick="eliminarSugerencia(${sug.id})" style="padding:6px 12px; font-size:11px;">Eliminar sugerencia</button>
            </div>
        `;
        container.appendChild(card);
    });
}

async function eliminarSugerencia(id) {
    if (!confirm('¿Estás seguro de que deseas eliminar permanentemente esta sugerencia del buzón?')) {
        return;
    }

    try {
        const response = await fetch(`/api/admin/sugerencias/${id}`, {
            method: 'DELETE'
        });
        if (!response.ok) throw new Error('Error al eliminar');
        sugerencias = await response.json();
        renderizarSugerencias();
        mostrarToast('Sugerencia eliminada del buzón.', 'success');
    } catch (e) {
        console.error(e);
        mostrarToast('Error al eliminar la sugerencia.', 'error');
    }
}

// ==========================================
// MÓDULO DE MODERACIÓN DE RESEÑAS
// ==========================================
let activeProductForReviews = null;

function abrirModeracionResenas(productId) {
    const prod = productos.find(p => p.id === productId);
    if (!prod) return;

    activeProductForReviews = prod;

    const overlay = document.getElementById('reviewsModalOverlay');
    const title = document.getElementById('reviewsModalTitle');
    const list = document.getElementById('reviewsModalList');

    if (!overlay || !list || !title) return;

    title.textContent = `💬 Moderar Reseñas - ${prod.nombre}`;
    renderListadoResenasModal();

    overlay.style.display = 'flex';
}

function renderListadoResenasModal() {
    const list = document.getElementById('reviewsModalList');
    if (!list || !activeProductForReviews) return;

    list.innerHTML = '';
    
    // Unificar referencias
    const res = activeProductForReviews.reseñas || activeProductForReviews.resenas || [];

    if (res.length === 0) {
        list.innerHTML = `<div style="text-align:center; color:var(--text-secondary); padding:20px; font-size:13px;">No hay reseñas registradas para este producto.</div>`;
        return;
    }

    res.forEach(r => {
        const dateStr = new Date(r.fecha).toLocaleDateString();
        const starsMarkup = '★'.repeat(r.calificacion) + '☆'.repeat(5 - r.calificacion);

        const card = document.createElement('div');
        card.style.cssText = 'background:rgba(255,255,255,0.03); border:1px solid var(--border-color); border-radius:12px; padding:12px; display:flex; flex-direction:column; gap:6px; font-size:12px; position:relative;';
        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-weight:700; color:var(--text-primary);">${r.usuario}</span>
                <span style="color:#FF9F0A;">${starsMarkup}</span>
            </div>
            <p style="color:var(--text-secondary); line-height:1.3; margin:2px 0;">"${r.comentario || '(Sin comentario)'}"</p>
            <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.05); padding-top:6px; margin-top:2px;">
                <span style="font-size:10px; color:var(--text-secondary);">${dateStr}</span>
                <button class="btn-delete" onclick="eliminarResena(${activeProductForReviews.id}, '${r.fecha}')" style="padding:4px 8px; font-size:10px; border-radius:12px;">Eliminar</button>
            </div>
        `;
        list.appendChild(card);
    });
}

function cerrarReviewsModal() {
    const overlay = document.getElementById('reviewsModalOverlay');
    if (overlay) overlay.style.display = 'none';
    activeProductForReviews = null;
}

async function eliminarResena(productId, fecha) {
    if (!confirm('¿Estás seguro de que deseas eliminar permanentemente esta opinión?')) {
        return;
    }

    try {
        const response = await fetch(`/api/admin/productos/${productId}/resenas`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fecha })
        });

        if (!response.ok) throw new Error('Error al eliminar reseña');
        
        const catActualizado = await response.json();
        productos = catActualizado;

        // Buscar producto actualizado
        const prod = productos.find(p => p.id === productId);
        activeProductForReviews = prod;

        // Volver a dibujar modal e inventario
        renderListadoResenasModal();
        renderizarInventario();
        mostrarToast('Reseña eliminada con éxito.', 'success');
    } catch (e) {
        console.error(e);
        mostrarToast('Error al eliminar la reseña.', 'error');
    }
}
