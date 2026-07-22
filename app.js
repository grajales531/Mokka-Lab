// Configuración Global
let usuarioIdActivo = null; // ID de usuario dinámico según la sesión activa

// Estado de la aplicación
let productos = [];
let carrito = [];
let productoSeleccionado = null;
let sugerenciasSeleccionadas = [];
let extrasSeleccionados = [];
let varianteSeleccionada = null;
let modificadoresSeleccionados = new Map();
let ultimoPedidoProcesado = null;
let ultimoEnlaceSeguimiento = null;
let direccionesCuenta = [];
let sucursalesCatalogo = [];
let contextoCatalogo = { sucursal: '', canal: 'WEB', modalidad: 'PICKUP' };
let configuracionComercialCheckout = null;
let subtotalCheckout = 0;
let propinaCheckout = 0;
let claveIdempotenciaCheckout = null;
let metodoPagoTarjeta = 'Tarjeta';

function escaparHtml(value) {
    return String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char]);
}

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
    
    return "img/default.svg"; // Fallback general sin atribuir una fotografía incorrecta
}

// Elementos del DOM
const productsGrid = document.getElementById('productsGrid');
const filtersWrapper = document.getElementById('filtersWrapper');
const searchInput = document.getElementById('searchInput');
const cartToggleBtn = document.getElementById('cartToggleBtn');
const cartCountBadge = document.getElementById('cartCountBadge');
const cartSidebar = document.getElementById('cartSidebar');
const closeCartBtn = document.getElementById('closeCartBtn');
const cartItemsContainer = document.getElementById('cartItemsContainer');
const cartSubtotal = document.getElementById('cartSubtotal');
const cartDiscount = document.getElementById('cartDiscount');
const cartTotal = document.getElementById('cartTotal');
const checkoutBtn = document.getElementById('checkoutBtn');
const overlayBackdrop = document.getElementById('overlayBackdrop');
const branchSelect = document.getElementById('branchSelect');
const fulfillmentPicker = document.getElementById('fulfillmentPicker');
const catalogContextStatus = document.getElementById('catalogContextStatus');

// Elementos del Modal de Personalización
const modalOverlay = document.getElementById('modalOverlay');
const modalProductImg = document.getElementById('modalProductImg');
const modalProductCategory = document.getElementById('modalProductCategory');
const modalProductTitle = document.getElementById('modalProductTitle');
const modalProductPrice = document.getElementById('modalProductPrice');
const suggestionsSection = document.getElementById('suggestionsSection');
const suggestionsGrid = document.getElementById('suggestionsGrid');
const extrasSection = document.getElementById('extrasSection');
const extrasGrid = document.getElementById('extrasGrid');
const modalTotalEstimate = document.getElementById('modalTotalEstimate');
const variantsSection = document.getElementById('variantsSection');
const variantsGrid = document.getElementById('variantsGrid');
const modifierGroupsContainer = document.getElementById('modifierGroupsContainer');
const productSafetyMeta = document.getElementById('productSafetyMeta');
const productNutritionCard = document.getElementById('productNutritionCard');
const specialInstructions = document.getElementById('specialInstructions');
const instructionsCounter = document.getElementById('instructionsCounter');
const btnCancelCust = document.getElementById('btnCancelCust');
const btnConfirmCust = document.getElementById('btnConfirmCust');

// Elementos del Modal de Checkout
const checkoutModalOverlay = document.getElementById('checkoutModalOverlay');
const btnCancelCheckout = document.getElementById('btnCancelCheckout');
const btnConfirmPay = document.getElementById('btnConfirmPay');
const pillTarjeta = document.getElementById('pillTarjeta');
const pillEfectivo = document.getElementById('pillEfectivo');
const tarjetaFormContainer = document.getElementById('tarjetaFormContainer');
const efectivoFormContainer = document.getElementById('efectivoFormContainer');
const checkoutTotalVal = document.getElementById('checkoutTotalVal');
const checkoutTipOptions = document.getElementById('checkoutTipOptions');
const checkoutItemsSubtotal = document.getElementById('checkoutItemsSubtotal');
const checkoutTaxMode = document.getElementById('checkoutTaxMode');
const checkoutTaxTotal = document.getElementById('checkoutTaxTotal');
const checkoutDeliveryFee = document.getElementById('checkoutDeliveryFee');
const checkoutTipTotal = document.getElementById('checkoutTipTotal');
const checkoutFulfillmentSummary = document.getElementById('checkoutFulfillmentSummary');
const checkoutBranchBadge = document.getElementById('checkoutBranchBadge');
const checkoutDeliveryFields = document.getElementById('checkoutDeliveryFields');
const checkoutAddressSelect = document.getElementById('checkoutAddressSelect');
const checkoutAddressHint = document.getElementById('checkoutAddressHint');
const checkoutManageAddresses = document.getElementById('checkoutManageAddresses');
const checkoutDineInFields = document.getElementById('checkoutDineInFields');
const checkoutTableReference = document.getElementById('checkoutTableReference');
const checkoutScheduleMode = document.getElementById('checkoutScheduleMode');
const checkoutScheduledAtField = document.getElementById('checkoutScheduledAtField');
const checkoutScheduledAt = document.getElementById('checkoutScheduledAt');
const checkoutOrderNotes = document.getElementById('checkoutOrderNotes');
const checkoutCoupon = document.getElementById('checkoutCoupon');
const checkoutRedeemPoints = document.getElementById('checkoutRedeemPoints');
const checkoutPointsBalance = document.getElementById('checkoutPointsBalance');
const checkoutDietaryType = document.getElementById('checkoutDietaryType');
const checkoutDietaryDetailsField = document.getElementById('checkoutDietaryDetailsField');
const checkoutDietaryDetails = document.getElementById('checkoutDietaryDetails');
const checkoutCrossContactField = document.getElementById('checkoutCrossContactField');
const checkoutCrossContactAcknowledged = document.getElementById('checkoutCrossContactAcknowledged');

// Elementos del Modal de Éxito
const successModalOverlay = document.getElementById('successModalOverlay');
const successDetails = document.getElementById('successDetails');
const btnSuccessClose = document.getElementById('btnSuccessClose');
const btnSuccessTracking = document.getElementById('btnSuccessTracking');

// Inicializar la aplicación
document.addEventListener('DOMContentLoaded', async () => {
    window.MokkaSounds?.init();
    await cargarContextoCatalogo();
    await inicializarSesionYCarrito();
    if (!productos.length) await cargarProductos();
    setupEventListeners();
    setupAccessModalListeners();
    setupAccountCenterListeners();
    setupRatingStars();
});

// Registrar eventos globales
function setupEventListeners() {
    searchInput.addEventListener('input', filtrarProductos);
    document.getElementById('sortCatalogSelect').addEventListener('change', filtrarProductos);
    document.getElementById('btnOpenSuggestions').addEventListener('click', abrirBuzonSugerencias);
    document.getElementById('btnSendReview').addEventListener('click', enviarReseña);
    document.getElementById('btnCloseSuggestions').addEventListener('click', cerrarBuzonSugerencias);
    document.getElementById('btnCancelSuggestions').addEventListener('click', cerrarBuzonSugerencias);
    document.getElementById('btnSendSuggestion').addEventListener('click', enviarSugerencia);
    document.getElementById('btnCloseTicket').addEventListener('click', cerrarTicketModal);
    document.getElementById('btnPrintTicket').addEventListener('click', imprimirTicket);
    document.getElementById('btnCloseAccount').addEventListener('click', cerrarHistorialModal);
    document.getElementById('btnAccountLogout').addEventListener('click', cerrarSesionUsuario);
    document.addEventListener('click', handleDelegatedCatalogAction);
    document.addEventListener('error', event => {
        if (event.target.matches?.('img.secure-fallback-image') && !event.target.dataset.fallbackApplied) {
            event.target.dataset.fallbackApplied = 'true';
            event.target.src = event.target.dataset.fallbackSrc || 'img/default.svg';
        } else if (event.target.matches?.('img.secure-avatar-image') && !event.target.dataset.fallbackApplied) {
            event.target.dataset.fallbackApplied = 'true';
            event.target.src = 'img/user-avatar.svg';
        }
    }, true);
    branchSelect.addEventListener('change', () => cambiarContextoCatalogo({ sucursal: branchSelect.value }));
    fulfillmentPicker.addEventListener('click', event => {
        const button = event.target.closest('[data-fulfillment]');
        if (button && !button.disabled) cambiarContextoCatalogo({ modalidad: button.dataset.fulfillment });
    });

    filtersWrapper.addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-btn')) {
            document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
            e.target.classList.add('active');
            filtrarProductos();
        }
    });

    cartToggleBtn.addEventListener('click', toggleCart);
    closeCartBtn.addEventListener('click', toggleCart);
    overlayBackdrop.addEventListener('click', () => {
        cerrarModal();
        if (cartSidebar.classList.contains('open')) {
            toggleCart();
        }
    });

    btnCancelCust.addEventListener('click', cerrarModal);
    btnConfirmCust.addEventListener('click', confirmarPedidoPersonalizado);
    specialInstructions.addEventListener('input', () => {
        instructionsCounter.textContent = `${specialInstructions.value.length}/500`;
    });
    checkoutBtn.addEventListener('click', realizarCheckout);

    // Eventos del modal de Checkout
    btnCancelCheckout.addEventListener('click', cerrarCheckoutModal);
    btnConfirmPay.addEventListener('click', procesarPagoFinal);
    checkoutScheduleMode.addEventListener('change', actualizarCamposProgramacionCheckout);
    checkoutDietaryType.addEventListener('change', actualizarCamposDeclaracionAlimentaria);
    checkoutManageAddresses.addEventListener('click', async () => {
        cerrarCheckoutModal();
        await abrirHistorialModal();
        await activarTabCuenta('addresses');
        if (!direccionesCuenta.length) mostrarFormularioDireccion();
    });
    pillTarjeta.addEventListener('click', () => cambiarMetodoPago(metodoPagoTarjeta));
    pillEfectivo.addEventListener('click', () => cambiarMetodoPago('Efectivo'));
    btnSuccessClose.addEventListener('click', cerrarSuccessModal);
    btnSuccessTracking.addEventListener('click', () => {
        if (ultimoEnlaceSeguimiento) window.open(ultimoEnlaceSeguimiento, '_blank', 'noopener');
    });
    
}

function handleDelegatedCatalogAction(event) {
    const control = event.target.closest('[data-action]');
    if (!control) return;
    const id = Number(control.dataset.productId);
    if (control.dataset.action === 'open-product') manejarBotonAgregar(id);
    else if (control.dataset.action === 'like-product') darLike(event, id);
    else if (control.dataset.action === 'favorite-product') toggleFavorito(event, id);
    else if (control.dataset.action === 'cart-decrement') actualizarCantidadItem(control.dataset.itemKey, 'decrementar');
    else if (control.dataset.action === 'cart-increment') actualizarCantidadItem(control.dataset.itemKey, 'incrementar');
    else if (control.dataset.action === 'cart-remove') eliminarItem(control.dataset.itemKey);
}

// Cargar catálogo de productos desde el backend
function catalogContextQuery() {
    const params = new URLSearchParams({
        sucursal: contextoCatalogo.sucursal,
        canal: contextoCatalogo.canal,
        modalidad: contextoCatalogo.modalidad
    });
    return params.toString();
}

function updateCatalogContextUi() {
    branchSelect.value = contextoCatalogo.sucursal;
    const branch = sucursalesCatalogo.find(item => item.codigo === contextoCatalogo.sucursal);
    fulfillmentPicker.querySelectorAll('[data-fulfillment]').forEach(button => {
        const channel = button.dataset.fulfillment === 'DELIVERY' ? 'DELIVERY' : 'WEB';
        const enabled = Boolean(branch?.canales.some(item => item.canal === channel && item.modalidad === button.dataset.fulfillment));
        button.disabled = !enabled;
        button.classList.toggle('active', button.dataset.fulfillment === contextoCatalogo.modalidad);
    });
    const selectedChannel = branch?.canales.find(item => item.canal === contextoCatalogo.canal && item.modalidad === contextoCatalogo.modalidad);
    catalogContextStatus.textContent = branch
        ? `${branch.nombre} · ${selectedChannel?.preparacionMinutos || 15} min aprox.`
        : 'Sin sucursal disponible';
}

async function cargarCategoriasCatalogo() {
    const response = await fetch(`/api/categorias?${catalogContextQuery()}`);
    if (!response.ok) throw new Error('No se pudieron cargar las categorías.');
    const categories = await response.json();
    filtersWrapper.querySelectorAll('.filter-btn').forEach(button => button.remove());
    const sortSelect = document.getElementById('sortCatalogSelect');
    const options = [
        { nombre: 'Todos', etiqueta: 'Todos' },
        ...categories.map(category => ({ nombre: category.nombre, etiqueta: category.nombre })),
        { nombre: 'Favoritos', etiqueta: '⭐ Mis Favoritos' }
    ];
    for (const [index, option] of options.entries()) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `filter-btn${index === 0 ? ' active' : ''}`;
        button.dataset.category = option.nombre;
        button.textContent = option.etiqueta;
        filtersWrapper.insertBefore(button, sortSelect);
    }
}

