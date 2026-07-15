// Configuración Global
let usuarioIdActivo = null; // ID de usuario dinámico según la sesión activa

// Estado de la aplicación
let productos = [];
let carrito = [];
let productoSeleccionado = null;
let sugerenciasSeleccionadas = [];
let extrasSeleccionados = [];
let ultimoPedidoProcesado = null;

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

// Elementos del Modal de Éxito
const successModalOverlay = document.getElementById('successModalOverlay');
const successDetails = document.getElementById('successDetails');
const btnSuccessClose = document.getElementById('btnSuccessClose');

// Inicializar la aplicación
document.addEventListener('DOMContentLoaded', async () => {
    cargarProductos();
    await inicializarSesionYCarrito();
    setupEventListeners();
    setupAccessModalListeners();
    setupRatingStars();
});

// Registrar eventos globales
function setupEventListeners() {
    searchInput.addEventListener('input', filtrarProductos);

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
    checkoutBtn.addEventListener('click', realizarCheckout);

    // Eventos del modal de Checkout
    btnCancelCheckout.addEventListener('click', cerrarCheckoutModal);
    btnConfirmPay.addEventListener('click', procesarPagoFinal);
    pillTarjeta.addEventListener('click', () => cambiarMetodoPago('Tarjeta'));
    pillEfectivo.addEventListener('click', () => cambiarMetodoPago('Efectivo'));
    btnSuccessClose.addEventListener('click', cerrarSuccessModal);
    
    // Formateadores automáticos en vivo para tarjeta
    const cardNumber = document.getElementById('cardNumber');
    const cardExpiry = document.getElementById('cardExpiry');
    const cardCvv = document.getElementById('cardCvv');
    
    cardNumber.addEventListener('input', formatearNumeroTarjeta);
    cardExpiry.addEventListener('input', formatearVencimientoTarjeta);
    cardCvv.addEventListener('input', formatearCvvTarjeta);
}

