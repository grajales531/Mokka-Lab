const loading = document.getElementById('trackingLoading');
const errorPanel = document.getElementById('trackingError');
const errorMessage = document.getElementById('trackingErrorMessage');
const content = document.getElementById('trackingContent');

const statusOrder = ['Pendiente', 'En preparación', 'Listo para entregar', 'Entregado'];
const statusCopy = {
    'Pendiente': 'La sucursal recibió tu pedido.',
    'En preparación': 'Tu pedido se está preparando ahora.',
    'Listo para entregar': 'Tu pedido ya está listo.',
    'Entregado': 'El pedido fue entregado.',
    'Cancelado': 'Este pedido fue cancelado.'
};
const modeLabels = { PICKUP: 'Recoger', DINE_IN: 'Comer aquí', DELIVERY: 'Entrega a domicilio' };

function formatTime(value, includeDate = false) {
    if (!value) return 'Por confirmar';
    return new Date(value).toLocaleString('es-MX', includeDate
        ? { dateStyle: 'medium', timeStyle: 'short' }
        : { hour: '2-digit', minute: '2-digit' });
}

function renderTimeline(order) {
    const timeline = document.getElementById('trackingTimeline');
    const currentIndex = statusOrder.indexOf(order.estado);
    const eventByStatus = new Map(order.eventos.map(event => [event.estado, event]));
    const steps = order.estado === 'Cancelado' ? ['Pendiente', 'Cancelado'] : statusOrder;
    timeline.innerHTML = '';
    steps.forEach((status, index) => {
        const event = eventByStatus.get(status);
        const complete = order.estado === 'Cancelado' ? index <= 1 : index <= currentIndex;
        const active = status === order.estado;
        const item = document.createElement('li');
        item.className = `${complete ? 'complete' : ''} ${active ? 'active' : ''}`.trim();
        item.innerHTML = `<span class="tracking-step-dot"></span><div><strong>${status}</strong><small>${event ? formatTime(event.fecha, true) : 'Pendiente'}</small></div>`;
        timeline.appendChild(item);
    });
}

function renderOrder(order) {
    document.getElementById('trackingFolio').textContent = order.folio;
    document.getElementById('trackingStatus').textContent = order.estado;
    document.getElementById('trackingEta').textContent = statusCopy[order.estado] || 'Consulta el avance de tu pedido.';
    document.getElementById('trackingBranch').textContent = order.sucursal || 'Moka-Lab';
    document.getElementById('trackingMode').textContent = modeLabels[order.modalidad] || order.modalidad;
    document.getElementById('trackingPromise').textContent = formatTime(order.programadoPara || order.prometidoPara, Boolean(order.programadoPara));
    document.getElementById('trackingStatusOrb').classList.toggle('cancelled', order.estado === 'Cancelado');

    const products = document.getElementById('trackingProducts');
    products.innerHTML = '';
    order.productos.forEach(product => {
        const item = document.createElement('li');
        const variant = product.variante ? `<small>${product.variante}</small>` : '';
        item.innerHTML = `<span><b>${product.cantidad}×</b><span>${product.nombre}${variant}</span></span>`;
        products.appendChild(item);
    });
    renderTimeline(order);
    loading.hidden = true;
    content.hidden = false;
}

async function loadTracking() {
    const token = new URLSearchParams(location.hash.replace(/^#/, '')).get('token');
    if (!token) {
        loading.hidden = true;
        errorPanel.hidden = false;
        errorMessage.textContent = 'Falta el token seguro del pedido en este enlace.';
        return;
    }
    try {
        const response = await fetch(`/api/pedidos/seguimiento/publico/${encodeURIComponent(token)}`, { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'El enlace no está disponible.');
        renderOrder(data);
    } catch (error) {
        loading.hidden = true;
        errorPanel.hidden = false;
        errorMessage.textContent = error.message;
    }
}

loadTracking();