async function cargarContextoCatalogo() {
    try {
        const response = await fetch('/api/sucursales');
        if (!response.ok) throw new Error('No se pudieron cargar las sucursales.');
        sucursalesCatalogo = await response.json();
        if (!sucursalesCatalogo.length) throw new Error('No hay sucursales disponibles.');
        branchSelect.innerHTML = sucursalesCatalogo.map(branch => `<option value="${escaparHtml(branch.codigo)}">${escaparHtml(branch.nombre)}</option>`).join('');
        const stored = JSON.parse(localStorage.getItem('catalog_context') || 'null');
        const branch = sucursalesCatalogo.find(item => item.codigo === stored?.sucursal)
            || sucursalesCatalogo.find(item => item.predeterminada)
            || sucursalesCatalogo[0];
        const requestedMode = stored?.modalidad || 'PICKUP';
        const requestedChannel = requestedMode === 'DELIVERY' ? 'DELIVERY' : 'WEB';
        const supportsRequested = branch.canales.some(item => item.canal === requestedChannel && item.modalidad === requestedMode);
        const fallback = branch.canales.find(item => item.canal === 'WEB') || branch.canales[0];
        contextoCatalogo = {
            sucursal: branch.codigo,
            canal: supportsRequested ? requestedChannel : fallback.canal,
            modalidad: supportsRequested ? requestedMode : fallback.modalidad
        };
        localStorage.setItem('catalog_context', JSON.stringify(contextoCatalogo));
        updateCatalogContextUi();
        await cargarCategoriasCatalogo();
    } catch (error) {
        console.error(error);
        catalogContextStatus.textContent = error.message;
    }
}

async function sincronizarContextoCarrito() {
    if (!usuarioIdActivo) return;
    const response = await fetch('/api/carrito/contexto', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contextoCatalogo)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'No se pudo cambiar el contexto del carrito.');
}

async function cambiarContextoCatalogo(partial) {
    const previous = { ...contextoCatalogo };
    const nextMode = partial.modalidad || previous.modalidad;
    contextoCatalogo = {
        ...previous,
        ...partial,
        canal: nextMode === 'DELIVERY' ? 'DELIVERY' : 'WEB',
        modalidad: nextMode
    };
    try {
        const branch = sucursalesCatalogo.find(item => item.codigo === contextoCatalogo.sucursal);
        const enabled = branch?.canales.some(item => item.canal === contextoCatalogo.canal && item.modalidad === contextoCatalogo.modalidad);
        if (!enabled) throw new Error('Esa modalidad no está disponible en la sucursal.');
        await sincronizarContextoCarrito();
        localStorage.setItem('catalog_context', JSON.stringify(contextoCatalogo));
        updateCatalogContextUi();
        await Promise.all([cargarCategoriasCatalogo(), cargarProductos()]);
        mostrarToast('Menú actualizado para tu sucursal.', 'success');
    } catch (error) {
        contextoCatalogo = previous;
        updateCatalogContextUi();
        mostrarToast(error.message, 'error');
    }
}

async function cargarProductos() {
    mostrarSkeletons();
    try {
        const response = await fetch(`/api/productos?${catalogContextQuery()}`);
        if (!response.ok) throw new Error('Error al cargar productos');
        productos = await response.json();
        renderizarProductos(productos);
    } catch (error) {
        console.error(error);
        mostrarToast('Error al conectar con el servidor', 'error');
    }
}

// Funciones auxiliares para mostrar el stock de forma visual
function obtenerEtiquetaStock(stock) {
    const qty = stock !== undefined ? stock : 0;
    if (qty <= 0) {
        return `<span class="stock-indicator stock-out">Agotado</span>`;
    } else if (qty <= 5) {
        return `<span class="stock-indicator stock-low">¡Últimas ${qty} unidades!</span>`;
    } else {
        return `<span class="stock-indicator stock-normal">Disponibles: ${qty} pzas</span>`;
    }
}

function obtenerEtiquetaStockModal(stock) {
    const qty = stock !== undefined ? stock : 0;
    if (qty <= 0) {
        return '<span class="modal-stock-info stock-out">(Agotado)</span>';
    } else if (qty <= 5) {
        return `<span class="modal-stock-info stock-low">(¡Últimas ${qty} un!)</span>`;
    } else {
        return `<span class="modal-stock-info stock-normal">(${qty} disp.)</span>`;
    }
}

// Renderizar las tarjetas de productos en el catálogo (con soporte de Stock)
function renderizarProductos(lista) {
    productsGrid.innerHTML = '';
    if (lista.length === 0) {
        productsGrid.innerHTML = `
            <div style="text-align: center; grid-column: 1/-1; padding: 40px; color: var(--text-muted);">
                No se encontraron productos coincidentes.
            </div>
        `;
        return;
    }

    // Regla de Destacados: Ordenar productos del total por likes y obtener el top 5
    const top5Ids = [...productos]
        .filter(p => p.categoria !== 'Extras')
        .sort((a, b) => (b.likes || 0) - (a.likes || 0))
        .slice(0, 5)
        .map(p => p.id);

    lista.forEach(prod => {
        // Omitir productos de categoría "Extras" del catálogo público
        if (prod.categoria === 'Extras') return;

        const descuento = prod.descuento || 0;
        const precioFinal = descuento > 0 ? prod.precio * (1 - descuento / 100) : prod.precio;
        const estaAgotado = prod.stock === undefined || prod.stock <= 0;
        const nombreSeguro = escaparHtml(prod.nombre);
        const categoriaSegura = escaparHtml(prod.categoria);
        const descripcionSegura = escaparHtml(prod.descripcion);
        const imagenSegura = escaparHtml(prod.imagen);

        // Crear elementos HTML
        const card = document.createElement('div');
        card.className = estaAgotado ? 'product-card agotado' : 'product-card';

        // Badge de Descuento
        let discountBadgeMarkup = descuento > 0 ? `<div class="discount-badge">${descuento}% OFF</div>` : '';
        
        // Badge de Destacado dinámico (basado en el top 5 de likes)
        let featuredBadgeMarkup = top5Ids.includes(prod.id) ? `<div class="featured-badge">DESTACADO</div>` : '';

        // Contenedor de precios
        let priceMarkup = descuento > 0 
            ? `<span class="old-price">$${prod.precio.toFixed(2)}</span><span class="current-price">$${precioFinal.toFixed(2)}</span>`
            : `<span class="current-price">$${prod.precio.toFixed(2)}</span>`;

        // Botón de Agregar o Agotado
        let buttonMarkup = estaAgotado 
            ? `<button class="add-btn" disabled style="background:var(--border-color); color:var(--text-muted); border-color:var(--border-color); cursor:not-allowed;">Agotado</button>`
            : `<button class="add-btn" data-action="open-product" data-product-id="${prod.id}">Agregar</button>`;

        card.innerHTML = `
            <div class="product-img-container" style="cursor:pointer;${estaAgotado ? 'opacity:0.5;' : ''}" data-action="open-product" data-product-id="${prod.id}">
                ${discountBadgeMarkup}
                ${featuredBadgeMarkup}
                
                <div class="card-actions-overlay">
                    <button class="card-action-btn like-btn ${haDadoLike(prod.id) ? 'liked' : ''}" data-action="like-product" data-product-id="${prod.id}" title="Me gusta">
                        ❤️ <span id="likes-count-${prod.id}" class="like-count">${prod.likes || 0}</span>
                    </button>
                    <button class="card-action-btn fav-btn ${esFavorito(prod.id) ? 'active' : ''}" data-action="favorite-product" data-product-id="${prod.id}" title="Favorito">
                        ⭐
                    </button>
                </div>

                <img class="product-img secure-fallback-image" src="${imagenSegura}" data-fallback-src="${obtenerImagenDefecto(prod.nombre)}" alt="${nombreSeguro}" loading="lazy" decoding="async" referrerpolicy="no-referrer">
            </div>
            <div class="product-info" ${estaAgotado ? 'style="opacity: 0.7;"' : ''}>
                <span class="product-category">${categoriaSegura}</span>
                <h3 class="product-name" style="cursor:pointer;" data-action="open-product" data-product-id="${prod.id}">${nombreSeguro}</h3>
                <p class="product-description">${descripcionSegura}</p>
                <div class="product-footer">
                    <div class="price-container">
                        ${priceMarkup}
                        ${obtenerEtiquetaStock(prod.stock)}
                    </div>
                    ${buttonMarkup}
                </div>
            </div>
        `;
        productsGrid.appendChild(card);
    });
}

// Filtrar productos según búsqueda y categoría activa (añade soporte para favoritos y ordenamiento)
function filtrarProductos() {
    const query = searchInput.value.toLowerCase().trim();
    const activeBtn = filtersWrapper.querySelector('.filter-btn.active');
    const categoria = activeBtn ? activeBtn.getAttribute('data-category') : 'Todos';
    let productosFiltrados = productos.filter(p => {
        const coincideBusqueda = p.nombre.toLowerCase().includes(query) || p.descripcion.toLowerCase().includes(query);
        const coincideCategoria = 
            (categoria === 'Todos') || 
            (categoria === 'Favoritos' && p.favoritedByMe) ||
            (p.categoria === categoria);
        return coincideBusqueda && coincideCategoria;
    });

    // Ordenamiento Dinámico
    const sortSelect = document.getElementById('sortCatalogSelect');
    const sortBy = sortSelect ? sortSelect.value : 'default';

    if (sortBy === 'popularity') {
        productosFiltrados.sort((a, b) => (b.likes || 0) - (a.likes || 0));
    } else if (sortBy === 'price-asc') {
        productosFiltrados.sort((a, b) => {
            const descA = a.descuento || 0;
            const priceA = descA > 0 ? a.precio * (1 - descA / 100) : a.precio;
            const descB = b.descuento || 0;
            const priceB = descB > 0 ? b.precio * (1 - descB / 100) : b.precio;
            return priceA - priceB;
        });
    } else if (sortBy === 'price-desc') {
        productosFiltrados.sort((a, b) => {
            const descA = a.descuento || 0;
            const priceA = descA > 0 ? a.precio * (1 - descA / 100) : a.precio;
            const descB = b.descuento || 0;
            const priceB = descB > 0 ? b.precio * (1 - descB / 100) : b.precio;
            return priceB - priceA;
        });
    }

    renderizarProductos(productosFiltrados);
}

// Cargar el carrito del usuario
async function cargarCarrito() {
    if (!usuarioIdActivo) return;

    try {
        const response = await fetch(`/api/carrito/${usuarioIdActivo}`);
        if (!response.ok) throw new Error('Error al obtener el carrito');
        carrito = await response.json();
        renderizarCarrito();
    } catch (error) {
        console.error(error);
    }
}

// Renderizar los elementos en el carrito lateral
function renderizarCarrito() {
    cartItemsContainer.innerHTML = '';
    
    // Actualizar el número en el badge del header (contando items principales)
    const totalCantidad = carrito.reduce((sum, item) => sum + item.cantidad, 0);
    cartCountBadge.textContent = totalCantidad;
 
    if (carrito.length === 0) {
        cartItemsContainer.innerHTML = `
            <div class="empty-cart-msg">Tu carrito está vacío. ¡Elige algo rico para empezar!</div>
        `;
        cartSubtotal.textContent = '$0.00';
        cartDiscount.textContent = '$0.00';
        cartTotal.textContent = '$0.00';
        return;
    }
 
    let subtotal = 0;
    let descuentoTotal = 0;
    let total = 0;
 
    carrito.forEach(item => {
        // ==========================================
        // CÁLCULO DE COSTO ACUMULADO (EXTRAS ANIDADOS):
        // Recorre y suma el precio de cada extra personalizado asociado al producto.
        // Multiplica el precio final (precio base + extras) por la cantidad del item
        // para consolidar los subtotales, descuentos y totales de la transacción.
        // ==========================================
        const precioExtras = (item.extras || []).reduce((s, e) => s + e.precio, 0);
        const precioModificadores = (item.modificadores || []).reduce((s, modifier) => s + modifier.diferenciaPrecio * (modifier.cantidad || 1), 0);
        const precioOriginalTotalItem = item.precio + precioExtras + precioModificadores;
        const precioFinalTotalItem = item.precioFinal + precioExtras + precioModificadores;

        subtotal += precioOriginalTotalItem * item.cantidad;
        descuentoTotal += (item.precio - item.precioFinal) * item.cantidad;
        total += precioFinalTotalItem * item.cantidad;
 
        const cartItemCard = document.createElement('div');
        cartItemCard.className = 'cart-item';
 
        let discountPercentMarkup = item.descuento > 0 ? `<span class="cart-item-discount-pct">(-${item.descuento}%)</span>` : '';
        let oldPriceMarkup = item.descuento > 0 ? `<span class="cart-item-original">$${precioOriginalTotalItem.toFixed(2)}</span>` : '';
 
        // ==========================================
        // COMPONENTES DE PERSONALIZACIÓN (RENDERIZACIÓN DE EXTRAS):
        // Genera dinámicamente bloques HTML secundarios para listar los ingredientes/adicionales.
        // Se inyecta jerárquicamente debajo del producto principal en la tarjeta del carrito.
        // ==========================================
        let extrasListMarkup = '';
        if (item.extras && item.extras.length > 0) {
            extrasListMarkup = '<div class="cart-item-extras-list">';
            item.extras.forEach(ext => {
                extrasListMarkup += `<div class="cart-item-extra-line">+ ${escaparHtml(ext.nombre)} (+$${ext.precio.toFixed(2)})</div>`;
            });
            extrasListMarkup += '</div>';
        }
        if (item.variante) {
            extrasListMarkup += `<div class="cart-item-extras-list"><div class="cart-item-extra-line">${escaparHtml(item.variante.nombre)}</div></div>`;
        }
        if (item.modificadores?.length) {
            extrasListMarkup += '<div class="cart-item-extras-list">';
            item.modificadores.forEach(modifier => {
                const price = modifier.diferenciaPrecio ? ` (+$${modifier.diferenciaPrecio.toFixed(2)})` : '';
                extrasListMarkup += `<div class="cart-item-extra-line">${escaparHtml(modifier.grupo)}: ${escaparHtml(modifier.nombre)}${price}</div>`;
            });
            extrasListMarkup += '</div>';
        }
        if (item.instrucciones) {
            extrasListMarkup += `<div class="cart-item-instructions">“${escaparHtml(item.instrucciones)}”</div>`;
        }

        cartItemCard.innerHTML = `
            <img class="cart-item-img secure-fallback-image" src="${escaparHtml(item.imagen)}" data-fallback-src="${obtenerImagenDefecto(item.nombre)}" alt="${escaparHtml(item.nombre)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">
            <div class="cart-item-details">
                <div class="cart-item-name">${escaparHtml(item.nombre)}</div>
                ${extrasListMarkup}
                <div class="cart-item-price-info">
                    ${discountPercentMarkup}
                    ${oldPriceMarkup}
                    <span class="cart-item-price">$${precioFinalTotalItem.toFixed(2)}</span>
                </div>
                <div class="qty-controls">
                    <button class="qty-btn" data-action="cart-decrement" data-item-key="${item.idUnicoItem}">-</button>
                    <span class="qty-number">${item.cantidad}</span>
                    <button class="qty-btn" data-action="cart-increment" data-item-key="${item.idUnicoItem}">+</button>
                </div>
            </div>
            <button class="remove-item-btn" data-action="cart-remove" data-item-key="${item.idUnicoItem}" title="Eliminar artículo">🗑️</button>
        `;
        cartItemsContainer.appendChild(cartItemCard);
    });
 
    cartSubtotal.textContent = `$${subtotal.toFixed(2)}`;
    cartDiscount.textContent = `$${descuentoTotal.toFixed(2)}`;
    cartTotal.textContent = `$${total.toFixed(2)}`;
}