// Cargar catálogo de productos desde el backend
async function cargarProductos() {
    mostrarSkeletons();
    try {
        const response = await fetch('/api/productos');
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
            : `<button class="add-btn" onclick="manejarBotonAgregar(${prod.id})">Agregar</button>`;

        card.innerHTML = `
            <div class="product-img-container" ${estaAgotado ? 'style="opacity: 0.5;"' : ''} style="cursor:pointer;" onclick="manejarBotonAgregar(${prod.id})">
                ${discountBadgeMarkup}
                ${featuredBadgeMarkup}
                
                <div class="card-actions-overlay">
                    <button class="card-action-btn like-btn ${haDadoLike(prod.id) ? 'liked' : ''}" onclick="darLike(event, ${prod.id})" title="Me gusta">
                        ❤️ <span id="likes-count-${prod.id}" class="like-count">${prod.likes || 0}</span>
                    </button>
                    <button class="card-action-btn fav-btn ${esFavorito(prod.id) ? 'active' : ''}" onclick="toggleFavorito(event, ${prod.id})" title="Favorito">
                        ⭐
                    </button>
                </div>

                <img class="product-img" src="${prod.imagen}" alt="${prod.nombre}" onerror="this.onerror=null; this.src='img/default.svg';">
            </div>
            <div class="product-info" ${estaAgotado ? 'style="opacity: 0.7;"' : ''}>
                <span class="product-category">${prod.categoria}</span>
                <h3 class="product-name" style="cursor:pointer;" onclick="manejarBotonAgregar(${prod.id})">${prod.nombre}</h3>
                <p class="product-description">${prod.descripcion}</p>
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
    const favoritos = JSON.parse(localStorage.getItem('favoritos') || '[]');

    let productosFiltrados = productos.filter(p => {
        const coincideBusqueda = p.nombre.toLowerCase().includes(query) || p.descripcion.toLowerCase().includes(query);
        const coincideCategoria = 
            (categoria === 'Todos') || 
            (categoria === 'Favoritos' && favoritos.includes(p.id)) || 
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

    // Rehidratación síncrona inmediata antes del fetch
    const localCart = localStorage.getItem('cart_items');
    if (localCart) {
        carrito = JSON.parse(localCart);
        renderizarCarrito();
    }

    try {
        const response = await fetch(`/api/carrito/${usuarioIdActivo}`);
        if (!response.ok) throw new Error('Error al obtener el carrito');
        carrito = await response.json();
        localStorage.setItem('cart_items', JSON.stringify(carrito));
        renderizarCarrito();
    } catch (error) {
        console.error(error);
    }
}

// Renderizar los elementos en el carrito lateral
function renderizarCarrito() {
    localStorage.setItem('cart_items', JSON.stringify(carrito));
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
        const precioOriginalTotalItem = item.precio + precioExtras;
        const precioFinalTotalItem = item.precioFinal + precioExtras;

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
                extrasListMarkup += `<div class="cart-item-extra-line">+ ${ext.nombre} (+$${ext.precio.toFixed(2)})</div>`;
            });
            extrasListMarkup += '</div>';
        }

        cartItemCard.innerHTML = `
            <img class="cart-item-img" src="${item.imagen}" alt="${item.nombre}" onerror="this.onerror=null; this.src='img/default.svg';">
            <div class="cart-item-details">
                <div class="cart-item-name">${item.nombre}</div>
                ${extrasListMarkup}
                <div class="cart-item-price-info">
                    ${discountPercentMarkup}
                    ${oldPriceMarkup}
                    <span class="cart-item-price">$${precioFinalTotalItem.toFixed(2)}</span>
                </div>
                <div class="qty-controls">
                    <button class="qty-btn" onclick="actualizarCantidadItem('${item.idUnicoItem}', 'decrementar')">-</button>
                    <span class="qty-number">${item.cantidad}</span>
                    <button class="qty-btn" onclick="actualizarCantidadItem('${item.idUnicoItem}', 'incrementar')">+</button>
                </div>
            </div>
            <button class="remove-item-btn" onclick="eliminarItem('${item.idUnicoItem}')" title="Eliminar artículo">🗑️</button>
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
        mostrarToast('Extra agregado al carrito', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

// Abrir el modal de personalización (Controlando stock de sugerencias y extras)
async function abrirModalPersonalizacion(prod) {
    productoSeleccionado = prod;
    sugerenciasSeleccionadas = [];
    extrasSeleccionados = [];

    suggestionsGrid.innerHTML = '';
    extrasGrid.innerHTML = '';

    const desc = prod.descuento || 0;
    const precioBaseFinal = desc > 0 ? prod.precio * (1 - desc / 100) : prod.precio;

    modalProductImg.src = prod.imagen;
    modalProductImg.alt = prod.nombre;
    modalProductImg.onerror = () => {
        modalProductImg.onerror = null;
        modalProductImg.src = 'img/default.svg';
    };
    modalProductCategory.textContent = prod.categoria;
    modalProductTitle.textContent = prod.nombre;
    modalProductPrice.textContent = `$${precioBaseFinal.toFixed(2)}`;

    try {
        const response = await fetch(`/api/productos/${prod.id}/complementos`);
        if (!response.ok) throw new Error('Error al cargar complementos');
        const data = await response.json();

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
    const precioBase = desc > 0 ? productoSeleccionado.precio * (1 - desc / 100) : productoSeleccionado.precio;

    let sumaAdicionales = 0;
    let sumaExtras = 0;

    document.querySelectorAll('.option-checkbox-card[data-tipo="sugerencia"].selected').forEach(card => {
        sumaAdicionales += parseFloat(card.dataset.precio);
    });

    document.querySelectorAll('.option-checkbox-card[data-tipo="extra"].selected').forEach(card => {
        sumaExtras += parseFloat(card.dataset.precio);
    });

    const totalEstimado = precioBase + sumaAdicionales + sumaExtras;
    modalTotalEstimate.textContent = `$${totalEstimado.toFixed(2)}`;
}

// Confirmar la personalización
async function confirmarPedidoPersonalizado() {
    if (!productoSeleccionado || !usuarioIdActivo) return;

    try {
        const response = await fetch('/api/carrito/agregar-pedido', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                usuarioId: usuarioIdActivo,
                productoPrincipalId: productoSeleccionado.id,
                productosAdicionalesIds: sugerenciasSeleccionadas,
                extrasIds: extrasSeleccionados
            })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || 'Error al agregar pedido al carrito');
        }

        carrito = await response.json();
        renderizarCarrito();
        cerrarModal();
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
        const precioFinalTotalItem = item.precioFinal + precioExtras;
        total += precioFinalTotalItem * item.cantidad;
    });

    checkoutTotalVal.textContent = `$${total.toFixed(2)}`;

    // Limpiar el formulario
    document.getElementById('paymentForm').reset();
    cambiarMetodoPago('Tarjeta');

    checkoutModalOverlay.classList.add('open');
    overlayBackdrop.classList.add('open');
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
    if (metodo === 'Tarjeta') {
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
    const sesion = localStorage.getItem('usuario_sesion');
    let email = 'invitado';
    if (sesion) {
        const datos = JSON.parse(sesion);
        if (datos.email) {
            email = datos.email;
        }
    }

    const payload = {
        usuarioId: usuarioIdActivo,
        metodoPago: metodoPagoActivo,
        email: email
    };

    if (metodoPagoActivo === 'Tarjeta') {
        const titular = document.getElementById('cardName').value.trim();
        const numero = document.getElementById('cardNumber').value.trim();
        const vencimiento = document.getElementById('cardExpiry').value.trim();
        const cvv = document.getElementById('cardCvv').value.trim();

        if (!titular) {
            mostrarToast('Por favor, ingresa el nombre del titular.', 'error');
            return;
        }
        if (numero.replace(/\s+/g, '').length !== 16) {
            mostrarToast('El número de tarjeta debe tener exactamente 16 dígitos.', 'error');
            return;
        }
        if (!/^(0[1-9]|1[0-2])\/([0-9]{2})$/.test(vencimiento)) {
            mostrarToast('El vencimiento debe tener formato MM/AA.', 'error');
            return;
        }
        if (cvv.length !== 3) {
            mostrarToast('El CVV debe tener exactamente 3 dígitos.', 'error');
            return;
        }

        payload.datosTarjeta = {
            titular,
            numero,
            vencimiento,
            cvv
        };
    }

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
            throw new Error(err.error || 'Error al procesar la compra.');
        }

        const data = await response.json();
        
        // Guardar el último pedido procesado para el ticket
        ultimoPedidoProcesado = data.pedido;

        // Limpiar el carrito y cerrar vistas
        cerrarCheckoutModal();
        carrito = [];
        renderizarCarrito();
        
        // Recargar inventario para actualizar stocks en la UI
        cargarProductos();

        // Mostrar pantalla de confirmación animada estilo Apple
        mostrarPantallaExito(data.pedido);

    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    } finally {
        btnConfirmPay.textContent = originalText;
        btnConfirmPay.disabled = false;
    }
}

