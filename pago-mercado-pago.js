const params = new URLSearchParams(location.search);
const paymentId = params.get('payment_id') || params.get('collection_id');
const resultHint = params.get('resultado');
const orb = document.getElementById('statusOrb');
const icon = document.getElementById('statusIcon');
const eyebrow = document.getElementById('statusEyebrow');
const title = document.getElementById('statusTitle');
const message = document.getElementById('statusMessage');
const summary = document.getElementById('orderSummary');
const retry = document.getElementById('retryAction');

async function recoverLatestPayment() {
  eyebrow.textContent = 'Recuperando pedido';
  showState('pending', 'Estamos reanudando Mercado Pago', 'Usaremos el último pedido pendiente de esta sesión sin crear una orden nueva.');
  try {
    const response = await fetch('/api/pagos/mercado-pago/reintentar-ultimo', {
      method: 'POST',
      headers: { 'Content-Type':'application/json', 'Idempotency-Key': `mp-recover-${Date.now()}-${Math.random().toString(16).slice(2)}` },
      body: '{}'
    });
    const data = await response.json();
    if (!response.ok || !data.checkoutMercadoPago?.url) throw new Error(data.error || 'No fue posible recuperar el pago.');
    location.assign(data.checkoutMercadoPago.url);
  } catch (error) {
    eyebrow.textContent = 'No pudimos reanudar el pago';
    showState('failure', 'El pedido no se pudo recuperar', error.message);
  }
}

function showState(kind, heading, detail) {
  orb.className = `status-orb ${kind}`;
  icon.textContent = kind === 'success' ? '✓' : kind === 'failure' ? '!' : '•••';
  title.textContent = heading;
  message.textContent = detail;
}

async function verifyPayment() {
  if (!paymentId) {
    showState('failure', 'No pudimos identificar el pago', 'Vuelve a Mokka Lab y consulta el pedido desde tu historial. No intentes pagar dos veces.');
    eyebrow.textContent = resultHint === 'failure' ? 'Pago no completado' : 'Retorno incompleto';
    return;
  }
  retry.hidden = true;
  showState('pending', 'Estamos confirmando tu pago', 'Consultaremos el estado directamente con Mercado Pago.');
  try {
    const response = await fetch(`/api/pagos/mercado-pago/retorno?payment_id=${encodeURIComponent(paymentId)}`, { headers: { Accept: 'application/json' } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'No fue posible confirmar el pago.');
    const order = data.pedido;
    summary.hidden = false;
    document.getElementById('orderFolio').textContent = order.folio;
    document.getElementById('orderTotal').textContent = new Intl.NumberFormat('es-MX', { style:'currency', currency:order.moneda || 'MXN' }).format(order.desglose.total);
    document.getElementById('orderPaymentStatus').textContent = order.estadoPago;
    if (order.pago.estado === 'PAID') {
      eyebrow.textContent = 'Pago confirmado';
      showState('success', 'Tu pago fue aprobado', 'El pedido ya está registrado y la cafetería puede continuar con su preparación.');
      window.MokkaSounds?.play('purchase');
    } else if (['FAILED','CANCELLED'].includes(order.pago.estado)) {
      eyebrow.textContent = 'Pago no completado';
      showState('failure', 'El pago no fue aprobado', 'Tu pedido conserva el estado pendiente. Puedes volver a Mokka Lab para reintentar sin duplicarlo.');
    } else {
      eyebrow.textContent = 'Confirmación pendiente';
      showState('pending', 'Mercado Pago está procesando el pago', 'Puedes consultar de nuevo. También actualizaremos el pedido cuando llegue la notificación oficial.');
      retry.hidden = false;
    }
  } catch (error) {
    eyebrow.textContent = 'No pudimos verificar ahora';
    showState('failure', 'La confirmación está tardando', error.message);
    retry.hidden = false;
  }
}

retry.addEventListener('click', verifyPayment);
if (params.get('reintentar') === 'ultimo') recoverLatestPayment();
else verifyPayment();