// Acción del botón Agregar del catálogo
async function manejarBotonAgregar(id) {
    const prod = productos.find(p => p.id === id);
    if (!prod) return;

    if (prod.stock !== undefined && prod.stock <= 0) {
        mostrarToast('Este producto se encuentra agotado.', 'warning');
        return;
    }

    if (prod.categoria === 'Extras') {
        agregarExtraDirecto(prod.id);
        return;
    }

    abrirModalPersonalizacion(prod);
}

// Agregar un extra directamente al carrito
async function agregarExtraDirecto(id) {
    if (!usuarioIdActivo) return;
    try {
        const response = await fetch('/api/carrito/agregar-pedido', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                usuarioId: usuarioIdActivo,
                productoPrincipalId: id,
                productosAdicionalesIds: [],
                extrasIds: []
            })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || 'Error al agregar el extra');
        }

        carrito = await response.json();
        renderizarCarrito();
        window.MokkaSounds?.play('add');
        mostrarToast('Extra agregado al carrito', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

// Abrir el modal de personalización (Controlando stock de sugerencias y extras)
function renderizarConfiguracionProducto(product) {
    varianteSeleccionada = product.variantes?.find(variant => variant.predeterminada)?.id
        || product.variantes?.[0]?.id
        || null;
    modificadoresSeleccionados = new Map();
    variantsGrid.innerHTML = '';
    modifierGroupsContainer.innerHTML = '';
    specialInstructions.value = '';
    instructionsCounter.textContent = '0/500';

    if (product.variantes?.length) {
        variantsSection.hidden = false;
        product.variantes.forEach(variant => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `configuration-option${variant.id === varianteSeleccionada ? ' selected' : ''}`;
            button.dataset.variantId = variant.id;
            button.innerHTML = `<strong>${escaparHtml(variant.nombre)}</strong><span>${variant.diferenciaPrecio === 0 ? 'Precio base' : `${variant.diferenciaPrecio > 0 ? '+' : '-'}$${Math.abs(variant.diferenciaPrecio).toFixed(2)}`}</span>`;
            button.addEventListener('click', () => {
                varianteSeleccionada = variant.id;
                variantsGrid.querySelectorAll('.configuration-option').forEach(option => option.classList.toggle('selected', option === button));
                recalcularPrecioEstimado();
            });
            variantsGrid.appendChild(button);
        });
    } else {
        variantsSection.hidden = true;
    }

    const safety = [
        ...(product.alergenos || []).map(item => `${item.puedeContener ? 'Puede contener' : 'Contiene'} ${item.nombre}`),
        ...(product.etiquetasDieteticas || []).map(item => item.nombre)
    ];
    productSafetyMeta.hidden = !safety.length;
    productSafetyMeta.innerHTML = safety.map(label => `<span>${escaparHtml(label)}</span>`).join('');

    const nutrition = product.nutricion;
    productNutritionCard.hidden = false;
    if (!nutrition?.disponible) {
        productNutritionCard.innerHTML = '<strong>Información nutricional</strong><span>Datos verificados aún no disponibles para este producto. No mostramos estimaciones inventadas.</span>';
    } else {
        const labels = {
            caloriesKcal: 'Calorías', proteinG: 'Proteína', carbohydratesG: 'Carbohidratos', sugarsG: 'Azúcares',
            fatG: 'Grasa', saturatedFatG: 'Grasa saturada', fiberG: 'Fibra', sodiumMg: 'Sodio', caffeineMg: 'Cafeína'
        };
        const units = { caloriesKcal: 'kcal', sodiumMg: 'mg', caffeineMg: 'mg' };
        const values = Object.entries(nutrition.nutrientes || {})
            .filter(([, value]) => value !== null)
            .map(([key, value]) => `<span><b>${escaparHtml(labels[key] || key)}</b> ${Number(value).toLocaleString('es-MX')} ${units[key] || 'g'}</span>`)
            .join('');
        productNutritionCard.innerHTML = `
            <div><strong>Información nutricional verificada</strong><small>Por ${escaparHtml(nutrition.porcion.descripcion)} (${nutrition.porcion.cantidad} ${escaparHtml(nutrition.porcion.unidad)})</small></div>
            <div class="product-nutrition-values">${values}</div>
            <a href="${escaparHtml(nutrition.fuenteUrl)}" target="_blank" rel="noopener noreferrer">Consultar fuente</a>`;
    }

    (product.gruposModificadores || []).forEach(group => {
        const selected = new Set(group.opciones.filter(option => option.predeterminada).slice(0, Math.max(group.minimo, 1)).map(option => option.id));
        if (!selected.size && group.obligatorio && group.opciones.length) selected.add(group.opciones[0].id);
        modificadoresSeleccionados.set(group.id, selected);
        const section = document.createElement('div');
        section.className = 'cust-section modifier-group-section';
        section.dataset.groupId = group.id;
        const rule = group.obligatorio
            ? `Obligatorio · elige ${group.minimo === group.maximo ? group.minimo : `${group.minimo} a ${group.maximo}`}`
            : `Opcional · máximo ${group.maximo}`;
        section.innerHTML = `
            <div class="modifier-group-heading"><div><h4 class="cust-section-title">${escaparHtml(group.nombre)}</h4><p class="cust-section-desc">${escaparHtml(group.descripcion || '')}</p></div><span>${escaparHtml(rule)}</span></div>
            <div class="configuration-options"></div>
        `;
        const grid = section.querySelector('.configuration-options');
        group.opciones.forEach(option => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `configuration-option${selected.has(option.id) ? ' selected' : ''}`;
            button.dataset.optionId = option.id;
            button.dataset.price = option.diferenciaPrecio;
            button.innerHTML = `<strong>${escaparHtml(option.nombre)}</strong><span>${option.diferenciaPrecio ? `+$${option.diferenciaPrecio.toFixed(2)}` : 'Sin costo'}</span>`;
            button.addEventListener('click', () => toggleModificador(group, option, button, grid));
            grid.appendChild(button);
        });
        modifierGroupsContainer.appendChild(section);
    });
}

function toggleModificador(group, option, button, grid) {
    const selected = modificadoresSeleccionados.get(group.id) || new Set();
    if (selected.has(option.id)) {
        if (selected.size <= group.minimo) {
            mostrarToast(`Debes conservar al menos ${group.minimo} opción en ${group.nombre}.`, 'warning');
            return;
        }
        selected.delete(option.id);
        button.classList.remove('selected');
    } else {
        if (group.maximo === 1) {
            selected.clear();
            grid.querySelectorAll('.configuration-option').forEach(item => item.classList.remove('selected'));
        } else if (selected.size >= group.maximo) {
            mostrarToast(`Puedes elegir máximo ${group.maximo} opciones en ${group.nombre}.`, 'warning');
            return;
        }
        selected.add(option.id);
        button.classList.add('selected');
    }
    modificadoresSeleccionados.set(group.id, selected);
    recalcularPrecioEstimado();
}

async function abrirModalPersonalizacion(prod) {
    productoSeleccionado = prod;
    sugerenciasSeleccionadas = [];
    extrasSeleccionados = [];
    varianteSeleccionada = null;
    modificadoresSeleccionados = new Map();

    suggestionsGrid.innerHTML = '';
    extrasGrid.innerHTML = '';

    const desc = prod.descuento || 0;
    const precioBaseFinal = desc > 0 ? prod.precio * (1 - desc / 100) : prod.precio;

    modalProductImg.referrerPolicy = 'no-referrer';
    modalProductImg.alt = prod.nombre;
    modalProductImg.onerror = () => {
        modalProductImg.onerror = null;
        modalProductImg.src = obtenerImagenDefecto(prod.nombre);
    };
    modalProductImg.src = prod.imagen;
    modalProductCategory.textContent = prod.categoria;
    modalProductTitle.textContent = prod.nombre;
    modalProductPrice.textContent = `$${precioBaseFinal.toFixed(2)}`;

    try {
        const response = await fetch(`/api/productos/${prod.id}/complementos?${catalogContextQuery()}`);
        if (!response.ok) throw new Error('Error al cargar complementos');
        const data = await response.json();
        productoSeleccionado = { ...productoSeleccionado, ...data.productoPrincipal };
        renderizarConfiguracionProducto(productoSeleccionado);

        // Renderizar sugerencias
        if (data.sugerencias && data.sugerencias.length > 0) {
            suggestionsSection.style.display = 'block';
            data.sugerencias.forEach(sug => {
                const sugDesc = sug.descuento || 0;
                const sugPrecioFinal = sugDesc > 0 ? sug.precio * (1 - sugDesc / 100) : sug.precio;
                const estaAgotado = sug.stock !== undefined && sug.stock <= 0;

                const card = document.createElement('div');
                card.className = estaAgotado ? 'option-checkbox-card agotado' : 'option-checkbox-card';
                if (estaAgotado) {
                    card.style.opacity = '0.4';
                    card.style.cursor = 'not-allowed';
                    card.style.pointerEvents = 'none';
                }
                card.dataset.id = sug.id;
                card.dataset.precio = sugPrecioFinal;
                card.dataset.tipo = 'sugerencia';

                const stockLabel = obtenerEtiquetaStockModal(sug.stock);
                const nameLabel = `${sug.nombre}${stockLabel}`;
                const priceLabel = estaAgotado ? '+$0.00' : `+$${sugPrecioFinal.toFixed(2)}`;

                card.innerHTML = `
                    <div class="option-label-wrapper">
                        <span class="custom-chk" ${estaAgotado ? 'style="border-color:var(--border-color)"' : ''}></span>
                        <div class="option-details">
                            <span class="option-name">${nameLabel}</span>
                            <span class="option-price">${priceLabel}</span>
                        </div>
                    </div>
                `;
                
                if (!estaAgotado) {
                    card.addEventListener('click', () => toggleSugerencia(card, sug.id));
                }
                suggestionsGrid.appendChild(card);
            });
        } else {
            suggestionsSection.style.display = 'none';
        }

        // Renderizar extras disponibles filtrados por coherencia (extrasPermitidos)
        const extrasPermitidos = prod.extrasPermitidos || [];
        const extrasFiltrados = (data.extras || []).filter(ext => extrasPermitidos.includes(ext.id));

        if (extrasFiltrados.length > 0) {
            extrasSection.style.display = 'block';
            extrasFiltrados.forEach(ext => {
                const extDesc = ext.descuento || 0;
                const extPrecioFinal = extDesc > 0 ? ext.precio * (1 - extDesc / 100) : ext.precio;
                const estaAgotado = ext.stock !== undefined && ext.stock <= 0;

                const card = document.createElement('div');
                card.className = estaAgotado ? 'option-checkbox-card agotado' : 'option-checkbox-card';
                if (estaAgotado) {
                    card.style.opacity = '0.4';
                    card.style.cursor = 'not-allowed';
                    card.style.pointerEvents = 'none';
                }
                card.dataset.id = ext.id;
                card.dataset.precio = extPrecioFinal;
                card.dataset.tipo = 'extra';

                const stockLabel = obtenerEtiquetaStockModal(ext.stock);
                const nameLabel = `${ext.nombre}${stockLabel}`;
                const priceLabel = estaAgotado ? '+$0.00' : `+$${extPrecioFinal.toFixed(2)}`;

                card.innerHTML = `
                    <div class="option-label-wrapper">
                        <span class="custom-chk" ${estaAgotado ? 'style="border-color:var(--border-color)"' : ''}></span>
                        <div class="option-details">
                            <span class="option-name">${nameLabel}</span>
                            <span class="option-price">${priceLabel}</span>
                        </div>
                    </div>
                `;

                if (!estaAgotado) {
                    card.addEventListener('click', () => toggleExtra(card, ext.id));
                }
                extrasGrid.appendChild(card);
            });
        } else {
            extrasSection.style.display = 'none';
        }

        renderizarResenasDeProducto(prod);
        recalcularPrecioEstimado();
        modalOverlay.classList.add('open');
        overlayBackdrop.classList.add('open');
    } catch (error) {
        console.error(error);
        mostrarToast('Error al cargar opciones de personalización', 'error');
    }
}