function mostrarPantallaExito(pedido) {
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
        <p style="margin-bottom: 6px;"><strong>Orden ID:</strong> #${pedido.id}</p>
        <p style="margin-bottom: 6px;"><strong>Método de Pago:</strong> ${pedido.metodoPago}</p>
        <p style="margin-bottom: 10px; border-bottom: 1px dashed var(--border-color); padding-bottom: 6px;"></p>
        ${productosHtml}
        <p style="margin-top: 10px; font-weight:700; display:flex; justify-content:space-between; font-size:13px; color:var(--primary);">
            <span>Total Cobrado</span>
            <span>$${pedido.total.toFixed(2)}</span>
        </p>
    `;

    successModalOverlay.classList.add('open');
    overlayBackdrop.classList.add('open');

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

// Callback de Google para procesar el token de acceso exitoso
async function handleCredentialResponse(response) {
    const payload = parseJwt(response.credential);
    
    if (payload) {
        const usuario = {
            tipo: 'usuario',
            nombre: payload.name,
            email: payload.email,
            foto: payload.picture
        };
        
        try {
            const syncResponse = await fetch('/api/usuarios/sesion', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: usuario.email,
                    nombre: usuario.nombre,
                    foto: usuario.foto,
                    tipo: 'usuario'
                })
            });
            if (syncResponse.ok) {
                const resData = await syncResponse.json();
                if (resData.success && resData.usuario) {
                    usuario.id = resData.usuario.id;
                    usuarioIdActivo = resData.usuario.id;
                }
            }
        } catch (error) {
            console.error('Error al sincronizar sesión de Google:', error);
        }

        // Si falló la sincronización pero tenemos los datos, al menos establecemos un ID temporal o fallback
        if (!usuarioIdActivo) {
            usuarioIdActivo = 1; // Fallback
        }
        
        localStorage.setItem('usuario_sesion', JSON.stringify(usuario));
        
        // Elementos del DOM
        const accessModalOverlay = document.getElementById('accessModalOverlay');
        const storefrontContent = document.getElementById('storefrontContent');
        const loginTriggerBtn = document.getElementById('loginTriggerBtn');
        const userAvatarContainer = document.getElementById('userAvatarContainer');
        const profileAvatarImg = document.getElementById('profileAvatarImg');
        
        // Actualizar Navbar con la foto de perfil real
        loginTriggerBtn.style.display = 'none';
        userAvatarContainer.style.display = 'flex';
        profileAvatarImg.src = usuario.foto;
        
        // Cerrar modal y quitar blur de la tienda
        accessModalOverlay.classList.remove('open');
        storefrontContent.classList.remove('blurred');
        
        // Cargar el carrito específico de este usuario
        cargarCarrito();
        
        mostrarToast(`¡Bienvenido, ${usuario.nombre}!`, 'success');
    } else {
        mostrarToast('Error al decodificar las credenciales de Google.', 'error');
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
    if (sesion) {
        const datos = JSON.parse(sesion);
        if (datos.tipo === 'usuario') {
            try {
                const response = await fetch('/api/usuarios/sesion', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: datos.email,
                        nombre: datos.nombre,
                        foto: datos.foto,
                        tipo: 'usuario'
                    })
                });
                if (response.ok) {
                    const resData = await response.json();
                    if (resData.success && resData.usuario) {
                        usuarioIdActivo = resData.usuario.id;
                        // Guardar el ID en localStorage para persistencia
                        datos.id = resData.usuario.id;
                        localStorage.setItem('usuario_sesion', JSON.stringify(datos));
                        cargarCarrito();
                    }
                } else {
                    console.error('Error al sincronizar sesión');
                    usuarioIdActivo = 1;
                    cargarCarrito();
                }
            } catch (error) {
                console.error(error);
                usuarioIdActivo = 1;
                cargarCarrito();
            }
        } else if (datos.tipo === 'invitado') {
            let guestId = localStorage.getItem('guest_user_id');
            if (!guestId) {
                guestId = -Math.floor(Date.now() / 1000);
                localStorage.setItem('guest_user_id', guestId);
            }
            usuarioIdActivo = parseInt(guestId);
            cargarCarrito();
        }
    }
}

// Función para verificar el acceso inicial al cargar
function verificarAccesoInicial() {
    const sesion = localStorage.getItem('usuario_sesion');
    const accessModalOverlay = document.getElementById('accessModalOverlay');
    const storefrontContent = document.getElementById('storefrontContent');
    const loginTriggerBtn = document.getElementById('loginTriggerBtn');
    const userAvatarContainer = document.getElementById('userAvatarContainer');
    const profileAvatarImg = document.getElementById('profileAvatarImg');

    if (!sesion) {
        // Mostrar modal de acceso y difuminar el storefront
        accessModalOverlay.classList.add('open');
        storefrontContent.classList.add('blurred');
        inicializarGoogleSignIn();
    } else {
        const datos = JSON.parse(sesion);
        if (datos.tipo === 'usuario') {
            // Usuario con sesión iniciada
            loginTriggerBtn.style.display = 'none';
            userAvatarContainer.style.display = 'flex';
            profileAvatarImg.src = datos.foto;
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

    // Manejar el botón de Continuar como Invitado
    btnAccessGuest.addEventListener('click', () => {
        const invitado = {
            tipo: 'invitado'
        };
        localStorage.setItem('usuario_sesion', JSON.stringify(invitado));
        
        let guestId = localStorage.getItem('guest_user_id');
        if (!guestId) {
            guestId = -Math.floor(Date.now() / 1000);
            localStorage.setItem('guest_user_id', guestId);
        }
        usuarioIdActivo = parseInt(guestId);
        
        // Mostrar avatar genérico gris (botón Iniciar Sesión por defecto)
        loginTriggerBtn.style.display = 'flex';
        userAvatarContainer.style.display = 'none';
        
        // Cerrar modal y limpiar el blur
        accessModalOverlay.classList.remove('open');
        storefrontContent.classList.remove('blurred');
        
        // Cargar el carrito del invitado
        cargarCarrito();
        
        mostrarToast('Acceso como invitado concedido', 'success');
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

// Helpers de estado en LocalStorage
function esFavorito(id) {
    const favoritos = JSON.parse(localStorage.getItem('favoritos') || '[]');
    return favoritos.includes(id);
}

function haDadoLike(id) {
    const liked = JSON.parse(localStorage.getItem('liked_products') || '[]');
    return liked.includes(id);
}

// Acción de dar Like
function darLike(event, id) {
    event.stopPropagation();
    const likedKey = 'liked_products';
    let liked = JSON.parse(localStorage.getItem(likedKey) || '[]');
    
    if (liked.includes(id)) {
        mostrarToast('Ya le diste Me gusta a este producto', 'info');
        return;
    }

    const countSpan = document.getElementById(`likes-count-${id}`);
    const likeBtn = event.currentTarget || document.querySelector(`.like-btn[onclick*="${id}"]`);

    fetch(`/api/productos/${id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
    })
    .then(res => {
        if (!res.ok) throw new Error('Error al registrar tu voto');
        return res.json();
    })
    .then(data => {
        if (data && data.success) {
            // Actualizar catálogo en memoria del cliente
            const prod = productos.find(p => p.id === id);
            if (prod) {
                prod.likes = data.likes;
            }
            
            // Guardar localmente para evitar doble voto en la misma máquina
            liked.push(id);
            localStorage.setItem(likedKey, JSON.stringify(liked));

            // Actualizar la interfaz de forma inmediata
            if (countSpan) countSpan.textContent = data.likes;
            if (likeBtn) likeBtn.classList.add('liked');

            // Refrescar catálogo para recalcular destacados
            filtrarProductos();
            mostrarToast('¡Gracias por tu voto!', 'success');
        } else {
            throw new Error('Respuesta inválida del servidor');
        }
    })
    .catch(e => {
        console.error(e);
        mostrarToast('Error al registrar tu voto', 'error');
    });
}