// Alternar selección de sugerencia
function toggleSugerencia(cardElement, id) {
    const idx = sugerenciasSeleccionadas.indexOf(id);
    if (idx !== -1) {
        sugerenciasSeleccionadas.splice(idx, 1);
        cardElement.classList.remove('selected');
    } else {
        if (sugerenciasSeleccionadas.length >= 2) {
            mostrarToast('Máximo 2 productos recomendados adicionales por pedido.', 'warning');
            return;
        }
        sugerenciasSeleccionadas.push(id);
        cardElement.classList.add('selected');
    }
    recalcularPrecioEstimado();
}

// Alternar selección de extras
function toggleExtra(cardElement, id) {
    const idx = extrasSeleccionados.indexOf(id);
    if (idx !== -1) {
        extrasSeleccionados.splice(idx, 1);
        cardElement.classList.remove('selected');
    } else {
        extrasSeleccionados.push(id);
        cardElement.classList.add('selected');
    }
    recalcularPrecioEstimado();
}

// Recalcular el total estimado
function recalcularPrecioEstimado() {
    if (!productoSeleccionado) return;

    const desc = productoSeleccionado.descuento || 0;
    const variant = productoSeleccionado.variantes?.find(item => item.id === varianteSeleccionada);
    const precioConVariante = productoSeleccionado.precio + Number(variant?.diferenciaPrecio || 0);
    const precioBase = desc > 0 ? precioConVariante * (1 - desc / 100) : precioConVariante;

    let sumaAdicionales = 0;
    let sumaExtras = 0;
    let sumaModificadores = 0;

    document.querySelectorAll('.option-checkbox-card[data-tipo="sugerencia"].selected').forEach(card => {
        sumaAdicionales += parseFloat(card.dataset.precio);
    });

    document.querySelectorAll('.option-checkbox-card[data-tipo="extra"].selected').forEach(card => {
        sumaExtras += parseFloat(card.dataset.precio);
    });

    modifierGroupsContainer.querySelectorAll('.configuration-option.selected').forEach(button => {
        sumaModificadores += Number(button.dataset.price || 0);
    });

    const totalEstimado = precioBase + sumaAdicionales + sumaExtras + sumaModificadores;
    modalTotalEstimate.textContent = `$${totalEstimado.toFixed(2)}`;
}

// Confirmar la personalización
async function confirmarPedidoPersonalizado() {
    if (!productoSeleccionado || !usuarioIdActivo) return;

    try {
        for (const group of productoSeleccionado.gruposModificadores || []) {
            const count = modificadoresSeleccionados.get(group.id)?.size || 0;
            if (count < group.minimo || count > group.maximo) {
                throw new Error(`Selecciona entre ${group.minimo} y ${group.maximo} opciones en ${group.nombre}.`);
            }
        }
        const modifierIds = [...modificadoresSeleccionados.values()].flatMap(selected => [...selected]);
        const response = await fetch('/api/carrito/agregar-pedido', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                usuarioId: usuarioIdActivo,
                productoPrincipalId: productoSeleccionado.id,
                productosAdicionalesIds: sugerenciasSeleccionadas,
                extrasIds: extrasSeleccionados,
                varianteId: varianteSeleccionada,
                modificadoresIds: modifierIds,
                instrucciones: specialInstructions.value.trim()
            })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || 'Error al agregar pedido al carrito');
        }

        carrito = await response.json();
        renderizarCarrito();
        cerrarModal();
        window.MokkaSounds?.play('add');
        mostrarToast('Pedido personalizado agregado al carrito', 'success');
        
        if (!cartSidebar.classList.contains('open')) {
            toggleCart();
        }
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

// Cerrar el modal
function cerrarModal() {
    modalOverlay.classList.remove('open');
    if (!cartSidebar.classList.contains('open')) {
        overlayBackdrop.classList.remove('open');
    }
    productoSeleccionado = null;
    sugerenciasSeleccionadas = [];
    extrasSeleccionados = [];
    varianteSeleccionada = null;
    modificadoresSeleccionados = new Map();
}

// Alternar visibilidad del carrito
function toggleCart() {
    cartSidebar.classList.toggle('open');
    if (cartSidebar.classList.contains('open')) {
        overlayBackdrop.classList.add('open');
    } else {
        if (!modalOverlay.classList.contains('open')) {
            overlayBackdrop.classList.remove('open');
        }
    }
}

// Actualizar cantidad de un artículo
async function actualizarCantidadItem(idUnicoItem, accion) {
    if (!usuarioIdActivo) return;
    try {
        const response = await fetch('/api/carrito/actualizar-cantidad', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                usuarioId: usuarioIdActivo,
                idUnicoItem: idUnicoItem,
                accion: accion
            })
        });

        if (!response.ok) throw new Error('Error al actualizar cantidad');
        carrito = await response.json();
        renderizarCarrito();
    } catch (error) {
        console.error(error);
        mostrarToast('Error al actualizar cantidad', 'error');
    }
}

// Eliminar un artículo del carrito
async function eliminarItem(idUnicoItem) {
    if (!usuarioIdActivo) return;
    try {
        const response = await fetch(`/api/carrito/eliminar/${usuarioIdActivo}/${idUnicoItem}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error('Error al eliminar producto');
        carrito = await response.json();
        renderizarCarrito();
        mostrarToast('Artículo eliminado del carrito', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast('Error al eliminar el artículo', 'error');
    }
}

// Procesar el checkout del pedido (Abre el Modal de Pago)
async function realizarCheckout() {
    if (carrito.length === 0) {
        mostrarToast('Agrega productos para poder comprar', 'warning');
        return;
    }

    // Calcular el total actual para mostrarlo en el modal
    let total = 0;
    carrito.forEach(item => {
        const precioExtras = (item.extras || []).reduce((s, e) => s + e.precio, 0);
        const precioModificadores = (item.modificadores || []).reduce((s, modifier) => s + modifier.diferenciaPrecio * (modifier.cantidad || 1), 0);
        const precioFinalTotalItem = item.precioFinal + precioExtras + precioModificadores;
        total += precioFinalTotalItem * item.cantidad;
    });

    subtotalCheckout = Number(total.toFixed(2));
    propinaCheckout = 0;
    checkoutCoupon.value = '';
    checkoutRedeemPoints.value = '0';
    checkoutRedeemPoints.max = '0';
    checkoutRedeemPoints.disabled = false;
    checkoutPointsBalance.textContent = 'Consultando saldo...';
    claveIdempotenciaCheckout = globalThis.crypto?.randomUUID?.() || `checkout-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    try {
        const response = await fetch('/api/configuracion-comercial');
        if (!response.ok) throw new Error('No se pudo cargar la configuración comercial.');
        configuracionComercialCheckout = await response.json();
    } catch (error) {
        console.error(error);
        configuracionComercialCheckout = { moneda: 'MXN', preciosIncluyenImpuestos: true, tasaImpuesto: 0, propinasSugeridas: [0, 10, 15, 20] };
    }
    const mercadoPagoHabilitado = Boolean(configuracionComercialCheckout?.mercadoPago?.habilitado);
    metodoPagoTarjeta = mercadoPagoHabilitado ? 'Mercado Pago' : 'Tarjeta';
    pillTarjeta.textContent = mercadoPagoHabilitado ? '💳 Mercado Pago' : '🧪 Tarjeta de prueba';
    const paymentTitle = document.getElementById('cardPaymentTitle');
    const paymentDescription = document.getElementById('cardPaymentDescription');
    if (paymentTitle) paymentTitle.textContent = mercadoPagoHabilitado ? 'Pago seguro con Mercado Pago' : 'Pago seguro en modo de prueba';
    if (paymentDescription) paymentDescription.textContent = mercadoPagoHabilitado
        ? 'Te enviaremos a Mercado Pago. Mokka Lab nunca recibe ni almacena los datos de tu tarjeta.'
        : 'No introduzcas datos bancarios. Esta opción registra una transacción de prueba para desarrollo.';
    try {
        const loyaltyResponse = await fetch('/api/usuarios/fidelidad');
        const loyalty = await loyaltyResponse.json();
        if (!loyaltyResponse.ok) throw new Error(loyalty.error || 'Cuenta no registrada');
        checkoutRedeemPoints.max = loyalty.puntosDisponibles;
        checkoutRedeemPoints.disabled = false;
        checkoutPointsBalance.textContent = `${loyalty.puntosDisponibles} puntos disponibles · mínimo ${configuracionComercialCheckout.fidelidad?.minimoCanjePuntos || 10}`;
    } catch {
        checkoutPointsBalance.textContent = 'Inicia sesión con una cuenta para usar puntos.';
        checkoutRedeemPoints.disabled = true;
    }
    renderizarOpcionesPropina();
    actualizarResumenCheckout();
    await prepararContextoCheckout();

    cambiarMetodoPago(metodoPagoTarjeta);

    checkoutModalOverlay.classList.add('open');
    overlayBackdrop.classList.add('open');
}

function fechaLocalParaInput(date) {
    const offset = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

async function prepararContextoCheckout() {
    const branch = sucursalesCatalogo.find(item => item.codigo === contextoCatalogo.sucursal);
    const channel = branch?.canales.find(item => item.canal === contextoCatalogo.canal && item.modalidad === contextoCatalogo.modalidad);
    const labels = { PICKUP: 'Recoger en sucursal', DINE_IN: 'Comer aquí', DELIVERY: 'Entrega a domicilio' };
    checkoutFulfillmentSummary.textContent = labels[contextoCatalogo.modalidad] || contextoCatalogo.modalidad;
    checkoutBranchBadge.textContent = branch?.nombre || 'Sucursal';
    checkoutDeliveryFields.hidden = contextoCatalogo.modalidad !== 'DELIVERY';
    checkoutDineInFields.hidden = contextoCatalogo.modalidad !== 'DINE_IN';
    checkoutTableReference.value = '';
    checkoutOrderNotes.value = '';
    checkoutDietaryType.value = 'NONE';
    checkoutDietaryDetails.value = '';
    checkoutCrossContactAcknowledged.checked = false;
    actualizarCamposDeclaracionAlimentaria();

    if (contextoCatalogo.modalidad === 'DELIVERY') {
        try {
            const response = await fetch('/api/usuarios/direcciones');
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'No se pudieron cargar las direcciones.');
            direccionesCuenta = data;
            checkoutAddressSelect.innerHTML = data.length
                ? data.map(address => `<option value="${address.id}"${address.predeterminada ? ' selected' : ''}>${escaparHtml(address.etiqueta)} · ${escaparHtml(address.linea1)}</option>`).join('')
                : '<option value="">Agrega una dirección para continuar</option>';
            checkoutAddressHint.textContent = data.length
                ? 'Guardaremos una copia en el pedido para conservar el historial.'
                : 'Delivery requiere una dirección guardada; no se asignan zonas ficticias.';
        } catch (error) {
            checkoutAddressSelect.innerHTML = '<option value="">Direcciones no disponibles</option>';
            checkoutAddressHint.textContent = error.message;
        }
    }

    const interval = Number(configuracionComercialCheckout?.intervaloPedidosMinutos || 15);
    const lead = Number(channel?.preparacionMinutos || 0);
    const minimumTime = new Date(Math.ceil((Date.now() + lead * 60_000) / (interval * 60_000)) * interval * 60_000);
    const maximumTime = new Date(Date.now() + Number(configuracionComercialCheckout?.diasMaximosProgramacion || 7) * 86_400_000);
    checkoutScheduleMode.innerHTML = configuracionComercialCheckout?.pedidosProgramados
        ? '<option value="NOW">Lo antes posible</option><option value="SCHEDULED">Programar horario</option>'
        : '<option value="NOW">Lo antes posible</option>';
    checkoutScheduleMode.value = 'NOW';
    checkoutScheduledAt.min = fechaLocalParaInput(minimumTime);
    checkoutScheduledAt.max = fechaLocalParaInput(maximumTime);
    checkoutScheduledAt.step = String(interval * 60);
    checkoutScheduledAt.value = fechaLocalParaInput(minimumTime);
    actualizarCamposProgramacionCheckout();
}

function actualizarCamposProgramacionCheckout() {
    checkoutScheduledAtField.hidden = checkoutScheduleMode.value !== 'SCHEDULED';
}

function actualizarCamposDeclaracionAlimentaria() {
    const type = checkoutDietaryType.value;
    checkoutDietaryDetailsField.hidden = type === 'NONE';
    checkoutCrossContactField.hidden = type !== 'ALLERGY';
    if (type === 'NONE') checkoutDietaryDetails.value = '';
    if (type !== 'ALLERGY') checkoutCrossContactAcknowledged.checked = false;
}

function renderizarOpcionesPropina() {
    checkoutTipOptions.innerHTML = '';
    const options = configuracionComercialCheckout?.propinasSugeridas?.length ? configuracionComercialCheckout.propinasSugeridas : [0, 10, 15, 20];
    options.forEach(percent => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `checkout-tip-option${Number(percent) === propinaCheckout ? ' selected' : ''}`;
        button.textContent = Number(percent) === 0 ? 'Sin propina' : `${Number(percent)}%`;
        button.addEventListener('click', () => {
            propinaCheckout = Number(percent);
            renderizarOpcionesPropina();
            actualizarResumenCheckout();
        });
        checkoutTipOptions.appendChild(button);
    });
}

function actualizarResumenCheckout() {
    const config = configuracionComercialCheckout || { preciosIncluyenImpuestos: true, tasaImpuesto: 0 };
    const taxRate = Number(config.tasaImpuesto || 0);
    const tax = config.preciosIncluyenImpuestos ? subtotalCheckout - subtotalCheckout / (1 + taxRate / 100) : subtotalCheckout * taxRate / 100;
    const branch = sucursalesCatalogo.find(item => item.codigo === contextoCatalogo.sucursal);
    const channel = branch?.canales.find(item => item.canal === contextoCatalogo.canal && item.modalidad === contextoCatalogo.modalidad);
    const delivery = contextoCatalogo.modalidad === 'DELIVERY'
        ? (channel?.entregaGratisDesde != null && subtotalCheckout >= channel.entregaGratisDesde ? 0 : Number(channel?.costoEntrega || 0))
        : 0;
    const tip = subtotalCheckout * propinaCheckout / 100;
    const total = subtotalCheckout + (config.preciosIncluyenImpuestos ? 0 : tax) + delivery + tip;
    checkoutItemsSubtotal.textContent = `$${subtotalCheckout.toFixed(2)}`;
    checkoutTaxMode.textContent = config.preciosIncluyenImpuestos ? 'incluido' : 'adicional';
    checkoutTaxTotal.textContent = `$${tax.toFixed(2)}`;
    checkoutDeliveryFee.textContent = `$${delivery.toFixed(2)}`;
    checkoutTipTotal.textContent = `$${tip.toFixed(2)}`;
    checkoutTotalVal.textContent = `$${total.toFixed(2)}`;
}

// Mostrar Toast notifications flotantes
function mostrarToast(mensaje, tipo = 'info') {
    const toastContainer = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;
    
    let icon = 'ℹ️';
    if (tipo === 'success') icon = '✅';
    if (tipo === 'warning') icon = '⚠️';
    if (tipo === 'error') icon = '❌';

    toast.innerHTML = `
        <span>${icon}</span>
        <span>${mensaje}</span>
    `;

    toastContainer.appendChild(toast);

    if (tipo === 'error') window.MokkaSounds?.play('error');

    setTimeout(() => {
        toast.classList.add('fade-out');
        toast.addEventListener('transitionend', () => {
            toast.remove();
        });
    }, 3500);
}

// ==========================================
// MÓDULO DE MÉTODOS DE PAGO Y CHECKOUT SIMULADO (ESTILO APPLE)
// ==========================================
let metodoPagoActivo = 'Tarjeta';

function cambiarMetodoPago(metodo) {
    metodoPagoActivo = metodo;
    if (metodo !== 'Efectivo') {
        pillTarjeta.classList.add('active');
        pillEfectivo.classList.remove('active');
        tarjetaFormContainer.style.display = 'block';
        efectivoFormContainer.style.display = 'none';
    } else {
        pillTarjeta.classList.remove('active');
        pillEfectivo.classList.add('active');
        tarjetaFormContainer.style.display = 'none';
        efectivoFormContainer.style.display = 'block';
    }
}

function cerrarCheckoutModal() {
    checkoutModalOverlay.classList.remove('open');
    overlayBackdrop.classList.remove('open');
}

function cerrarSuccessModal() {
    successModalOverlay.classList.remove('open');
    overlayBackdrop.classList.remove('open');
    
    // Resetear offsets de trazado para la siguiente animación
    const circle = document.querySelector('.check-circle-path');
    const check = document.querySelector('.check-check-path');
    if (circle) circle.style.strokeDashoffset = '157';
    if (check) check.style.strokeDashoffset = '48';

    // Abrir modal de ticket de impresión al cerrar la pantalla de éxito
    if (ultimoPedidoProcesado) {
        abrirTicketModal(ultimoPedidoProcesado);
    }
}

// Formateadores de entradas en vivo
function formatearNumeroTarjeta(e) {
    let val = e.target.value.replace(/\D/g, '');
    let matches = val.match(/\d{1,4}/g);
    e.target.value = matches ? matches.join(' ') : '';
}

function formatearVencimientoTarjeta(e) {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 2) {
        e.target.value = val.substring(0, 2) + '/' + val.substring(2, 4);
    } else {
        e.target.value = val;
    }
}

function formatearCvvTarjeta(e) {
    e.target.value = e.target.value.replace(/\D/g, '');
}

// Procesamiento de pago final contra el backend
async function procesarPagoFinal() {
    if (!usuarioIdActivo) return;
    if (contextoCatalogo.modalidad === 'DELIVERY' && !checkoutAddressSelect.value) {
        mostrarToast('Agrega y selecciona una dirección para la entrega.', 'warning');
        return;
    }
    if (checkoutScheduleMode.value === 'SCHEDULED' && !checkoutScheduledAt.value) {
        mostrarToast('Selecciona la fecha y hora del pedido.', 'warning');
        return;
    }
    if (checkoutDietaryType.value !== 'NONE' && checkoutDietaryDetails.value.trim().length < 3) {
        mostrarToast('Describe tu alergia, intolerancia o preferencia alimentaria.', 'warning');
        checkoutDietaryDetails.focus();
        return;
    }
    if (checkoutDietaryType.value === 'ALLERGY' && !checkoutCrossContactAcknowledged.checked) {
        mostrarToast('Confirma que comprendes el riesgo de contacto cruzado para registrar la alergia.', 'warning');
        checkoutCrossContactAcknowledged.focus();
        return;
    }
    const payload = {
        usuarioId: usuarioIdActivo,
        metodoPago: metodoPagoActivo,
        propinaPorcentaje: propinaCheckout,
        cupon: checkoutCoupon.value.trim(),
        puntosCanjear: Number(checkoutRedeemPoints.value || 0),
        claveIdempotencia: claveIdempotenciaCheckout,
        direccionId: contextoCatalogo.modalidad === 'DELIVERY' ? Number(checkoutAddressSelect.value) : null,
        referenciaMesa: contextoCatalogo.modalidad === 'DINE_IN' ? checkoutTableReference.value.trim() : '',
        programadoPara: checkoutScheduleMode.value === 'SCHEDULED' ? new Date(checkoutScheduledAt.value).toISOString() : null,
        notasPedido: checkoutOrderNotes.value.trim(),
        tipoDeclaracionAlimentaria: checkoutDietaryType.value,
        detalleDeclaracionAlimentaria: checkoutDietaryDetails.value.trim(),
        reconoceContactoCruzado: checkoutCrossContactAcknowledged.checked
    };

    // Cambiar estado visual del botón
    const originalText = btnConfirmPay.textContent;
    btnConfirmPay.textContent = 'Procesando... ';
    btnConfirmPay.disabled = true;

    try {
        const response = await fetch('/api/carrito/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const err = await response.json();
            if (err.reintentarUrl) {
                const retryResponse = await fetch(err.reintentarUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `mp-retry-${Date.now()}-${Math.random().toString(16).slice(2)}` },
                    body: JSON.stringify({})
                });
                const retryData = await retryResponse.json();
                if (retryResponse.ok && retryData.checkoutMercadoPago?.url) {
                    cerrarCheckoutModal();
                    carrito = [];
                    renderizarCarrito();
                    window.location.assign(retryData.checkoutMercadoPago.url);
                    return;
                }
                throw new Error(retryData.error || err.error || 'No fue posible abrir Mercado Pago.');
            }
            throw new Error(err.error || 'Error al procesar la compra.');
        }

        const data = await response.json();
        
        // Guardar el último pedido procesado para el ticket
        ultimoPedidoProcesado = data.pedido;
        ultimoEnlaceSeguimiento = data.seguimientoUrl ? new URL(data.seguimientoUrl, location.origin).href : null;
        claveIdempotenciaCheckout = null;

        // Limpiar el carrito y cerrar vistas
        cerrarCheckoutModal();
        carrito = [];
        renderizarCarrito();
        
        // Recargar inventario para actualizar stocks en la UI
        cargarProductos();

        // Mostrar pantalla de confirmación animada estilo Apple
        if (data.checkoutMercadoPago?.url) {
            window.location.assign(data.checkoutMercadoPago.url);
            return;
        }
        mostrarPantallaExito(data.pedido, ultimoEnlaceSeguimiento);

    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    } finally {
        btnConfirmPay.textContent = originalText;
        btnConfirmPay.disabled = false;
    }
}