// Acción de Guardar/Quitar de Favoritos
function toggleFavorito(event, id) {
    event.stopPropagation();
    const favKey = 'favoritos';
    let favoritos = JSON.parse(localStorage.getItem(favKey) || '[]');
    
    if (favoritos.includes(id)) {
        favoritos = favoritos.filter(fid => fid !== id);
        mostrarToast('Eliminado de tus favoritos', 'info');
    } else {
        favoritos.push(id);
        mostrarToast('¡Guardado en tus favoritos!', 'success');
    }
    
    localStorage.setItem(favKey, JSON.stringify(favoritos));
    
    // Recargar para aplicar filtros o estilos de botón actualizados
    filtrarProductos();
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
                ? `<img src="${r.foto}" alt="${r.usuario}" style="width: 24px; height: 24px; border-radius: 50%; object-fit: cover;">` 
                : `<span style="font-size: 16px;">👤</span>`;
            
            const item = document.createElement('div');
            item.className = 'review-item';
            item.style.cssText = 'background: rgba(255, 255, 255, 0.02); border: 1px solid var(--border-color); padding: 8px 12px; border-radius: 8px; display: flex; gap: 10px; align-items: start; font-size: 12px; line-height: 1.4;';
            item.innerHTML = `
                ${userImg}
                <div style="flex:1;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
                        <span style="font-weight: 600; color: var(--text-primary);">${r.usuario}</span>
                        <span style="color: #FF9F0A; font-size: 10px;">${starsMarkup}</span>
                    </div>
                    <p style="color: var(--text-secondary); margin-bottom: 2px;">${r.comentario}</p>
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

// Abrir modal del historial de compras
async function abrirHistorialModal() {
    const historyModalOverlay = document.getElementById('historyModalOverlay');
    const overlayBackdrop = document.getElementById('overlayBackdrop');
    const historyOrdersContainer = document.getElementById('historyOrdersContainer');

    if (!historyModalOverlay || !historyOrdersContainer) return;

    historyOrdersContainer.innerHTML = `<div style="text-align:center; padding:20px; color:var(--text-muted);">Cargando tu historial...</div>`;
    historyModalOverlay.classList.add('open');
    overlayBackdrop.classList.add('open');

    const sesion = localStorage.getItem('usuario_sesion');
    let email = 'invitado';
    if (sesion) {
        const datos = JSON.parse(sesion);
        if (datos.email) email = datos.email;
    }

    try {
        const response = await fetch(`/api/pedidos/historial?email=${encodeURIComponent(email)}`);
        if (!response.ok) throw new Error('Error al cargar historial');
        const pedidos = await response.json();

        if (pedidos.length === 0) {
            historyOrdersContainer.innerHTML = `<div style="text-align:center; padding:40px 20px; color:var(--text-muted); font-size:13px;">No has realizado compras previas con este correo.</div>`;
            return;
        }

        historyOrdersContainer.innerHTML = '';
        pedidos.reverse().forEach(ped => {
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
            `;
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
function cerrarSesionUsuario() {
    localStorage.removeItem('usuario_sesion');
    window.location.reload();
}