function mostrarPantallaExito(pedido, seguimientoUrl) {
    const successDetails = document.getElementById('successDetails');
    
    let productosHtml = '<ul style="list-style:none; padding:0; margin:0; font-size: 11px;">';
    pedido.productos.forEach(p => {
        productosHtml += `<li style="display:flex; justify-content:space-between; margin-bottom:4px;">
            <span>${p.nombre} x${p.cantidad}</span>
            <span>$${p.subtotal.toFixed(2)}</span>
        </li>`;
    });
    productosHtml += '</ul>';

    successDetails.innerHTML = `
        <p style="margin-bottom: 6px;"><strong>Folio:</strong> ${escaparHtml(pedido.folio || `#${pedido.id}`)}</p>
        <p style="margin-bottom: 6px;"><strong>Método de Pago:</strong> ${pedido.metodoPago}</p>
        <p style="margin-bottom: 6px;"><strong>Modalidad:</strong> ${escaparHtml(({ PICKUP: 'Recoger', DINE_IN: 'Comer aquí', DELIVERY: 'Entrega a domicilio' })[pedido.modalidad] || pedido.modalidad)}</p>
        ${pedido.programadoPara ? `<p style="margin-bottom: 6px;"><strong>Programado:</strong> ${new Date(pedido.programadoPara).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</p>` : ''}
        ${pedido.prometidoPara ? `<p style="margin-bottom: 6px;"><strong>Promesa:</strong> ${new Date(pedido.prometidoPara).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</p>` : ''}
        ${pedido.contextoEntrega?.type === 'DELIVERY' ? `<p style="margin-bottom: 6px;"><strong>Entrega:</strong> ${escaparHtml(pedido.contextoEntrega.label)} · ${escaparHtml(pedido.contextoEntrega.line1)}</p>` : ''}
        ${pedido.contextoEntrega?.tableReference ? `<p style="margin-bottom: 6px;"><strong>Referencia:</strong> ${escaparHtml(pedido.contextoEntrega.tableReference)}</p>` : ''}
        <p style="margin-bottom: 10px; border-bottom: 1px dashed var(--border-color); padding-bottom: 6px;"></p>
        ${productosHtml}
        ${pedido.desglose ? `<div style="margin-top:8px;color:var(--text-muted);"><div style="display:flex;justify-content:space-between;"><span>Envío</span><span>$${pedido.desglose.envio.toFixed(2)}</span></div><div style="display:flex;justify-content:space-between;"><span>Propina</span><span>$${pedido.desglose.propina.toFixed(2)}</span></div></div>` : ''}
        <p style="margin-top: 10px; font-weight:700; display:flex; justify-content:space-between; font-size:13px; color:var(--primary);">
            <span>Total Cobrado</span>
            <span>$${pedido.total.toFixed(2)}</span>
        </p>
    `;

    successModalOverlay.classList.add('open');
    overlayBackdrop.classList.add('open');
    btnSuccessTracking.hidden = !seguimientoUrl;
    window.MokkaSounds?.play('purchase');

    // Activar animación stroke SVG
    setTimeout(() => {
        const circle = document.querySelector('.check-circle-path');
        const check = document.querySelector('.check-check-path');
        if (circle) circle.style.strokeDashoffset = '0';
        if (check) check.style.strokeDashoffset = '0';
    }, 100);
}

// Función para inicializar Google Sign-In y renderizar el botón nativo
function inicializarGoogleSignIn() {
    // ID de cliente oficial de Google Cloud Console
    const GOOGLE_CLIENT_ID = '58520003125-134bprha3mlgvl998n0jj51vqlnjttkl.apps.googleusercontent.com';

    if (typeof google !== 'undefined' && google.accounts && google.accounts.id) {
        google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleCredentialResponse
        });

        google.accounts.id.renderButton(
            document.getElementById('buttonDiv'),
            { 
                theme: 'filled_blue', // filled_blue o outline para modo oscuro
                size: 'large', 
                text: 'signin_with', 
                shape: 'pill' 
            }
        );
    } else {
        // Si el script del SDK aún no termina de cargar, reintentar brevemente
        setTimeout(inicializarGoogleSignIn, 150);
    }
}

function actualizarAvatarUsuario(usuario) {
    const profileAvatarImg = document.getElementById('profileAvatarImg');
    if (!profileAvatarImg) return;
    const fallback = 'img/user-avatar.svg';
    profileAvatarImg.alt = usuario?.nombre ? `Foto de perfil de ${usuario.nombre}` : 'Perfil de usuario';
    profileAvatarImg.onerror = () => {
        profileAvatarImg.onerror = null;
        profileAvatarImg.src = fallback;
        profileAvatarImg.classList.add('is-fallback');
    };
    profileAvatarImg.classList.toggle('is-fallback', !usuario?.foto);
    profileAvatarImg.src = usuario?.foto || fallback;
}

async function activarSesionUsuario(usuario) {
    usuarioIdActivo = usuario.id;
    localStorage.setItem('usuario_sesion', JSON.stringify(usuario));

    const accessModalOverlay = document.getElementById('accessModalOverlay');
    const storefrontContent = document.getElementById('storefrontContent');
    const loginTriggerBtn = document.getElementById('loginTriggerBtn');
    const userAvatarContainer = document.getElementById('userAvatarContainer');

    loginTriggerBtn.style.display = 'none';
    userAvatarContainer.style.display = 'flex';
    actualizarAvatarUsuario(usuario);
    accessModalOverlay.classList.remove('open');
    storefrontContent.classList.remove('blurred');

    await sincronizarContextoCarrito().catch(error => mostrarToast(error.message, 'error'));
    await cargarCarrito();
    await cargarProductos();
}

async function copiarEnlaceSeguimiento(url) {
    try {
        await navigator.clipboard.writeText(url);
        mostrarToast('Enlace seguro copiado.', 'success');
    } catch {
        const input = document.createElement('textarea');
        input.value = url;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
        mostrarToast('Enlace seguro copiado.', 'success');
    }
}

async function renovarEnlaceSeguimiento(orderId, button) {
    const original = button.textContent;
    button.disabled = true;
    button.textContent = 'Creando…';
    try {
        const response = await fetch(`/api/pedidos/${orderId}/seguimiento-token/renovar`, { method: 'POST' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo crear el enlace.');
        await copiarEnlaceSeguimiento(new URL(data.seguimientoUrl, location.origin).href);
        button.textContent = 'Enlace copiado';
    } catch (error) {
        mostrarToast(error.message, 'error');
        button.textContent = original;
    } finally {
        button.disabled = false;
    }
}

async function repetirPedido(orderId, button) {
    const original = button.textContent;
    button.disabled = true;
    button.textContent = 'Reconstruyendo…';
    try {
        const response = await fetch(`/api/pedidos/${orderId}/repetir`, { method: 'POST' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo repetir el pedido.');
        carrito = data.carrito || [];
        contextoCatalogo = {
            sucursal: data.contexto?.sucursalCodigo || contextoCatalogo.sucursal,
            canal: data.contexto?.canal || contextoCatalogo.canal,
            modalidad: data.contexto?.modalidad || contextoCatalogo.modalidad,
        };
        localStorage.setItem('catalog_context', JSON.stringify(contextoCatalogo));
        updateCatalogContextUi();
        renderizarCarrito();
        cerrarHistorialModal();
        cartSidebar.classList.add('open');
        overlayBackdrop.classList.add('open');
        await Promise.all([cargarCategoriasCatalogo(), cargarProductos()]);
        const warnings = data.advertencias || [];
        mostrarToast(warnings.length
            ? `Pedido actualizado. ${warnings[0]}${warnings.length > 1 ? ` (+${warnings.length - 1} avisos)` : ''}`
            : 'Pedido agregado con precios y disponibilidad actuales.', warnings.length ? 'warning' : 'success');
    } catch (error) {
        mostrarToast(error.message, 'error');
        button.textContent = original;
    } finally {
        button.disabled = false;
    }
}

async function procesarAccesoLocal(registrar) {
    const nameInput = document.getElementById('localAuthName');
    const emailInput = document.getElementById('localAuthEmail');
    const passwordInput = document.getElementById('localAuthPassword');
    const errorElement = document.getElementById('localAuthError');
    const endpoint = registrar ? '/api/usuarios/registro' : '/api/usuarios/login';
    const payload = {
        email: emailInput.value.trim(),
        contrasena: passwordInput.value
    };
    if (registrar) payload.nombre = nameInput.value.trim();

    errorElement.textContent = '';
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Idempotency-Key': claveIdempotenciaCheckout },
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (!response.ok || !data.usuario) throw new Error(data.error || 'No fue posible iniciar sesión.');
        await activarSesionUsuario(data.usuario);
        mostrarToast(registrar ? 'Cuenta creada correctamente.' : `¡Bienvenido, ${data.usuario.nombre}!`, 'success');
    } catch (error) {
        errorElement.textContent = error.message;
    }
}

// Callback de Google para procesar el token de acceso exitoso
async function handleCredentialResponse(response) {
    const payload = parseJwt(response.credential);
    if (!payload) {
        mostrarToast('Error al decodificar las credenciales de Google.', 'error');
        return;
    }

    try {
        const syncResponse = await fetch('/api/usuarios/sesion', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Idempotency-Key': claveIdempotenciaCheckout },
            body: JSON.stringify({ tipo: 'usuario', idToken: response.credential })
        });
        const resData = await syncResponse.json();
        if (!syncResponse.ok || !resData.usuario) {
            throw new Error(resData.error || 'No se pudo crear una sesión verificada.');
        }

        await activarSesionUsuario(resData.usuario);
        mostrarToast(`¡Bienvenido, ${resData.usuario.nombre}!`, 'success');
    } catch (error) {
        console.error('Error al sincronizar sesión de Google:', error);
        mostrarToast(error.message, 'error');
    }
}

// Decodificación nativa de JWT en el cliente
function parseJwt(token) {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(jsonPayload);
    } catch (e) {
        console.error('Error al decodificar JWT:', e);
        return null;
    }
}

// Función para inicializar y sincronizar sesión con el backend
async function inicializarSesionYCarrito() {
    verificarAccesoInicial();

    const sesion = localStorage.getItem('usuario_sesion');
    if (!sesion) return;

    try {
        const datos = JSON.parse(sesion);
        let response;
        if (datos.tipo === 'invitado') {
            response = await fetch('/api/usuarios/sesion', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tipo: 'invitado' })
            });
        } else {
            response = await fetch('/api/usuarios/sesion');
        }
        const result = await response.json();
        if (!response.ok || !result.usuario) throw new Error(result.error || 'La sesión expiró.');
        usuarioIdActivo = result.usuario.id;
        localStorage.setItem('usuario_sesion', JSON.stringify(result.usuario));
        if (result.usuario.tipo === 'usuario') actualizarAvatarUsuario(result.usuario);
        await sincronizarContextoCarrito().catch(error => mostrarToast(error.message, 'error'));
        await cargarCarrito();
        await cargarProductos();
    } catch (error) {
        console.error(error);
        localStorage.removeItem('usuario_sesion');
        usuarioIdActivo = null;
        verificarAccesoInicial();
    }
}

// Función para verificar el acceso inicial al cargar
function verificarAccesoInicial() {
    const sesion = localStorage.getItem('usuario_sesion');
    const accessModalOverlay = document.getElementById('accessModalOverlay');
    const storefrontContent = document.getElementById('storefrontContent');
    const loginTriggerBtn = document.getElementById('loginTriggerBtn');
    const userAvatarContainer = document.getElementById('userAvatarContainer');

    if (!sesion) {
        // Mostrar modal de acceso y difuminar el storefront
        accessModalOverlay.classList.add('open');
        storefrontContent.classList.add('blurred');
        inicializarGoogleSignIn();
    } else {
        let datos;
        try {
            datos = JSON.parse(sesion);
        } catch {
            localStorage.removeItem('usuario_sesion');
            verificarAccesoInicial();
            return;
        }
        if (datos.tipo === 'usuario') {
            // Usuario con sesión iniciada
            loginTriggerBtn.style.display = 'none';
            userAvatarContainer.style.display = 'flex';
            actualizarAvatarUsuario(datos);
        } else {
            // Usuario invitado (avatar gris)
            loginTriggerBtn.style.display = 'flex';
            userAvatarContainer.style.display = 'none';
        }
    }
}

// Configurar los eventos para el modal de login/invitado
function setupAccessModalListeners() {
    const accessModalOverlay = document.getElementById('accessModalOverlay');
    const storefrontContent = document.getElementById('storefrontContent');
    const btnAccessGuest = document.getElementById('btnAccessGuest');
    const loginTriggerBtn = document.getElementById('loginTriggerBtn');
    const userAvatarContainer = document.getElementById('userAvatarContainer');
    const btnLocalLogin = document.getElementById('btnLocalLogin');
    const btnLocalRegister = document.getElementById('btnLocalRegister');
    const btnForgotPassword = document.getElementById('btnForgotPassword');
    const btnCancelPasswordReset = document.getElementById('btnCancelPasswordReset');
    const btnRequestPasswordReset = document.getElementById('btnRequestPasswordReset');
    const btnCompletePasswordReset = document.getElementById('btnCompletePasswordReset');

    btnLocalLogin.addEventListener('click', () => procesarAccesoLocal(false));
    btnLocalRegister.addEventListener('click', () => procesarAccesoLocal(true));
    btnForgotPassword.addEventListener('click', () => mostrarRecuperacionContrasena(true));
    btnCancelPasswordReset.addEventListener('click', () => mostrarRecuperacionContrasena(false));
    btnRequestPasswordReset.addEventListener('click', solicitarRecuperacionContrasena);
    btnCompletePasswordReset.addEventListener('click', completarRecuperacionContrasena);

    // Manejar el botón de Continuar como Invitado
    btnAccessGuest.addEventListener('click', async () => {
        try {
            const response = await fetch('/api/usuarios/sesion', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tipo: 'invitado' })
            });
            const data = await response.json();
            if (!response.ok || !data.usuario) throw new Error(data.error || 'No se pudo iniciar como invitado');

            usuarioIdActivo = data.usuario.id;
            localStorage.setItem('usuario_sesion', JSON.stringify(data.usuario));
            loginTriggerBtn.style.display = 'flex';
            userAvatarContainer.style.display = 'none';
            accessModalOverlay.classList.remove('open');
            storefrontContent.classList.remove('blurred');
            await sincronizarContextoCarrito().catch(error => mostrarToast(error.message, 'error'));
            await cargarCarrito();
            await cargarProductos();
            mostrarToast('Acceso como invitado concedido', 'success');
        } catch (error) {
            console.error(error);
            mostrarToast(error.message, 'error');
        }
    });

    // Permitir volver a abrir el modal de acceso desde el botón de la barra
    loginTriggerBtn.addEventListener('click', () => {
        accessModalOverlay.classList.add('open');
        storefrontContent.classList.add('blurred');
        inicializarGoogleSignIn();
    });

    // Abrir el historial de pedidos al hacer clic sobre el avatar circular
    userAvatarContainer.addEventListener('click', () => {
        abrirHistorialModal();
    });
}

// =========================================================================
// MÓDULOS DE INTERACCIÓN: LIKES, FAVORITOS, RESEÑAS Y BUZÓN DE SUGERENCIAS
// =========================================================================

// Likes y favoritos se leen desde PostgreSQL junto con el catálogo.
function esFavorito(id) {
    return Boolean(productos.find(prod => prod.id === id)?.favoritedByMe);
}

function mostrarRecuperacionContrasena(show) {
    document.querySelector('.local-auth-form').hidden = show;
    document.getElementById('passwordRecoveryForm').hidden = !show;
    document.getElementById('btnAccessGuest').hidden = show;
    document.getElementById('recoveryError').textContent = '';
    if (show) document.getElementById('recoveryEmail').focus();
}

async function solicitarRecuperacionContrasena() {
    const email = document.getElementById('recoveryEmail').value.trim();
    const errorElement = document.getElementById('recoveryError');
    errorElement.textContent = '';
    try {
        const response = await fetch('/api/usuarios/contrasena/solicitar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo solicitar la recuperación.');
        document.getElementById('recoveryResetFields').hidden = false;
        if (data.tokenDesarrollo) document.getElementById('recoveryToken').value = data.tokenDesarrollo;
        mostrarToast(data.mensaje, 'success');
    } catch (error) {
        errorElement.textContent = error.message;
    }
}

async function completarRecuperacionContrasena() {
    const errorElement = document.getElementById('recoveryError');
    errorElement.textContent = '';
    try {
        const response = await fetch('/api/usuarios/contrasena/restablecer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                token: document.getElementById('recoveryToken').value.trim(),
                contrasena: document.getElementById('recoveryNewPassword').value
            })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo actualizar la contraseña.');
        mostrarToast(data.mensaje, 'success');
        document.getElementById('recoveryResetFields').hidden = true;
        document.getElementById('recoveryToken').value = '';
        document.getElementById('recoveryNewPassword').value = '';
        mostrarRecuperacionContrasena(false);
    } catch (error) {
        errorElement.textContent = error.message;
    }
}

function haDadoLike(id) {
    return Boolean(productos.find(prod => prod.id === id)?.likedByMe);
}

// Un usuario autenticado puede dar o retirar un único like.
async function darLike(event, id) {
    event.stopPropagation();
    try {
        const response = await fetch(`/api/productos/${id}/like`, { method: 'POST' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Error al registrar tu voto');
        const product = productos.find(prod => prod.id === id);
        if (product) {
            product.likes = data.likes;
            product.likedByMe = data.liked;
        }
        filtrarProductos();
        window.MokkaSounds?.play(data.liked ? 'like' : 'toggle');
        mostrarToast(data.liked ? '¡Gracias por tu voto!' : 'Like retirado', data.liked ? 'success' : 'info');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

// Acción de Guardar/Quitar de Favoritos
async function toggleFavorito(event, id) {
    event.stopPropagation();
    try {
        const response = await fetch(`/api/productos/${id}/favorito`, { method: 'POST' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo actualizar el favorito');
        const product = productos.find(prod => prod.id === id);
        if (product) product.favoritedByMe = data.favorite;
        filtrarProductos();
        window.MokkaSounds?.play(data.favorite ? 'favorite' : 'toggle');
        mostrarToast(data.favorite ? '¡Guardado en tus favoritos!' : 'Eliminado de tus favoritos', data.favorite ? 'success' : 'info');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

// Manejo del sistema de Estrellas para Reseñas
let calificacionSeleccionada = 0;

function setupRatingStars() {
    const stars = document.querySelectorAll('.star-input');
    stars.forEach(star => {
        // Clonar y reemplazar para eliminar listeners anteriores si el modal se abre múltiples veces
        const newStar = star.cloneNode(true);
        star.parentNode.replaceChild(newStar, star);
        
        newStar.addEventListener('click', (e) => {
            calificacionSeleccionada = parseInt(e.target.dataset.rating);
            actualizarEstrellasVisuales(calificacionSeleccionada);
        });
    });
}

function actualizarEstrellasVisuales(rating) {
    const stars = document.querySelectorAll('.star-input');
    stars.forEach((star, index) => {
        if (index < rating) {
            star.style.color = '#FF9F0A'; // Apple System Orange
        } else {
            star.style.color = 'var(--text-secondary)';
        }
    });
}

// Cargar y mostrar Reseñas en el Modal de Personalización
function renderizarResenasDeProducto(prod) {
    const container = document.getElementById('reviewsListContainer');
    if (!container) return;
    
    container.innerHTML = '';
    setupRatingStars();
    calificacionSeleccionada = 0;
    actualizarEstrellasVisuales(0);
    
    const commentInput = document.getElementById('reviewCommentInput');
    if (commentInput) commentInput.value = '';

    if (prod.reseñas && prod.reseñas.length > 0) {
        prod.reseñas.forEach(r => {
            const dateStr = new Date(r.fecha).toLocaleDateString();
            const starsMarkup = '★'.repeat(r.calificacion) + '☆'.repeat(5 - r.calificacion);
            
            const userImg = r.foto
                ? `<img class="secure-avatar-image" src="${escaparHtml(r.foto)}" alt="Foto de ${escaparHtml(r.usuario)}" width="24" height="24" decoding="async" referrerpolicy="no-referrer" style="border-radius: 50%; object-fit: cover;">`
                : `<img src="img/user-avatar.svg" alt="" width="24" height="24" style="border-radius: 50%; object-fit: cover;">`;
            
            const item = document.createElement('div');
            item.className = 'review-item';
            item.style.cssText = 'background: rgba(255, 255, 255, 0.02); border: 1px solid var(--border-color); padding: 8px 12px; border-radius: 8px; display: flex; gap: 10px; align-items: start; font-size: 12px; line-height: 1.4;';
            item.innerHTML = `
                ${userImg}
                <div style="flex:1;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
                        <span style="font-weight: 600; color: var(--text-primary);">${escaparHtml(r.usuario)}</span>
                        <span style="color: #FF9F0A; font-size: 10px;">${starsMarkup}</span>
                    </div>
                    <p style="color: var(--text-secondary); margin-bottom: 2px;">${escaparHtml(r.comentario)}</p>
                    <span style="font-size: 9px; color: rgba(255,255,255,0.3);">${dateStr}</span>
                </div>
            `;
            container.appendChild(item);
        });
    } else {
        container.innerHTML = `
            <div style="text-align: center; color: var(--text-secondary); font-size: 12px; padding: 15px;">
                Aún no hay reseñas. ¡Sé el primero en opinar!
            </div>
        `;
    }
}

// Enviar Reseña al Backend
async function enviarReseña() {
    if (!productoSeleccionado) return;
    const input = document.getElementById('reviewCommentInput');
    const comentario = input ? input.value.trim() : '';
    
    if (calificacionSeleccionada === 0) {
        mostrarToast('Por favor, selecciona una calificación con estrellas.', 'warning');
        return;
    }

    // Obtener sesión activa del LocalStorage para identificar al usuario
    const sesion = localStorage.getItem('usuario_sesion');
    let usuario = 'Invitado';
    let foto = '';

    if (sesion) {
        const datos = JSON.parse(sesion);
        if (datos.tipo === 'usuario') {
            usuario = datos.nombre;
            foto = datos.foto;
        }
    }

    try {
        const response = await fetch(`/api/productos/${productoSeleccionado.id}/resenas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                usuario,
                foto,
                estrellas: calificacionSeleccionada,
                calificacion: calificacionSeleccionada,
                comentario
            })
        });

        if (response.ok) {
            const data = await response.json();
            
            // Limpiar campo de texto
            if (input) input.value = '';
            
            // Actualizar catálogo en memoria del cliente
            const pIndex = productos.findIndex(p => p.id === productoSeleccionado.id);
            if (pIndex !== -1) {
                productos[pIndex].resenas = data.resenas;
                productos[pIndex].reseñas = data.reseñas;
                productoSeleccionado = productos[pIndex];
            }
            
            // Refrescar el listado de reseñas en la vista del modal
            renderizarResenasDeProducto(productoSeleccionado);
            mostrarToast('¡Tu reseña ha sido publicada!', 'success');
        } else {
            mostrarToast('Error al enviar la reseña.', 'error');
        }
    } catch (e) {
        console.error(e);
        mostrarToast('Error de conexión con el servidor', 'error');
    }
}

// Lógica del Buzón de Sugerencias
function abrirBuzonSugerencias() {
    const overlay = document.getElementById('suggestionsModalOverlay');
    if (overlay) overlay.classList.add('open');
}

function cerrarBuzonSugerencias() {
    const overlay = document.getElementById('suggestionsModalOverlay');
    if (overlay) {
        overlay.classList.remove('open');
        const textarea = document.getElementById('sugerenciaTextarea');
        if (textarea) textarea.value = '';
    }
}

async function enviarSugerencia() {
    const textarea = document.getElementById('sugerenciaTextarea');
    const comentario = textarea ? textarea.value.trim() : '';

    if (!comentario) {
        mostrarToast('Por favor, escribe un comentario antes de enviar.', 'warning');
        return;
    }

    try {
        const response = await fetch('/api/sugerencias', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ comentario })
        });

        if (response.ok) {
            mostrarToast('¡Sugerencia enviada! Agradecemos tu retroalimentación.', 'success');
            cerrarBuzonSugerencias();
        } else {
            mostrarToast('Error al enviar la sugerencia.', 'error');
        }
    } catch (e) {
        console.error(e);
        mostrarToast('Error de conexión al enviar sugerencia', 'error');
    }
}

// Renderizar esqueletos de carga animados para el catálogo
function mostrarSkeletons() {
    productsGrid.innerHTML = '';
    for (let i = 0; i < 6; i++) {
        const skeletonCard = document.createElement('div');
        skeletonCard.className = 'skeleton-card';
        skeletonCard.innerHTML = `
            <div class="skeleton-img"></div>
            <div class="skeleton-info">
                <div class="skeleton-line skeleton-category"></div>
                <div class="skeleton-line skeleton-title"></div>
                <div class="skeleton-line skeleton-desc"></div>
                <div class="skeleton-line skeleton-footer"></div>
            </div>
        `;
        productsGrid.appendChild(skeletonCard);
    }
}

// Abrir modal de ticket de caja (80mm)
function abrirTicketModal(pedido) {
    const printTicketArea = document.getElementById('printTicketArea');
    const ticketModalOverlay = document.getElementById('ticketModalOverlay');
    const overlayBackdrop = document.getElementById('overlayBackdrop');

    if (!printTicketArea || !ticketModalOverlay) return;

    const fechaStr = new Date(pedido.fecha).toLocaleString();
    let productosHtml = '';
    pedido.productos.forEach(p => {
        const nombreTruncado = p.nombre.padEnd(24).substring(0, 24);
        const qtyStr = p.cantidad.toString().padStart(2);
        const subtotalStr = `$${p.subtotal.toFixed(2)}`.padStart(8);
        productosHtml += `${nombreTruncado} ${qtyStr} ${subtotalStr}\n`;
    });

    printTicketArea.innerHTML = `
<pre style="margin: 0; font-size: 12px; line-height: 1.3;">
      *** MOKKA LAB ***
     Cafetería de Especialidad
  Calle de la Innovación #100
================================
Ticket ID: #${pedido.id}
Fecha: ${fechaStr}
Pago: ${pedido.metodoPago}
Email: ${pedido.email || 'Invitado'}
--------------------------------
Detalle          Cant    Subtotal
--------------------------------
${productosHtml}--------------------------------
TOTAL COBRADO:        $${pedido.total.toFixed(2)}
================================
      ¡Gracias por tu compra!
        Disfruta tu café
</pre>
    `;

    ticketModalOverlay.classList.add('open');
    overlayBackdrop.classList.add('open');
}

// Cerrar modal de ticket
function cerrarTicketModal() {
    const ticketModalOverlay = document.getElementById('ticketModalOverlay');
    const overlayBackdrop = document.getElementById('overlayBackdrop');
    if (ticketModalOverlay) ticketModalOverlay.classList.remove('open');
    if (overlayBackdrop) overlayBackdrop.classList.remove('open');
    ultimoPedidoProcesado = null;
}

// Imprimir ticket nativamente
function imprimirTicket() {
    window.print();
}

function setupAccountCenterListeners() {
    document.querySelectorAll('[data-account-tab]').forEach(button => {
        button.addEventListener('click', () => activarTabCuenta(button.dataset.accountTab));
    });
    document.getElementById('profileForm').addEventListener('submit', guardarPerfilCuenta);
    document.getElementById('btnResendVerification').addEventListener('click', reenviarVerificacionCuenta);
    document.getElementById('btnExportPrivacyData').addEventListener('click', () => window.location.assign('/api/usuarios/privacidad/exportar'));
    document.getElementById('btnShowDeleteAccount').addEventListener('click', () => { document.getElementById('deleteAccountForm').hidden=false; document.getElementById('deleteAccountConfirmation').focus(); });
    document.getElementById('btnCancelDeleteAccount').addEventListener('click', () => { document.getElementById('deleteAccountForm').reset(); document.getElementById('deleteAccountForm').hidden=true; });
    document.getElementById('deleteAccountForm').addEventListener('submit', eliminarCuentaPrivacidad);
    document.getElementById('btnNewAddress').addEventListener('click', () => mostrarFormularioDireccion());
    document.getElementById('btnCancelAddress').addEventListener('click', ocultarFormularioDireccion);
    document.getElementById('addressForm').addEventListener('submit', guardarDireccionCuenta);
    document.getElementById('addressesContainer').addEventListener('click', manejarAccionDireccion);
    document.getElementById('supportTicketForm').addEventListener('submit', crearTicketSoporte);
    document.getElementById('supportTicketsContainer').addEventListener('click', responderTicketSoporte);
    document.getElementById('notificationPreferencesForm').addEventListener('submit', guardarPreferenciasNotificaciones);
    document.getElementById('btnReloadNotifications').addEventListener('click', cargarNotificacionesCuenta);
    document.getElementById('notificationsContainer').addEventListener('click', leerNotificacionCuenta);
}

async function activarTabCuenta(tab) {
    document.querySelectorAll('[data-account-tab]').forEach(button => button.classList.toggle('active', button.dataset.accountTab === tab));
    document.querySelectorAll('.account-panel').forEach(panel => panel.classList.remove('active'));
    const panel = document.getElementById(`accountPanel${tab.charAt(0).toUpperCase()}${tab.slice(1)}`);
    if (panel) panel.classList.add('active');
    if (tab === 'profile') await cargarPerfilCuenta();
    if (tab === 'addresses') await cargarDireccionesCuenta();
    if (tab === 'support') await cargarTicketsSoporte();
    if (tab === 'notifications') await cargarCentroNotificaciones();
}

async function cargarCentroNotificaciones() {
    await Promise.all([cargarPreferenciasNotificaciones(), cargarNotificacionesCuenta()]);
}

async function cargarPreferenciasNotificaciones() {
    try {
        const response = await fetch('/api/usuarios/notificaciones/preferencias');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudieron cargar tus preferencias.');
        document.getElementById('notificationInApp').checked = Boolean(data.enAplicacion);
        document.getElementById('notificationEmail').checked = Boolean(data.correo);
        document.getElementById('notificationOrders').checked = Boolean(data.pedidos);
        document.getElementById('notificationDeliveries').checked = Boolean(data.entregas);
        document.getElementById('notificationSupport').checked = Boolean(data.soporte);
        document.getElementById('notificationMarketing').checked = Boolean(data.marketing);
    } catch (error) { mostrarToast(error.message, 'error'); }
}

async function guardarPreferenciasNotificaciones(event) {
    event.preventDefault();
    try {
        const response = await fetch('/api/usuarios/notificaciones/preferencias', { method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ enAplicacion:document.getElementById('notificationInApp').checked, correo:document.getElementById('notificationEmail').checked, pedidos:document.getElementById('notificationOrders').checked, entregas:document.getElementById('notificationDeliveries').checked, soporte:document.getElementById('notificationSupport').checked, marketing:document.getElementById('notificationMarketing').checked }) });
        const data = await response.json(); if(!response.ok) throw new Error(data.error||'No se pudieron guardar las preferencias.');
        mostrarToast('Preferencias de avisos actualizadas.', 'success');
    } catch(error){ mostrarToast(error.message,'error'); }
}

async function cargarNotificacionesCuenta() {
    const container=document.getElementById('notificationsContainer');
    container.innerHTML='<div class="account-loading">Sincronizando avisos…</div>';
    try {
        const response=await fetch('/api/usuarios/notificaciones'); const data=await response.json();
        if(!response.ok) throw new Error(data.error||'No se pudieron cargar los avisos.');
        const unread=data.filter(item=>!item.leida).length;
        document.getElementById('notificationUnreadSummary').textContent=unread?`${unread} sin leer`:'Todo está al día';
        container.innerHTML=data.length?data.map(item=>`<article class="notification-card ${item.leida?'read':'unread'}"><div class="notification-card-head"><span>${escaparHtml(item.tipo.replaceAll('_',' '))}</span><time>${new Date(item.fecha).toLocaleString('es-MX')}</time></div><strong>${escaparHtml(item.asunto||'Actualización Mokka Lab')}</strong><p>${escaparHtml(item.mensaje)}</p>${!item.leida?`<button class="account-secondary-button" data-notification-read="${item.id}">Marcar como leído</button>`:''}</article>`).join(''):'<div class="empty-cart-msg">Todavía no tienes avisos.</div>';
    } catch(error){ container.innerHTML=`<div class="account-error">${escaparHtml(error.message)}</div>`; }
}

async function leerNotificacionCuenta(event) {
    const button=event.target.closest('[data-notification-read]'); if(!button) return;
    try { const response=await fetch(`/api/usuarios/notificaciones/${button.dataset.notificationRead}/leer`,{method:'POST'}); const data=await response.json(); if(!response.ok) throw new Error(data.error||'No se pudo actualizar el aviso.'); await cargarNotificacionesCuenta(); } catch(error){ mostrarToast(error.message,'error'); }
}

async function cargarTicketsSoporte() {
    const container = document.getElementById('supportTicketsContainer');
    container.innerHTML = '<div class="account-loading">Cargando tickets…</div>';
    try {
        const response = await fetch('/api/soporte/tickets'); const tickets = await response.json();
        if (!response.ok) throw new Error(tickets.error || 'No se pudieron cargar los tickets.');
        container.innerHTML = tickets.length ? tickets.map(ticket => `<article class="support-ticket-card"><div class="support-ticket-head"><div><small>${escaparHtml(ticket.folio)} · ${ticket.tipo}</small><strong>${escaparHtml(ticket.asunto)}</strong></div><span class="support-status status-${ticket.estado.toLowerCase()}">${ticket.estado}</span></div><p>${escaparHtml(ticket.descripcion)}</p><div class="support-sla"><span>Prioridad ${ticket.prioridad}</span><span>SLA ${ticket.slaEstado}</span></div><div class="support-messages">${ticket.mensajes.map(message => `<div><strong>${escaparHtml(message.autor?.nombre || 'Sistema')}</strong><span>${escaparHtml(message.texto)}</span></div>`).join('')}</div>${ticket.estado !== 'CLOSED' ? `<button class="account-secondary-button" data-support-reply="${ticket.id}">Responder</button>` : ''}</article>`).join('') : '<div class="empty-cart-msg">No tienes tickets abiertos.</div>';
    } catch (error) { container.innerHTML = `<div class="account-error">${escaparHtml(error.message)}</div>`; }
}

async function crearTicketSoporte(event) {
    event.preventDefault();
    try {
        const response = await fetch('/api/soporte/tickets', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ tipo:document.getElementById('supportTicketType').value, pedidoId:document.getElementById('supportTicketOrder').value || null, asunto:document.getElementById('supportTicketSubject').value, descripcion:document.getElementById('supportTicketDescription').value }) });
        const data = await response.json(); if(!response.ok) throw new Error(data.error||'No se pudo crear el ticket.'); event.currentTarget.reset(); await cargarTicketsSoporte(); mostrarToast(`Ticket ${data.folio} creado.`, 'success');
    } catch(error){ mostrarToast(error.message,'error'); }
}

async function responderTicketSoporte(event) {
    const button = event.target.closest('[data-support-reply]'); if(!button) return;
    const mensaje = prompt('Escribe tu respuesta:'); if(!mensaje?.trim()) return;
    try { const response=await fetch(`/api/soporte/tickets/${button.dataset.supportReply}/mensajes`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mensaje:mensaje.trim()})}); const data=await response.json(); if(!response.ok) throw new Error(data.error||'No se pudo responder.'); await cargarTicketsSoporte(); mostrarToast('Respuesta enviada.','success'); } catch(error){ mostrarToast(error.message,'error'); }
}

async function cargarPerfilCuenta() {
    try {
        const response = await fetch('/api/usuarios/perfil');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo cargar el perfil.');
        const profile = data.perfil;
        document.getElementById('profileName').value = profile.nombre || '';
        document.getElementById('profileEmail').value = profile.email || '';
        document.getElementById('profilePhone').value = profile.telefono || '';
        document.getElementById('profileLocale').value = profile.idioma || 'es-MX';
        document.getElementById('profileMarketing').checked = Boolean(profile.marketing);
        document.getElementById('emailVerificationBanner').hidden = profile.correoVerificado || profile.proveedor === 'GOOGLE';
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

async function guardarPerfilCuenta(event) {
    event.preventDefault();
    try {
        const response = await fetch('/api/usuarios/perfil', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nombre: document.getElementById('profileName').value.trim(),
                telefono: document.getElementById('profilePhone').value.trim(),
                idioma: document.getElementById('profileLocale').value,
                marketing: document.getElementById('profileMarketing').checked
            })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo guardar el perfil.');
        if (data.usuario) {
            const current = JSON.parse(localStorage.getItem('usuario_sesion') || '{}');
            localStorage.setItem('usuario_sesion', JSON.stringify({ ...current, ...data.usuario }));
        }
        mostrarToast('Perfil actualizado.', 'success');
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

async function eliminarCuentaPrivacidad(event) {
    event.preventDefault();
    try {
        const response=await fetch('/api/usuarios/privacidad/cuenta',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({contrasena:document.getElementById('deleteAccountPassword').value,confirmacion:document.getElementById('deleteAccountConfirmation').value})});
        const data=await response.json(); if(!response.ok)throw new Error(data.error||'No se pudo anonimizar la cuenta.');
        localStorage.removeItem('usuario_sesion'); localStorage.removeItem('carrito_contexto'); mostrarToast(data.mensaje,'success'); setTimeout(()=>window.location.reload(),900);
    } catch(error){mostrarToast(error.message,'error');}
}

async function reenviarVerificacionCuenta() {
    try {
        const response = await fetch('/api/usuarios/correo/reenviar-verificacion', { method: 'POST' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo reenviar la verificación.');
        if (data.tokenDesarrollo) {
            const verifyResponse = await fetch('/api/usuarios/correo/verificar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: data.tokenDesarrollo })
            });
            if (verifyResponse.ok) await cargarPerfilCuenta();
        }
        mostrarToast(data.mensaje, 'success');
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

async function cargarDireccionesCuenta() {
    const container = document.getElementById('addressesContainer');
    container.innerHTML = '<div style="text-align:center;padding:28px;color:var(--text-muted);font-size:12px;">Cargando direcciones…</div>';
    try {
        const response = await fetch('/api/usuarios/direcciones');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudieron cargar las direcciones.');
        direccionesCuenta = data;
        if (!data.length) {
            container.innerHTML = '<div style="text-align:center;padding:34px 18px;color:var(--text-muted);font-size:12px;">Todavía no tienes direcciones guardadas.</div>';
            return;
        }
        container.innerHTML = data.map(address => `
            <article class="address-card">
                <div class="address-card-header"><strong>${escaparHtml(address.etiqueta)}</strong>${address.predeterminada ? '<span class="address-card-badge">Predeterminada</span>' : ''}</div>
                <p>${escaparHtml(address.linea1)}${address.linea2 ? `, ${escaparHtml(address.linea2)}` : ''}<br>${escaparHtml(address.ciudad)}, ${escaparHtml(address.estado)} · ${escaparHtml(address.codigoPostal)}</p>
                <p>${escaparHtml(address.destinatario)} · ${escaparHtml(address.telefono)}</p>
                <div class="address-card-actions"><button data-address-action="edit" data-address-id="${address.id}">Editar</button><button data-address-action="delete" data-address-id="${address.id}">Eliminar</button></div>
            </article>
        `).join('');
    } catch (error) {
        container.innerHTML = `<div style="text-align:center;padding:24px;color:var(--danger);font-size:12px;">${escaparHtml(error.message)}</div>`;
    }
}

function mostrarFormularioDireccion(address = null) {
    const form = document.getElementById('addressForm');
    form.hidden = false;
    document.getElementById('addressId').value = address?.id || '';
    document.getElementById('addressLabel').value = address?.etiqueta || '';
    document.getElementById('addressRecipient').value = address?.destinatario || document.getElementById('profileName').value || '';
    document.getElementById('addressPhone').value = address?.telefono || document.getElementById('profilePhone').value || '';
    document.getElementById('addressPostalCode').value = address?.codigoPostal || '';
    document.getElementById('addressLine1').value = address?.linea1 || '';
    document.getElementById('addressLine2').value = address?.linea2 || '';
    document.getElementById('addressCity').value = address?.ciudad || '';
    document.getElementById('addressState').value = address?.estado || '';
    document.getElementById('addressInstructions').value = address?.instrucciones || '';
    document.getElementById('addressDefault').checked = Boolean(address?.predeterminada || !direccionesCuenta.length);
    form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function ocultarFormularioDireccion() {
    const form = document.getElementById('addressForm');
    form.reset();
    document.getElementById('addressId').value = '';
    form.hidden = true;
}

async function guardarDireccionCuenta(event) {
    event.preventDefault();
    const id = document.getElementById('addressId').value;
    const payload = {
        etiqueta: document.getElementById('addressLabel').value.trim(),
        destinatario: document.getElementById('addressRecipient').value.trim(),
        telefono: document.getElementById('addressPhone').value.trim(),
        codigoPostal: document.getElementById('addressPostalCode').value.trim(),
        linea1: document.getElementById('addressLine1').value.trim(),
        linea2: document.getElementById('addressLine2').value.trim(),
        ciudad: document.getElementById('addressCity').value.trim(),
        estado: document.getElementById('addressState').value.trim(),
        instrucciones: document.getElementById('addressInstructions').value.trim(),
        pais: 'MX',
        predeterminada: document.getElementById('addressDefault').checked
    };
    try {
        const response = await fetch(id ? `/api/usuarios/direcciones/${id}` : '/api/usuarios/direcciones', {
            method: id ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo guardar la dirección.');
        ocultarFormularioDireccion();
        await cargarDireccionesCuenta();
        mostrarToast('Dirección guardada.', 'success');
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

async function manejarAccionDireccion(event) {
    const button = event.target.closest('[data-address-action]');
    if (!button) return;
    const address = direccionesCuenta.find(item => item.id === Number(button.dataset.addressId));
    if (!address) return;
    if (button.dataset.addressAction === 'edit') return mostrarFormularioDireccion(address);
    if (button.dataset.addressAction === 'delete') {
        try {
            const response = await fetch(`/api/usuarios/direcciones/${address.id}`, { method: 'DELETE' });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'No se pudo eliminar la dirección.');
            await cargarDireccionesCuenta();
            mostrarToast('Dirección eliminada.', 'success');
        } catch (error) {
            mostrarToast(error.message, 'error');
        }
    }
}

// Abrir modal del historial de compras
async function abrirHistorialModal() {
    const historyModalOverlay = document.getElementById('historyModalOverlay');
    const overlayBackdrop = document.getElementById('overlayBackdrop');
    const historyOrdersContainer = document.getElementById('historyOrdersContainer');

    if (!historyModalOverlay || !historyOrdersContainer) return;

    historyOrdersContainer.innerHTML = `<div style="text-align:center; padding:20px; color:var(--text-muted);">Cargando tu historial...</div>`;
    historyModalOverlay.classList.add('open');
    overlayBackdrop.classList.add('open');
    activarTabCuenta('orders');

    try {
        const response = await fetch('/api/pedidos/historial');
        if (!response.ok) throw new Error('Error al cargar historial');
        const pedidos = await response.json();

        if (pedidos.length === 0) {
            historyOrdersContainer.innerHTML = `<div style="text-align:center; padding:40px 20px; color:var(--text-muted); font-size:13px;">No has realizado compras previas con este correo.</div>`;
            return;
        }

        historyOrdersContainer.innerHTML = '';
        pedidos.forEach(ped => {
            const card = document.createElement('div');
            card.style.background = 'rgba(255,255,255,0.04)';
            card.style.border = '1px solid var(--border-color)';
            card.style.borderRadius = '12px';
            card.style.padding = '12px';
            card.style.fontSize = '12px';
            card.style.display = 'flex';
            card.style.flexDirection = 'column';
            card.style.gap = '6px';

            const dateStr = new Date(ped.fecha).toLocaleDateString([], { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
            
            let statusClass = 'status-pending';
            if (ped.estado === 'En preparación') statusClass = 'status-preparing';
            if (ped.estado === 'Listo para entregar') statusClass = 'status-ready';
            if (ped.estado === 'Entregado') statusClass = 'status-delivered';

            let itemsText = ped.productos.map(p => `${p.cantidad}x ${p.nombre}`).join(', ');

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; font-weight:700; border-bottom: 1px solid var(--border-color); padding-bottom:6px; margin-bottom:4px;">
                    <span>Pedido #${ped.id}</span>
                    <span class="order-status-tag ${statusClass}">${ped.estado}</span>
                </div>
                <div><strong>Fecha:</strong> ${dateStr}</div>
                <div style="color:var(--text-secondary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${itemsText}"><strong>Detalle:</strong> ${itemsText}</div>
                <div style="display:flex; justify-content:space-between; font-weight:700; color:var(--primary); margin-top:4px;">
                    <span>Total</span>
                    <span>$${ped.total.toFixed(2)}</span>
                </div>
                <div class="history-order-actions">
                    <button class="history-repeat-button" type="button">Repetir pedido</button>
                    <button class="history-tracking-button" type="button">Crear enlace seguro</button>
                </div>
            `;
            card.querySelector('.history-repeat-button').addEventListener('click', event => repetirPedido(ped.id, event.currentTarget));
            card.querySelector('.history-tracking-button').addEventListener('click', event => renovarEnlaceSeguimiento(ped.id, event.currentTarget));
            historyOrdersContainer.appendChild(card);
        });
    } catch (e) {
        console.error(e);
        historyOrdersContainer.innerHTML = `<div style="text-align:center; padding:20px; color:var(--danger); font-size:12px;">Error al obtener tus pedidos.</div>`;
    }
}

// Cerrar modal de historial
function cerrarHistorialModal() {
    const historyModalOverlay = document.getElementById('historyModalOverlay');
    const overlayBackdrop = document.getElementById('overlayBackdrop');
    if (historyModalOverlay) historyModalOverlay.classList.remove('open');
    if (overlayBackdrop) overlayBackdrop.classList.remove('open');
}

// Cerrar sesión del usuario desde el historial
async function cerrarSesionUsuario() {
    try {
        await fetch('/api/usuarios/logout', { method: 'POST' });
    } catch (error) {
        console.error(error);
    }
    localStorage.removeItem('usuario_sesion');
    localStorage.removeItem('guest_user_id');
    window.location.reload();
}
