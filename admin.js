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
let configuratorCatalog = { productos: [], grupos: [] };
let adminBranches = [];
let adminCategories = [];
let inventoryContext = { branchId: null, channel: 'WEB' };
let cashState = { turnoAbierto: null, turnosRecientes: [] };
let posCatalog = [];
let posCart = [];
let posSelectedCustomer = null;
let posSelectedProduct = null;
let posCustomerTimer = null;
let operationsState = { estaciones: [], pausas: [] };
let ingredientInventoryState = { unidades: [], ingredientes: [], kardex: [], branchId: null };
let inventoryTransfersState = [];
let purchaseState = { proveedores: [], ordenes: [], branchId: null };
let promotionsState = [];
let deliveryState = { repartidores: [], entregas: [], branchId: null };
let staffMembers = [];
let adminSessionRole = null;
let adminSessionCapabilities = new Set();
let pendingStaffMfaResetId = null;
let pendingStaffMfaResetTimer = null;
let complianceState = { controles: [], bitacora: [], retiros: [], sucursales: [], lotes: [], personal: [], pedidosAlergia: [], nutricion: { totalProductos: 0, perfilesVerificados: 0, productos: [] } };

const ADMIN_TAB_CAPABILITIES = Object.freeze({
    'tab-inventario': ['products.manage'],
    'tab-insumos': ['inventory.update'],
    'tab-compras': ['purchases.manage'],
    'tab-crud': ['products.manage'],
    'tab-categorias': ['products.manage'],
    'tab-ventas': ['reports.read'],
    'tab-caja': ['cash_shifts.manage', 'pos.sales.create'],
    'tab-cocina': ['orders.update'],
    'tab-sugerencias': ['suggestions.manage'],
    'tab-sucursales': ['branches.manage'],
    'tab-configurador': ['products.manage'],
    'tab-promociones': ['promotions.manage'],
    'tab-entregas': ['delivery.manage', 'delivery.execute'],
    'tab-personal': ['users.manage'],
    'tab-cumplimiento': ['compliance.execute'],
    'tab-configuracion': ['settings.manage'],
});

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
const menuButtons = document.querySelectorAll('.menu-item');
const tabs = document.querySelectorAll('.dashboard-tab');
const inventoryTableBody = document.querySelector('#inventoryTable tbody');
const inventoryBranch = document.getElementById('inventoryBranch');
const inventoryChannel = document.getElementById('inventoryChannel');
const inventoryContextHint = document.getElementById('inventoryContextHint');
const salesTableBody = document.querySelector('#salesTable tbody');
const btnLogout = document.getElementById('btnLogout');
const commerceSettingsForm = document.getElementById('commerceSettingsForm');
const commerceCurrency = document.getElementById('commerceCurrency');
const commerceTaxRate = document.getElementById('commerceTaxRate');
const commerceTips = document.getElementById('commerceTips');
const commercePricesIncludeTax = document.getElementById('commercePricesIncludeTax');
const commerceGuestCheckout = document.getElementById('commerceGuestCheckout');
const commerceScheduledOrders = document.getElementById('commerceScheduledOrders');
const commerceMaxScheduledDays = document.getElementById('commerceMaxScheduledDays');
const commerceOrderInterval = document.getElementById('commerceOrderInterval');
const commerceCancellationWindow = document.getElementById('commerceCancellationWindow');
const commerceLoyaltyEnabled = document.getElementById('commerceLoyaltyEnabled');
const commercePointsPerCurrency = document.getElementById('commercePointsPerCurrency');
const commerceCurrencyPerPoint = document.getElementById('commerceCurrencyPerPoint');
const commerceMinimumRedeem = document.getElementById('commerceMinimumRedeem');
const commerceMaximumRedeemPercent = document.getElementById('commerceMaximumRedeemPercent');
const commercePointsExpirationDays = document.getElementById('commercePointsExpirationDays');
const btnProcessLoyaltyExpirations = document.getElementById('btnProcessLoyaltyExpirations');
const btnReloadCommerceSettings = document.getElementById('btnReloadCommerceSettings');
const productConfiguratorForm = document.getElementById('productConfiguratorForm');
const configuratorProductSelect = document.getElementById('configuratorProductSelect');
const variantEditor = document.getElementById('variantEditor');
const modifierGroupEditor = document.getElementById('modifierGroupEditor');
const btnAddVariant = document.getElementById('btnAddVariant');
const branchAdminForm = document.getElementById('branchAdminForm');
const branchAdminSelect = document.getElementById('branchAdminSelect');
const branchHoursEditor = document.getElementById('branchHoursEditor');
const branchChannelsEditor = document.getElementById('branchChannelsEditor');
const branchName = document.getElementById('branchName');
const branchCode = document.getElementById('branchCode');
const branchAddress = document.getElementById('branchAddress');
const branchCity = document.getElementById('branchCity');
const branchState = document.getElementById('branchState');
const branchPostalCode = document.getElementById('branchPostalCode');
const branchPhone = document.getElementById('branchPhone');
const branchTimezone = document.getElementById('branchTimezone');
const branchActive = document.getElementById('branchActive');
const branchDefault = document.getElementById('branchDefault');
const modifierCatalogForm = document.getElementById('modifierCatalogForm');
const modifierCatalogSelect = document.getElementById('modifierCatalogSelect');
const modifierGroupName = document.getElementById('modifierGroupName');
const modifierGroupCode = document.getElementById('modifierGroupCode');
const modifierGroupMin = document.getElementById('modifierGroupMin');
const modifierGroupMax = document.getElementById('modifierGroupMax');
const modifierGroupOrder = document.getElementById('modifierGroupOrder');
const modifierGroupDescription = document.getElementById('modifierGroupDescription');
const modifierOptionEditor = document.getElementById('modifierOptionEditor');
const btnNewModifierGroup = document.getElementById('btnNewModifierGroup');
const btnArchiveModifierGroup = document.getElementById('btnArchiveModifierGroup');
const btnAddModifierOption = document.getElementById('btnAddModifierOption');
const categoryAdminForm = document.getElementById('categoryAdminForm');
const categoryAdminList = document.getElementById('categoryAdminList');
const categoryAdminId = document.getElementById('categoryAdminId');
const categoryFormTitle = document.getElementById('categoryFormTitle');
const categoryName = document.getElementById('categoryName');
const categorySlug = document.getElementById('categorySlug');
const categoryOrder = document.getElementById('categoryOrder');
const categoryActive = document.getElementById('categoryActive');
const categoryDescription = document.getElementById('categoryDescription');
const btnNewCategory = document.getElementById('btnNewCategory');
const refundModalOverlay = document.getElementById('refundModalOverlay');
const refundForm = document.getElementById('refundForm');
const refundAmount = document.getElementById('refundAmount');
const refundReason = document.getElementById('refundReason');
const refundAvailable = document.getElementById('refundAvailable');
const refundOrderSummary = document.getElementById('refundOrderSummary');
let refundOrderId = null;
const productionActionModalOverlay = document.getElementById('productionActionModalOverlay');
const productionActionForm = document.getElementById('productionActionForm');
const productionActionMode = document.getElementById('productionActionMode');
const productionActionEntityId = document.getElementById('productionActionEntityId');
const productionActionTitle = document.getElementById('productionActionTitle');
const productionActionSummary = document.getElementById('productionActionSummary');
const productionActionReason = document.getElementById('productionActionReason');
const productionIssueType = document.getElementById('productionIssueType');
const productionIssueTypeField = document.getElementById('productionIssueTypeField');
const productionSubstitutionField = document.getElementById('productionSubstitutionField');
const productionSubstitution = document.getElementById('productionSubstitution');
const productionPriceAdjustmentField = document.getElementById('productionPriceAdjustmentField');
const productionPriceAdjustment = document.getElementById('productionPriceAdjustment');
const cashBranchSelect = document.getElementById('cashBranchSelect');
const cashRegisterCode = document.getElementById('cashRegisterCode');
const cashOpenForm = document.getElementById('cashOpenForm');
const cashMovementForm = document.getElementById('cashMovementForm');
const cashCloseForm = document.getElementById('cashCloseForm');
const posFulfillment = document.getElementById('posFulfillment');
const posProductSearch = document.getElementById('posProductSearch');
const posCustomerSearch = document.getElementById('posCustomerSearch');
const posProductForm = document.getElementById('posProductForm');
const operationalPauseForm = document.getElementById('operationalPauseForm');
const operationalPauseScope = document.getElementById('operationalPauseScope');
const ingredientBranchSelect = document.getElementById('ingredientBranchSelect');
const ingredientCreateForm = document.getElementById('ingredientCreateForm');
const lotReceiptForm = document.getElementById('lotReceiptForm');
const inventoryMovementForm = document.getElementById('inventoryMovementForm');
const recipeVersionForm = document.getElementById('recipeVersionForm');
const purchaseBranchSelect = document.getElementById('purchaseBranchSelect');
const supplierCreateForm = document.getElementById('supplierCreateForm');
const purchaseOrderForm = document.getElementById('purchaseOrderForm');
const promotionForm = document.getElementById('promotionForm');
const deliveryBranchSelect = document.getElementById('deliveryBranchSelect');
const courierCreateForm = document.getElementById('courierCreateForm');
const staffForm = document.getElementById('staffForm');
const staffTableBody = document.getElementById('staffTableBody');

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
    prepararVistaInicialAdmin();
    inicializarDragAndDrop();
    document.getElementById('btnCloseReviewsModal').addEventListener('click', cerrarReviewsModal);
    document.getElementById('btnCancelReviewsModal').addEventListener('click', cerrarReviewsModal);
    document.addEventListener('click', handleDelegatedAdminAction);
    document.addEventListener('error', event => {
        if (event.target.matches?.('img.secure-fallback-image') && !event.target.dataset.fallbackApplied) {
            event.target.dataset.fallbackApplied = 'true';
            event.target.src = event.target.dataset.fallbackSrc || 'img/default.svg';
        }
    }, true);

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
    inventoryBranch.addEventListener('change', cargarInventario);
    inventoryChannel.addEventListener('change', cargarInventario);

    // Eventos generales
    btnLogout.addEventListener('click', cerrarSesion);
    document.getElementById('analyticsFilterForm').addEventListener('submit', event => { event.preventDefault(); cargarReporteAdmin(); });
    document.getElementById('btnExportAnalytics').addEventListener('click', exportarReporteAdmin);
    productForm.addEventListener('submit', guardarProducto);
    btnCancelEdit.addEventListener('click', cancelarEdicion);
    commerceSettingsForm.addEventListener('submit', guardarConfiguracionComercial);
    btnReloadCommerceSettings.addEventListener('click', cargarConfiguracionComercial);
    btnProcessLoyaltyExpirations.addEventListener('click', procesarVencimientosFidelidad);
    document.getElementById('btnReloadNotificationsAdmin').addEventListener('click', cargarNotificacionesAdmin);
    document.getElementById('btnProcessNotificationsAdmin').addEventListener('click', procesarNotificacionesAdmin);
    document.getElementById('btnReloadOperationalHealth').addEventListener('click', cargarSaludOperativaAdmin);
    document.getElementById('btnReloadCompliance').addEventListener('click', cargarCumplimientoAdmin);
    document.getElementById('foodSafetyLogForm').addEventListener('submit', registrarBitacoraInocuidad);
    document.getElementById('complianceControlForm').addEventListener('submit', crearControlCumplimiento);
    document.getElementById('productRecallForm').addEventListener('submit', crearRetiroProducto);
    document.getElementById('nutritionProfileForm').addEventListener('submit', guardarPerfilNutricional);
    document.getElementById('nutritionProduct').addEventListener('change', cargarPerfilNutricionalEnFormulario);
    document.getElementById('notificationTemplatesAdmin').addEventListener('submit', guardarPlantillaNotificacionAdmin);
    productConfiguratorForm.addEventListener('submit', guardarConfiguradorProducto);
    configuratorProductSelect.addEventListener('change', renderizarConfiguradorProducto);
    btnAddVariant.addEventListener('click', () => agregarFilaVariante());
    branchAdminForm.addEventListener('submit', guardarSucursalAdmin);
    branchAdminSelect.addEventListener('change', renderizarSucursalAdmin);
    modifierCatalogForm.addEventListener('submit', guardarGrupoModificadores);
    modifierCatalogSelect.addEventListener('change', renderizarGrupoModificadores);
    btnNewModifierGroup.addEventListener('click', nuevoGrupoModificadores);
    btnArchiveModifierGroup.addEventListener('click', archivarGrupoModificadores);
    btnAddModifierOption.addEventListener('click', () => agregarFilaOpcionModificador());
    categoryAdminForm.addEventListener('submit', guardarCategoriaAdmin);
    btnNewCategory.addEventListener('click', nuevaCategoriaAdmin);
    refundForm.addEventListener('submit', registrarReembolsoAdmin);
    document.getElementById('btnCloseRefund').addEventListener('click', cerrarModalReembolso);
    document.getElementById('btnCancelRefund').addEventListener('click', cerrarModalReembolso);
    productionActionForm.addEventListener('submit', guardarAccionProduccion);
    document.getElementById('btnCloseProductionAction').addEventListener('click', cerrarModalAccionProduccion);
    document.getElementById('btnCancelProductionAction').addEventListener('click', cerrarModalAccionProduccion);
    productionIssueType.addEventListener('change', () => {
        productionSubstitutionField.hidden = productionIssueType.value !== 'SUBSTITUTION';
    });
    document.getElementById('btnReloadCash').addEventListener('click', cargarCaja);
    cashBranchSelect.addEventListener('change', () => cargarCaja().then(cargarCatalogoPos));
    cashRegisterCode.addEventListener('change', cargarCaja);
    cashOpenForm.addEventListener('submit', abrirTurnoCaja);
    cashMovementForm.addEventListener('submit', registrarMovimientoCaja);
    cashCloseForm.addEventListener('submit', cerrarTurnoCaja);
    posFulfillment.addEventListener('change', () => { document.getElementById('posTableField').hidden = posFulfillment.value !== 'DINE_IN'; cargarCatalogoPos(); });
    posProductSearch.addEventListener('input', renderizarCatalogoPos);
    posCustomerSearch.addEventListener('input', buscarClientesPos);
    posProductForm.addEventListener('submit', agregarProductoPos);
    document.getElementById('btnClosePosProduct').addEventListener('click', cerrarProductoPos);
    document.getElementById('btnCancelPosProduct').addEventListener('click', cerrarProductoPos);
    document.getElementById('btnCreatePosSale').addEventListener('click', crearVentaPos);
    document.getElementById('btnNewOperationalPause').addEventListener('click', abrirModalPausaOperativa);
    document.getElementById('btnCloseOperationalPause').addEventListener('click', cerrarModalPausaOperativa);
    document.getElementById('btnCancelOperationalPause').addEventListener('click', cerrarModalPausaOperativa);
    operationalPauseForm.addEventListener('submit', crearPausaOperativa);
    operationalPauseScope.addEventListener('change', actualizarCamposPausaOperativa);
    document.getElementById('btnReloadIngredients').addEventListener('click', cargarInsumosAdmin);
    ingredientBranchSelect.addEventListener('change', cargarInsumosAdmin);
    ingredientCreateForm.addEventListener('submit', crearIngredienteAdmin);
    lotReceiptForm.addEventListener('submit', recibirLoteAdmin);
    inventoryMovementForm.addEventListener('submit', registrarMovimientoInventarioAdmin);
    document.getElementById('inventoryTransferForm').addEventListener('submit', crearTransferenciaInventarioAdmin);
    document.getElementById('inventoryTransferList').addEventListener('click', event => { const button=event.target.closest('[data-receive-transfer]'); if(button) recibirTransferenciaInventarioAdmin(Number(button.dataset.receiveTransfer)); });
    recipeVersionForm.addEventListener('submit', crearVersionRecetaAdmin);
    document.getElementById('btnAddRecipeComponent').addEventListener('click', () => agregarComponenteReceta());
    document.getElementById('ingredientSearch').addEventListener('input', renderizarInsumosAdmin);
    document.getElementById('btnReloadPurchases').addEventListener('click', cargarComprasAdmin);
    purchaseBranchSelect.addEventListener('change', cargarComprasAdmin);
    supplierCreateForm.addEventListener('submit', crearProveedorAdmin);
    purchaseOrderForm.addEventListener('submit', crearOrdenCompraAdmin);
    document.getElementById('purchaseSupplier').addEventListener('change', sincronizarProveedorOrden);
    document.getElementById('purchaseOrdersList').addEventListener('click', event => { const receiveButton = event.target.closest('[data-receive-purchase-line]'); if (receiveButton) return recibirLineaCompraAdmin(receiveButton); const approveButton = event.target.closest('[data-approve-purchase-order]'); if (approveButton) aprobarOrdenCompraAdmin(Number(approveButton.dataset.approvePurchaseOrder)); });
    promotionForm.addEventListener('submit', guardarPromocionAdmin);
    document.getElementById('btnNewPromotion').addEventListener('click', nuevaPromocionAdmin);
    document.getElementById('promotionSimulatorForm').addEventListener('submit', simularPromocionAdmin);
    document.getElementById('btnReloadDeliveries').addEventListener('click', cargarEntregasAdmin);
    document.getElementById('btnReloadSupport').addEventListener('click', cargarTicketsSoporteAdmin);
    staffForm.addEventListener('submit', guardarPersonalAdmin);
    document.getElementById('btnNewStaff').addEventListener('click', nuevoPersonalAdmin);
    document.getElementById('btnReloadStaff').addEventListener('click', cargarPersonalAdmin);
    staffTableBody.addEventListener('click', event => {
        const edit = event.target.closest('[data-edit-staff]'); if (edit) return editarPersonalAdmin(Number(edit.dataset.editStaff));
        const toggle = event.target.closest('[data-toggle-staff]'); if (toggle) return alternarPersonalAdmin(Number(toggle.dataset.toggleStaff));
        const reset = event.target.closest('[data-reset-staff]'); if (reset) restablecerMfaPersonalAdmin(Number(reset.dataset.resetStaff));
    });
    deliveryBranchSelect.addEventListener('change', cargarEntregasAdmin);
    courierCreateForm.addEventListener('submit', crearRepartidorAdmin);
    document.getElementById('promotionList').addEventListener('click', event => { const button = event.target.closest('[data-edit-promotion]'); if (button) editarPromocionAdmin(Number(button.dataset.editPromotion)); });
});

async function prepararVistaInicialAdmin() {
    try {
        const response = await fetch('/api/admin/sesion');
        const session = await response.json();
        if (!response.ok) throw new Error(session.error || 'Sesión no disponible.');
        adminSessionRole = session.rol;
        adminSessionCapabilities = new Set(Array.isArray(session.capacidades) ? session.capacidades : []);
        menuButtons.forEach(button => {
            const requirements = ADMIN_TAB_CAPABILITIES[button.dataset.tab] || [];
            button.hidden = requirements.length === 0 || !requirements.some(capability => adminSessionCapabilities.has(capability));
            button.classList.remove('active');
        });
        document.querySelectorAll('[data-requires-capability]').forEach(element => {
            element.hidden = !adminSessionCapabilities.has(element.dataset.requiresCapability);
        });
        tabs.forEach(tab => tab.classList.remove('active'));
        const firstAllowedTab = [...menuButtons].find(button => !button.hidden);
        if (!firstAllowedTab) throw new Error(`El rol ${adminSessionRole || 'desconocido'} no tiene un módulo de backoffice asignado.`);
        firstAllowedTab.click();
    } catch (error) {
        console.error(error);
    }
}

// Navegación entre pestañas del Dashboard
function inicializarNavegacion() {
    menuButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');
            
            menuButtons.forEach(b => b.classList.remove('active'));
            tabs.forEach(t => t.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(targetTab).classList.add('active');
            document.querySelector('.main-content')?.scrollTo({ top: 0, behavior: 'auto' });

            // Control de Polling de Cocina
            if (targetTab === 'tab-cocina') {
                cargarPedidosCocina();
                cargarOperacionCocina();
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
            } else if (targetTab === 'tab-insumos') {
                cargarInsumosAdmin();
            } else if (targetTab === 'tab-compras') {
                cargarComprasAdmin();
            } else if (targetTab === 'tab-promociones') {
                cargarPromocionesAdmin();
            } else if (targetTab === 'tab-entregas') {
                cargarEntregasAdmin();
            } else if (targetTab === 'tab-ventas') {
                cargarVentas();
                cargarReporteAdmin();
            } else if (targetTab === 'tab-caja') {
                cargarCaja().then(cargarCatalogoPos);
            } else if (targetTab === 'tab-sugerencias') {
                cargarSugerencias();
            } else if (targetTab === 'tab-configuracion') {
                cargarConfiguracionComercial();
                cargarNotificacionesAdmin();
                cargarSaludOperativaAdmin();
            } else if (targetTab === 'tab-personal') {
                cargarPersonalAdmin();
            } else if (targetTab === 'tab-cumplimiento') {
                cargarCumplimientoAdmin();
            } else if (targetTab === 'tab-configurador') {
                cargarConfigurador();
            } else if (targetTab === 'tab-sucursales') {
                cargarSucursalesAdmin();
            } else if (targetTab === 'tab-categorias') {
                cargarCategoriasAdmin();
            }
        });
    });
}

const STAFF_ROLE_LABELS = { ADMIN: 'Administración', MANAGER: 'Gerencia', CASHIER: 'Caja', KITCHEN: 'Cocina', INVENTORY: 'Inventario', PURCHASING: 'Compras' };

async function cargarPersonalAdmin() {
    if (!adminSessionCapabilities.has('users.manage')) return;
    staffTableBody.innerHTML = '<tr><td colspan="5">Cargando personal…</td></tr>';
    try {
        const response = await fetch('/api/admin/personal');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo cargar el personal.');
        staffMembers = data;
        renderizarPersonalAdmin();
    } catch (error) {
        staffTableBody.innerHTML = `<tr><td colspan="5">${escaparAdminHtml(error.message)}</td></tr>`;
    }
}

function renderizarPersonalAdmin() {
    staffTableBody.innerHTML = staffMembers.length ? staffMembers.map(member => `
        <tr>
            <td><strong>${escaparAdminHtml(member.nombre)}</strong><small class="field-help">${escaparAdminHtml(member.usuario || '')}${member.telefono ? ` · ${escaparAdminHtml(member.telefono)}` : ''}</small></td>
            <td>${escaparAdminHtml(STAFF_ROLE_LABELS[member.rol] || member.rol)}</td>
            <td><span class="order-status-badge">${member.activo ? 'Activo' : 'Archivado'}</span></td>
            <td>${member.mfaHabilitado ? 'Protegido' : 'Pendiente'}</td>
            <td><div class="actions-cell"><button type="button" class="btn-edit" data-edit-staff="${member.id}">Editar</button><button type="button" class="btn-edit" data-reset-staff="${member.id}" ${member.mfaHabilitado ? '' : 'disabled'}>Restablecer MFA</button><button type="button" class="${member.activo ? 'btn-delete' : 'btn-submit'}" data-toggle-staff="${member.id}">${member.activo ? 'Archivar' : 'Reactivar'}</button></div></td>
        </tr>`).join('') : '<tr><td colspan="5">No hay personal registrado.</td></tr>';
}

function nuevoPersonalAdmin() {
    staffForm.reset();
    document.getElementById('staffId').value = '';
    document.getElementById('staffActive').checked = true;
    document.getElementById('staffPassword').required = true;
    document.getElementById('staffPasswordHint').textContent = 'inicial';
    document.getElementById('staffFormTitle').textContent = 'Nuevo empleado';
}

function editarPersonalAdmin(id) {
    const member = staffMembers.find(item => item.id === id); if (!member) return;
    document.getElementById('staffId').value = member.id;
    document.getElementById('staffName').value = member.nombre;
    document.getElementById('staffUsername').value = member.usuario || '';
    document.getElementById('staffPhone').value = member.telefono || '';
    document.getElementById('staffRole').value = member.rol;
    document.getElementById('staffActive').checked = member.activo;
    document.getElementById('staffPassword').value = '';
    document.getElementById('staffPassword').required = false;
    document.getElementById('staffPasswordHint').textContent = '(opcional)';
    document.getElementById('staffFormTitle').textContent = `Editar a ${member.nombre}`;
    staffForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function guardarPersonalAdmin(event) {
    event.preventDefault();
    const id = Number(document.getElementById('staffId').value) || null;
    const body = { nombre: document.getElementById('staffName').value.trim(), usuario: document.getElementById('staffUsername').value.trim(), telefono: document.getElementById('staffPhone').value.trim(), rol: document.getElementById('staffRole').value, activo: document.getElementById('staffActive').checked, contrasena: document.getElementById('staffPassword').value || undefined };
    try {
        const response = await fetch(id ? `/api/admin/personal/${id}` : '/api/admin/personal', { method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo guardar el personal.');
        nuevoPersonalAdmin(); await cargarPersonalAdmin(); mostrarToast(id ? 'Personal actualizado y auditado.' : 'Acceso de personal creado.', 'success');
    } catch (error) { mostrarToast(error.message, 'error'); }
}

async function alternarPersonalAdmin(id) {
    const member = staffMembers.find(item => item.id === id); if (!member) return;
    try { const response = await fetch(`/api/admin/personal/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activo: !member.activo }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo cambiar el acceso.'); await cargarPersonalAdmin(); mostrarToast(data.activo ? 'Acceso reactivado.' : 'Acceso archivado.', 'success'); } catch (error) { mostrarToast(error.message, 'error'); }
}

async function restablecerMfaPersonalAdmin(id) {
    const member = staffMembers.find(item => item.id === id); if (!member || !member.mfaHabilitado) return;
    if (pendingStaffMfaResetId !== id) {
        pendingStaffMfaResetId = id;
        const button = staffTableBody.querySelector(`[data-reset-staff="${id}"]`); if (button) { button.textContent = 'Confirmar reset MFA'; button.classList.add('btn-delete'); }
        clearTimeout(pendingStaffMfaResetTimer);
        pendingStaffMfaResetTimer = setTimeout(() => { pendingStaffMfaResetId = null; renderizarPersonalAdmin(); }, 6000);
        mostrarToast(`Vuelve a pulsar para restablecer MFA de ${member.nombre}.`, 'warning');
        return;
    }
    clearTimeout(pendingStaffMfaResetTimer); pendingStaffMfaResetId = null;
    try { const response = await fetch(`/api/admin/personal/${id}/mfa/restablecer`, { method: 'POST' }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo restablecer MFA.'); await cargarPersonalAdmin(); mostrarToast(data.mensaje, 'success'); } catch (error) { mostrarToast(error.message, 'error'); }
}

function claveOperacionInventario(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function cargarInsumosAdmin() {
    try {
        if (!adminBranches.length) {
            const response = await fetch('/api/admin/sucursales');
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'No se pudieron cargar las sucursales.');
            adminBranches = data;
        }
        const previous = Number(ingredientBranchSelect.value || ingredientInventoryState.branchId || 0);
        ingredientBranchSelect.innerHTML = adminBranches.filter(branch => branch.activa).map(branch => `<option value="${branch.id}">${escaparAdminHtml(branch.nombre)}</option>`).join('');
        const branch = adminBranches.find(candidate => candidate.id === previous) || adminBranches.find(candidate => candidate.predeterminada) || adminBranches[0];
        if (!branch) throw new Error('No existe una sucursal activa.');
        ingredientBranchSelect.value = branch.id;
        const [inventoryResponse, kardexResponse, transferResponse] = await Promise.all([
            fetch(`/api/admin/inventario/ingredientes?sucursalId=${branch.id}`),
            fetch(`/api/admin/inventario/kardex?sucursalId=${branch.id}&limite=150`),
            fetch(`/api/admin/inventario/transferencias?sucursalId=${branch.id}`),
        ]);
        const inventory = await inventoryResponse.json();
        const kardex = await kardexResponse.json();
        const transfers = await transferResponse.json();
        if (!inventoryResponse.ok) throw new Error(inventory.error || 'No se pudo cargar el inventario de ingredientes.');
        if (!kardexResponse.ok) throw new Error(kardex.error || 'No se pudo cargar el kardex.');
        if (!transferResponse.ok) throw new Error(transfers.error || 'No se pudieron cargar las transferencias.');
        ingredientInventoryState = { ...inventory, kardex, branchId: branch.id };
        inventoryTransfersState = transfers;
        if (!productos.length) await cargarInventario();
        renderizarInsumosAdmin();
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

function renderizarInsumosAdmin() {
    const { ingredientes = [], unidades = [], kardex = [] } = ingredientInventoryState;
    const now = Date.now();
    const expiringLots = ingredientes.flatMap(ingredient => ingredient.lotes).filter(lot => lot.caducaEn && new Date(lot.caducaEn).getTime() <= now + 7 * 86_400_000 && new Date(lot.caducaEn).getTime() > now).length;
    const reservedIngredients = ingredientes.filter(ingredient => ingredient.reservado > 0).length;
    document.getElementById('ingredientKpis').innerHTML = [
        ['Ingredientes activos', ingredientes.filter(item => item.activo).length, 'Catálogo maestro'],
        ['Bajo reorden', ingredientes.filter(item => item.bajoMinimo).length, 'Requieren compra'],
        ['Lotes por caducar', expiringLots, 'Próximos 7 días'],
        ['Con reservas', reservedIngredients, 'Pedidos abiertos'],
    ].map(([label, value, detail]) => `<article><span>${label}</span><strong>${value}</strong><small>${detail}</small></article>`).join('');
    const unitOptions = unidades.map(unit => `<option value="${unit.id}">${escaparAdminHtml(unit.nombre)} (${escaparAdminHtml(unit.simbolo)})</option>`).join('');
    document.getElementById('ingredientUnit').innerHTML = unitOptions;
    const ingredientOptions = ingredientes.filter(item => item.activo).map(item => `<option value="${item.id}">${escaparAdminHtml(item.nombre)} · ${escaparAdminHtml(item.unidad.simbolo)}</option>`).join('');
    const lotIngredient = document.getElementById('lotIngredient');
    const previousIngredient = lotIngredient.value;
    lotIngredient.innerHTML = ingredientOptions;
    if ([...lotIngredient.options].some(option => option.value === previousIngredient)) lotIngredient.value = previousIngredient;
    const lots = ingredientes.flatMap(ingredient => ingredient.lotes.map(lot => ({ ...lot, ingrediente: ingredient.nombre, unidad: ingredient.unidad.simbolo })));
    const movementLot = document.getElementById('movementLot');
    const previousLot = movementLot.value;
    movementLot.innerHTML = lots.map(lot => `<option value="${lot.id}">${escaparAdminHtml(lot.ingrediente)} · ${escaparAdminHtml(lot.codigo)} · ${lot.disponible.toFixed(4)} ${escaparAdminHtml(lot.unidad)}</option>`).join('');
    if ([...movementLot.options].some(option => option.value === previousLot)) movementLot.value = previousLot;
    const destinationSelect=document.getElementById('transferDestinationBranch');
    destinationSelect.innerHTML=adminBranches.filter(branch=>branch.activa&&branch.id!==ingredientInventoryState.branchId).map(branch=>`<option value="${branch.id}">${escaparAdminHtml(branch.nombre)}</option>`).join('');
    const sourceLotSelect=document.getElementById('transferSourceLot');
    sourceLotSelect.innerHTML=lots.filter(lot=>lot.disponible>0).map(lot=>`<option value="${lot.id}">${escaparAdminHtml(lot.ingrediente)} · ${escaparAdminHtml(lot.codigo)} · ${lot.disponible.toFixed(4)} ${escaparAdminHtml(lot.unidad)}</option>`).join('');
    const canTransfer=destinationSelect.options.length>0&&sourceLotSelect.options.length>0;
    document.getElementById('btnCreateInventoryTransfer').disabled=!canTransfer;
    document.getElementById('transferAvailabilityNote').textContent=destinationSelect.options.length?'Se descontará del origen al despachar y se sumará al confirmar recepción.':'Agrega una segunda sucursal real para habilitar transferencias; no se crearon ubicaciones ficticias.';
    document.getElementById('inventoryTransferList').innerHTML=inventoryTransfersState.length?inventoryTransfersState.map(transfer=>`<article class="inventory-transfer-row"><div><span>${escaparAdminHtml(transfer.folio)}</span><strong>${escaparAdminHtml(transfer.origen.nombre)} → ${escaparAdminHtml(transfer.destino.nombre)}</strong><small>${transfer.lineas.map(line=>`${line.cantidad.toFixed(4)} ${escaparAdminHtml(line.unidad)} ${escaparAdminHtml(line.ingrediente)}`).join(', ')}</small></div><div><span class="purchase-status status-${transfer.estado.toLowerCase()}">${transfer.estado}</span>${transfer.estado==='IN_TRANSIT'&&transfer.destino.id===ingredientInventoryState.branchId?`<button class="btn-submit compact-action" data-receive-transfer="${transfer.id}">Confirmar recepción</button>`:''}</div></article>`).join(''):'<p class="chart-unavailable">No hay transferencias para esta sucursal.</p>';
    const recipeProduct = document.getElementById('recipeProduct');
    const previousProduct = recipeProduct.value;
    recipeProduct.innerHTML = productos.filter(product => product.activo !== false && product.categoria !== 'Extras').map(product => `<option value="${product.id}">${escaparAdminHtml(product.nombre)}</option>`).join('');
    if ([...recipeProduct.options].some(option => option.value === previousProduct)) recipeProduct.value = previousProduct;
    actualizarSelectoresComponentesReceta();
    const query = String(document.getElementById('ingredientSearch').value || '').trim().toLocaleLowerCase('es-MX');
    const filtered = ingredientes.filter(item => !query || `${item.nombre} ${item.sku}`.toLocaleLowerCase('es-MX').includes(query));
    document.getElementById('inventoryIngredientList').innerHTML = filtered.length ? filtered.map(ingredient => `
        <article class="ingredient-row ${ingredient.bajoMinimo ? 'low-stock' : ''}">
            <div><strong>${escaparAdminHtml(ingredient.nombre)}</strong><small>${escaparAdminHtml(ingredient.sku)} · ${ingredient.recetas} receta(s)</small></div>
            <div class="ingredient-quantity"><strong>${ingredient.disponible.toFixed(4)} ${escaparAdminHtml(ingredient.unidad.simbolo)}</strong><small>${ingredient.reservado.toFixed(4)} reservado</small></div>
            <span class="inventory-state ${ingredient.bajoMinimo ? 'warning' : 'ok'}">${ingredient.bajoMinimo ? 'Reordenar' : 'Disponible'}</span>
            <div class="ingredient-lots">${ingredient.lotes.length ? ingredient.lotes.map(lot => `<span>${escaparAdminHtml(lot.codigo)} · ${lot.disponible.toFixed(4)}${lot.caducaEn ? ` · vence ${new Date(lot.caducaEn).toLocaleDateString('es-MX')}` : ''}</span>`).join('') : '<span>Sin lotes</span>'}</div>
        </article>`).join('') : '<p class="chart-unavailable">No hay ingredientes que coincidan.</p>';
    document.getElementById('inventoryKardexList').innerHTML = kardex.length ? kardex.map(movement => `<article><span class="movement-type type-${movement.tipo.toLowerCase()}">${etiquetaMovimientoInventario(movement.tipo)}</span><div><strong>${escaparAdminHtml(movement.ingrediente)}</strong><small>${escaparAdminHtml(movement.lote || 'Sin lote')} · ${escaparAdminHtml(movement.motivo)}</small></div><strong class="movement-amount ${movement.cantidad < 0 || movement.reservado < 0 ? 'negative' : ''}">${movement.cantidad ? `${movement.cantidad > 0 ? '+' : ''}${movement.cantidad}` : `${movement.reservado > 0 ? '+' : ''}${movement.reservado} reservado`} ${escaparAdminHtml(movement.unidad)}</strong><time>${new Date(movement.fecha).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}</time></article>`).join('') : '<p class="chart-unavailable">Aún no hay movimientos.</p>';
}

function etiquetaMovimientoInventario(type) {
    return ({ OPENING: 'Apertura', PURCHASE_RECEIPT: 'Recepción', RESERVATION: 'Reserva', RELEASE: 'Liberación', CONSUMPTION: 'Consumo', WASTE: 'Merma', ADJUSTMENT: 'Ajuste', COUNT: 'Conteo', TRANSFER_IN: 'Transferencia +', TRANSFER_OUT: 'Transferencia −' })[type] || type;
}

function agregarComponenteReceta(initial = {}) {
    const editor = document.getElementById('recipeComponentEditor');
    const row = document.createElement('div');
    row.className = 'recipe-component-row';
    row.innerHTML = `<select class="recipe-ingredient" required></select><input class="recipe-quantity" type="number" min="0.0001" step="0.0001" value="${Number(initial.cantidad || 1)}" required><div class="recipe-waste-field"><input class="recipe-waste" type="number" min="0" max="100" step="0.001" value="${Number(initial.mermaPorcentaje || 0)}" required><span>% merma</span></div><button type="button" class="btn-icon-danger" aria-label="Quitar ingrediente">×</button>`;
    row.querySelector('.btn-icon-danger').addEventListener('click', () => { if (editor.children.length > 1) row.remove(); });
    editor.appendChild(row);
    actualizarSelectoresComponentesReceta();
    if (initial.ingredienteId) row.querySelector('.recipe-ingredient').value = initial.ingredienteId;
}

function actualizarSelectoresComponentesReceta() {
    const editor = document.getElementById('recipeComponentEditor');
    if (!editor.children.length && ingredientInventoryState.ingredientes.length) agregarComponenteReceta();
    const options = ingredientInventoryState.ingredientes.filter(item => item.activo).map(item => `<option value="${item.id}">${escaparAdminHtml(item.nombre)} (${escaparAdminHtml(item.unidad.simbolo)})</option>`).join('');
    editor.querySelectorAll('.recipe-ingredient').forEach(select => { const current = select.value; select.innerHTML = options; if ([...select.options].some(option => option.value === current)) select.value = current; });
}

async function crearIngredienteAdmin(event) {
    event.preventDefault();
    const body = { sku: document.getElementById('ingredientSku').value, nombre: document.getElementById('ingredientName').value, unidadId: Number(document.getElementById('ingredientUnit').value), costoBase: Number(document.getElementById('ingredientBaseCost').value), minimo: Number(document.getElementById('ingredientMinimum').value), puntoReorden: Number(document.getElementById('ingredientReorder').value), vidaUtilDias: document.getElementById('ingredientShelfLife').value || null, notasAlergenos: document.getElementById('ingredientAllergens').value };
    await ejecutarOperacionInventario('/api/admin/inventario/ingredientes', body, 'Ingrediente creado.', ingredientCreateForm);
}

async function recibirLoteAdmin(event) {
    event.preventDefault();
    const key = claveOperacionInventario('receipt');
    const expiry = document.getElementById('lotExpiry').value;
    const body = { sucursalId: ingredientInventoryState.branchId, ingredienteId: Number(document.getElementById('lotIngredient').value), codigoLote: document.getElementById('lotCode').value, cantidad: Number(document.getElementById('lotQuantity').value), costoUnitario: Number(document.getElementById('lotUnitCost').value), caducaEn: expiry ? `${expiry}T23:59:59.000Z` : null, motivo: 'Recepción registrada desde administración', claveIdempotencia: key };
    await ejecutarOperacionInventario('/api/admin/inventario/lotes', body, 'Lote recibido y asentado en kardex.', lotReceiptForm, key);
}

async function registrarMovimientoInventarioAdmin(event) {
    event.preventDefault();
    const key = claveOperacionInventario('movement');
    const lotId = Number(document.getElementById('movementLot').value);
    const body = { tipo: document.getElementById('movementType').value, cantidad: Number(document.getElementById('movementQuantity').value), motivo: document.getElementById('movementReason').value, claveIdempotencia: key };
    await ejecutarOperacionInventario(`/api/admin/inventario/lotes/${lotId}/movimientos`, body, 'Movimiento asentado en kardex.', inventoryMovementForm, key);
}

async function crearTransferenciaInventarioAdmin(event) {
    event.preventDefault(); const key=claveOperacionInventario('transfer-out');
    const body={sucursalOrigenId:ingredientInventoryState.branchId,sucursalDestinoId:Number(document.getElementById('transferDestinationBranch').value),motivo:document.getElementById('transferReason').value,notas:document.getElementById('transferNotes').value,claveIdempotencia:key,lineas:[{loteId:Number(document.getElementById('transferSourceLot').value),cantidad:Number(document.getElementById('transferQuantity').value)}]};
    await ejecutarOperacionInventario('/api/admin/inventario/transferencias',body,'Transferencia despachada y salida asentada.',event.currentTarget,key);
}

async function recibirTransferenciaInventarioAdmin(id) {
    const key=claveOperacionInventario('transfer-in');
    await ejecutarOperacionInventario(`/api/admin/inventario/transferencias/${id}/recibir`,{claveIdempotencia:key},'Transferencia recibida y entrada asentada.',null,key);
}

async function crearVersionRecetaAdmin(event) {
    event.preventDefault();
    const components = [...document.querySelectorAll('.recipe-component-row')].map(row => ({ ingredienteId: Number(row.querySelector('.recipe-ingredient').value), cantidad: Number(row.querySelector('.recipe-quantity').value), mermaPorcentaje: Number(row.querySelector('.recipe-waste').value) }));
    const body = { estado: document.getElementById('recipeStatus').value, rendimiento: Number(document.getElementById('recipeYield').value), notas: document.getElementById('recipeNotes').value, componentes: components };
    const success = await ejecutarOperacionInventario(`/api/admin/inventario/recetas/${Number(document.getElementById('recipeProduct').value)}/versiones`, body, 'Nueva versión de receta guardada.', null);
    if (success) { document.getElementById('recipeComponentEditor').innerHTML = ''; agregarComponenteReceta(); document.getElementById('recipeNotes').value = ''; }
}

async function ejecutarOperacionInventario(url, body, successMessage, form, key = null) {
    try {
        const headers = { 'Content-Type': 'application/json' };
        if (key) headers['Idempotency-Key'] = key;
        const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación de inventario.');
        if (form) form.reset();
        await cargarInsumosAdmin();
        mostrarToast(successMessage, 'success');
        return true;
    } catch (error) {
        mostrarToast(error.message, 'error');
        return false;
    }
}

async function cargarComprasAdmin() {
    try {
        if (!adminBranches.length) {
            const response = await fetch('/api/admin/sucursales');
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'No se pudieron cargar las sucursales.');
            adminBranches = data;
        }
        const previous = Number(purchaseBranchSelect.value || purchaseState.branchId || 0);
        purchaseBranchSelect.innerHTML = adminBranches.filter(branch => branch.activa).map(branch => `<option value="${branch.id}">${escaparAdminHtml(branch.nombre)}</option>`).join('');
        const branch = adminBranches.find(candidate => candidate.id === previous) || adminBranches.find(candidate => candidate.predeterminada) || adminBranches[0];
        if (!branch) throw new Error('No existe una sucursal activa.');
        purchaseBranchSelect.value = branch.id;
        const [purchaseResponse, inventoryResponse] = await Promise.all([fetch(`/api/admin/compras?sucursalId=${branch.id}`), fetch(`/api/admin/inventario/ingredientes?sucursalId=${branch.id}`)]);
        const purchases = await purchaseResponse.json();
        const inventory = await inventoryResponse.json();
        if (!purchaseResponse.ok) throw new Error(purchases.error || 'No se pudo cargar compras.');
        if (!inventoryResponse.ok) throw new Error(inventory.error || 'No se pudo cargar ingredientes.');
        purchaseState = { ...purchases, branchId: branch.id };
        ingredientInventoryState = { ...ingredientInventoryState, ...inventory, branchId: branch.id };
        renderizarComprasAdmin();
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

function renderizarComprasAdmin() {
    const { proveedores = [], ordenes = [] } = purchaseState;
    const pending = ordenes.filter(order => ['SENT', 'PARTIALLY_RECEIVED'].includes(order.estado));
    const pendingValue = pending.reduce((sum, order) => sum + order.lineas.reduce((lineSum, line) => lineSum + line.pendiente * line.costoUnitario, 0), 0);
    document.getElementById('purchaseKpis').innerHTML = [
        ['Proveedores activos', proveedores.length, 'Directorio confirmado'],
        ['Órdenes abiertas', pending.length, 'Pendientes de recepción'],
        ['Recepciones parciales', ordenes.filter(order => order.estado === 'PARTIALLY_RECEIVED').length, 'Con saldo pendiente'],
        ['Valor pendiente', `$${pendingValue.toFixed(2)}`, 'Costo estimado'],
    ].map(([label, value, detail]) => `<article><span>${label}</span><strong>${value}</strong><small>${detail}</small></article>`).join('');
    const ingredientOptions = ingredientInventoryState.ingredientes.filter(item => item.activo).map(item => `<option value="${item.id}">${escaparAdminHtml(item.nombre)} (${escaparAdminHtml(item.unidad.simbolo)})</option>`).join('');
    document.getElementById('supplierIngredient').innerHTML = ingredientOptions;
    document.getElementById('purchaseIngredient').innerHTML = ingredientOptions;
    const supplierSelect = document.getElementById('purchaseSupplier');
    const previousSupplier = supplierSelect.value;
    supplierSelect.innerHTML = proveedores.map(supplier => `<option value="${supplier.id}">${escaparAdminHtml(supplier.nombre)} · ${escaparAdminHtml(supplier.codigo)}</option>`).join('');
    if ([...supplierSelect.options].some(option => option.value === previousSupplier)) supplierSelect.value = previousSupplier;
    sincronizarProveedorOrden();
    document.getElementById('purchaseOrdersList').innerHTML = ordenes.length ? ordenes.map(order => `
        <article class="purchase-order-row">
            <header><div><span>${escaparAdminHtml(order.folio)}</span><h4>${escaparAdminHtml(order.proveedor.nombre)}</h4><small>${new Date(order.creadoEn).toLocaleString('es-MX')} · ${escaparAdminHtml(order.creadoPor)}${order.aprobadoPor?` · aprobó ${escaparAdminHtml(order.aprobadoPor)}`:''}</small></div><div class="purchase-order-head-actions"><span class="purchase-status status-${order.estado.toLowerCase()}">${etiquetaEstadoCompra(order.estado)}</span>${order.estado==='DRAFT'?`<button type="button" class="btn-submit compact-action" data-approve-purchase-order="${order.id}">Aprobar y emitir</button>`:''}</div></header>
            <div class="purchase-lines">${order.lineas.map(line => `<div class="purchase-line"><div><strong>${escaparAdminHtml(line.ingrediente)}</strong><small>${line.recibido.toFixed(4)} de ${line.solicitado.toFixed(4)} ${escaparAdminHtml(line.unidad)} · costo esperado $${line.costoUnitario.toFixed(4)}</small></div>${line.pendiente > 0 && ['SENT','PARTIALLY_RECEIVED'].includes(order.estado) ? `<input id="purchase-receive-qty-${line.id}" type="number" min="0.0001" max="${line.pendiente}" step="0.0001" value="${line.pendiente}" title="Cantidad recibida" aria-label="Cantidad recibida"><input id="purchase-receive-cost-${line.id}" type="number" min="0" step="0.0001" value="${line.costoUnitario}" title="Costo unitario real" aria-label="Costo unitario real"><input id="purchase-receive-lot-${line.id}" maxlength="100" placeholder="Código de lote" aria-label="Código de lote"><input id="purchase-receive-expiry-${line.id}" type="date" title="Caducidad" aria-label="Caducidad"><input id="purchase-receive-document-${line.id}" maxlength="100" placeholder="Factura / remisión" aria-label="Documento del proveedor"><input id="purchase-receive-url-${line.id}" type="url" maxlength="500" placeholder="URL HTTPS opcional" aria-label="URL del documento"><button type="button" class="btn-submit compact-action" data-receive-purchase-line="${line.id}" data-order-id="${order.id}">Recibir</button>` : line.pendiente > 0 ? '<span class="line-complete">Requiere aprobación</span>' : '<span class="line-complete">Completo</span>'}</div>`).join('')}</div>
            ${order.recepciones.length ? `<footer>${order.recepciones.length} recepción(es) · última ${new Date(order.recepciones[0].recibidoEn).toLocaleString('es-MX')}${order.recepciones[0].documentoProveedor?` · doc. ${escaparAdminHtml(order.recepciones[0].documentoProveedor)}`:''}</footer>` : ''}
        </article>`).join('') : '<p class="chart-unavailable">Aún no hay órdenes. Registra proveedores reales y emite la primera orden.</p>';
}

function etiquetaEstadoCompra(status) {
    return ({ DRAFT: 'Borrador', APPROVED: 'Aprobada', SENT: 'Enviada', PARTIALLY_RECEIVED: 'Recepción parcial', RECEIVED: 'Recibida', CANCELLED: 'Cancelada' })[status] || status;
}

function sincronizarProveedorOrden() {
    const supplier = purchaseState.proveedores.find(item => item.id === Number(document.getElementById('purchaseSupplier').value));
    const ingredientSelect = document.getElementById('purchaseIngredient');
    if (!supplier?.ingredientes.length) return;
    const current = supplier.ingredientes.find(link => link.ingredienteId === Number(ingredientSelect.value)) || supplier.ingredientes[0];
    ingredientSelect.value = current.ingredienteId;
    document.getElementById('purchaseUnitCost').value = current.costoUnitario;
    document.getElementById('purchaseQuantity').min = Math.max(0.0001, current.compraMinima || 0.0001);
}

async function crearProveedorAdmin(event) {
    event.preventDefault();
    const body = { codigo: document.getElementById('supplierCode').value, nombre: document.getElementById('supplierName').value, rfc: document.getElementById('supplierTaxId').value, telefono: document.getElementById('supplierPhone').value, correo: document.getElementById('supplierEmail').value, entregaDias: Number(document.getElementById('supplierLeadTime').value), ingredientes: [{ ingredienteId: Number(document.getElementById('supplierIngredient').value), skuProveedor: document.getElementById('supplierIngredientSku').value, costoUnitario: Number(document.getElementById('supplierUnitCost').value), compraMinima: Number(document.getElementById('supplierMinimumOrder').value), preferido: true }] };
    const success = await ejecutarOperacionCompras('/api/admin/compras/proveedores', body, 'Proveedor registrado.', supplierCreateForm);
    if (success) await cargarComprasAdmin();
}

async function crearOrdenCompraAdmin(event) {
    event.preventDefault();
    const expected = document.getElementById('purchaseExpectedAt').value;
    const body = { sucursalId: purchaseState.branchId, proveedorId: Number(document.getElementById('purchaseSupplier').value), esperadoEn: expected ? `${expected}T18:00:00.000Z` : null, notas: document.getElementById('purchaseNotes').value, lineas: [{ ingredienteId: Number(document.getElementById('purchaseIngredient').value), cantidad: Number(document.getElementById('purchaseQuantity').value), costoUnitario: Number(document.getElementById('purchaseUnitCost').value) }] };
    const success = await ejecutarOperacionCompras('/api/admin/compras/ordenes', body, 'Borrador de orden creado; requiere aprobación.', purchaseOrderForm);
    if (success) await cargarComprasAdmin();
}

async function recibirLineaCompraAdmin(button) {
    const lineId = Number(button.dataset.receivePurchaseLine);
    const orderId = Number(button.dataset.orderId);
    const quantity = Number(document.getElementById(`purchase-receive-qty-${lineId}`).value);
    const unitCost = Number(document.getElementById(`purchase-receive-cost-${lineId}`).value);
    const lotCode = document.getElementById(`purchase-receive-lot-${lineId}`).value.trim();
    const expiry = document.getElementById(`purchase-receive-expiry-${lineId}`).value;
    const key = claveOperacionInventario('purchase-receipt');
    const body = { claveIdempotencia: key, notas: 'Recepción registrada desde administración', documentoProveedor: document.getElementById(`purchase-receive-document-${lineId}`).value.trim() || null, documentoUrl: document.getElementById(`purchase-receive-url-${lineId}`).value.trim() || null, lineas: [{ lineaId: lineId, cantidad: quantity, costoUnitario: unitCost, codigoLote: lotCode, caducaEn: expiry ? `${expiry}T23:59:59.000Z` : null }] };
    const success = await ejecutarOperacionCompras(`/api/admin/compras/ordenes/${orderId}/recibir`, body, 'Recepción asentada en lote y kardex.', null, key);
    if (success) await cargarComprasAdmin();
}

async function aprobarOrdenCompraAdmin(orderId) {
    try { const response=await fetch(`/api/admin/compras/ordenes/${orderId}/aprobar`,{method:'POST'}); const data=await response.json(); if(!response.ok) throw new Error(data.error||'No se pudo aprobar la orden.'); mostrarToast('Orden aprobada, emitida y auditada.','success'); await cargarComprasAdmin(); } catch(error){ mostrarToast(error.message,'error'); }
}

async function ejecutarOperacionCompras(url, body, successMessage, form, key = null) {
    try {
        const headers = { 'Content-Type': 'application/json' };
        if (key) headers['Idempotency-Key'] = key;
        const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación de compras.');
        if (form) form.reset();
        mostrarToast(successMessage, 'success');
        return true;
    } catch (error) {
        mostrarToast(error.message, 'error');
        return false;
    }
}

async function cargarPromocionesAdmin() {
    try {
        const [promotionResponse, configuratorResponse, categoryResponse] = await Promise.all([fetch('/api/admin/promociones'), fetch('/api/admin/configurador'), fetch('/api/admin/categorias')]);
        const [promotions, configurator, categories] = await Promise.all([promotionResponse.json(), configuratorResponse.json(), categoryResponse.json()]);
        if (!promotionResponse.ok) throw new Error(promotions.error || 'No se pudieron cargar promociones.');
        promotionsState = promotions;
        configuratorCatalog = configuratorResponse.ok ? configurator : configuratorCatalog;
        adminCategories = categoryResponse.ok ? categories : adminCategories;
        document.getElementById('promotionProducts').innerHTML = configuratorCatalog.productos.filter(item => item.activo !== false).map(item => `<option value="${item.id}">${escaparAdminHtml(item.nombre)}</option>`).join('');
        document.getElementById('promotionCategories').innerHTML = adminCategories.filter(item => item.activa !== false).map(item => `<option value="${item.id}">${escaparAdminHtml(item.nombre)}</option>`).join('');
        renderizarPromocionesAdmin();
    } catch (error) { mostrarToast(error.message, 'error'); }
}

function renderizarPromocionesAdmin() {
    document.getElementById('promotionList').innerHTML = promotionsState.length ? promotionsState.map(item => `<article class="promotion-list-row"><div><strong>${escaparAdminHtml(item.nombre)}</strong><small>${escaparAdminHtml(item.codigo)} · ${item.usos} uso(s)</small></div><span class="purchase-status status-${item.estado === 'ACTIVE' ? 'received' : item.estado === 'PAUSED' ? 'partially_received' : 'sent'}">${item.estado}</span><b>${item.tipo === 'PERCENTAGE' ? `${item.valor}%` : item.tipo === 'FREE_DELIVERY' ? 'Envío gratis' : `$${item.valor.toFixed(2)}`}</b><button class="btn-cancel" data-edit-promotion="${item.id}">Editar</button></article>`).join('') : '<p class="chart-unavailable">Aún no hay promociones.</p>';
}

function valoresSeleccionados(id) { return [...document.getElementById(id).selectedOptions].map(option => option.value); }
function seleccionarValores(id, values = []) { const selected = new Set(values.map(String)); [...document.getElementById(id).options].forEach(option => { option.selected = selected.has(option.value); }); }
function fechaInput(value) { if (!value) return ''; const date = new Date(value); return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16); }

function nuevaPromocionAdmin() {
    promotionForm.reset(); document.getElementById('promotionId').value = ''; document.getElementById('promotionFormTitle').textContent = 'Nueva promoción'; document.getElementById('promotionPriority').value = 100; document.getElementById('promotionStarts').value = fechaInput(new Date());
}

function editarPromocionAdmin(id) {
    const item = promotionsState.find(entry => entry.id === id); if (!item) return;
    document.getElementById('promotionId').value = item.id; document.getElementById('promotionFormTitle').textContent = `Editar ${item.nombre}`;
    const values = { promotionCode:item.codigo,promotionName:item.nombre,promotionType:item.tipo,promotionValue:item.valor,promotionMinimum:item.subtotalMinimo,promotionMaximum:item.descuentoMaximo ?? '',promotionStarts:fechaInput(item.iniciaEn),promotionEnds:fechaInput(item.terminaEn),promotionStatus:item.estado,promotionStack:item.combinacion,promotionPriority:item.prioridad,promotionUsageLimit:item.limiteUsos ?? '',promotionUserLimit:item.limitePorUsuario ?? '',promotionDescription:item.descripcion };
    Object.entries(values).forEach(([key,value]) => { document.getElementById(key).value = value; }); document.getElementById('promotionCouponRequired').checked = item.requiereCupon; seleccionarValores('promotionChannels',item.canales); seleccionarValores('promotionModes',item.modalidades); seleccionarValores('promotionProducts',item.productosIds); seleccionarValores('promotionCategories',item.categoriasIds); promotionForm.scrollIntoView({behavior:'smooth',block:'start'});
}

async function guardarPromocionAdmin(event) {
    event.preventDefault(); const id = document.getElementById('promotionId').value;
    const body = { codigo:document.getElementById('promotionCode').value,nombre:document.getElementById('promotionName').value,tipo:document.getElementById('promotionType').value,valor:Number(document.getElementById('promotionValue').value),subtotalMinimo:Number(document.getElementById('promotionMinimum').value),descuentoMaximo:document.getElementById('promotionMaximum').value || null,iniciaEn:new Date(document.getElementById('promotionStarts').value).toISOString(),terminaEn:document.getElementById('promotionEnds').value ? new Date(document.getElementById('promotionEnds').value).toISOString() : null,estado:document.getElementById('promotionStatus').value,combinacion:document.getElementById('promotionStack').value,prioridad:Number(document.getElementById('promotionPriority').value),requiereCupon:document.getElementById('promotionCouponRequired').checked,limiteUsos:document.getElementById('promotionUsageLimit').value || null,limitePorUsuario:document.getElementById('promotionUserLimit').value || null,canales:valoresSeleccionados('promotionChannels'),modalidades:valoresSeleccionados('promotionModes'),productosIds:valoresSeleccionados('promotionProducts').map(Number),categoriasIds:valoresSeleccionados('promotionCategories').map(Number),descripcion:document.getElementById('promotionDescription').value };
    try { const response=await fetch(id?`/api/admin/promociones/${id}`:'/api/admin/promociones',{method:id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); const data=await response.json(); if(!response.ok) throw new Error(data.error||'No se pudo guardar.'); await cargarPromocionesAdmin(); editarPromocionAdmin(data.id); mostrarToast('Promoción guardada.','success'); } catch(error){ mostrarToast(error.message,'error'); }
}

async function simularPromocionAdmin(event) {
    event.preventDefault(); try { const response=await fetch('/api/admin/promociones/simular',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subtotal:Number(document.getElementById('simulationSubtotal').value),envio:Number(document.getElementById('simulationDelivery').value),canal:document.getElementById('simulationChannel').value,modalidad:document.getElementById('simulationMode').value,cupon:document.getElementById('simulationCoupon').value})}); const data=await response.json(); if(!response.ok) throw new Error(data.error||'No se pudo simular.'); document.getElementById('promotionSimulationResult').innerHTML=`<strong>Descuento $${data.descuentoTotal.toFixed(2)}</strong><span>Total $${data.total.toFixed(2)}</span><small>${data.promociones.map(item=>escaparAdminHtml(item.nombre)).join(' + ')||'Sin promociones aplicables'}</small>`; } catch(error){ mostrarToast(error.message,'error'); }
}

async function cargarEntregasAdmin() {
    try {
        const sessionResponse = await fetch('/api/admin/sesion');
        const session = await sessionResponse.json();
        if (!sessionResponse.ok) throw new Error(session.error || 'Sesión no disponible.');
        const courierMode = session.rol === 'DELIVERY';
        courierCreateForm.hidden = courierMode;
        deliveryBranchSelect.closest('.inventory-branch-control').hidden = courierMode;
        if (courierMode) {
            const response = await fetch('/api/repartidor/entregas');
            const deliveries = await response.json();
            if (!response.ok) throw new Error(deliveries.error || 'No se pudieron cargar tus entregas.');
            deliveryState = { repartidores: [], entregas: deliveries, branchId: null, courierMode: true };
        } else {
            if (!adminBranches.length) {
                const response = await fetch('/api/admin/sucursales');
                const branches = await response.json();
                if (!response.ok) throw new Error(branches.error || 'No se pudieron cargar sucursales.');
                adminBranches = branches;
            }
            const previous = Number(deliveryBranchSelect.value || deliveryState.branchId || 0);
            deliveryBranchSelect.innerHTML = adminBranches.filter(branch => branch.activa).map(branch => `<option value="${branch.id}">${escaparAdminHtml(branch.nombre)}</option>`).join('');
            const branch = adminBranches.find(entry => entry.id === previous) || adminBranches.find(entry => entry.predeterminada) || adminBranches[0];
            if (!branch) throw new Error('No existe una sucursal activa.');
            deliveryBranchSelect.value = branch.id;
            const response = await fetch(`/api/admin/entregas?sucursalId=${branch.id}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'No se pudieron cargar entregas.');
            deliveryState = { ...data, branchId: branch.id, courierMode: false };
        }
        renderizarEntregasAdmin();
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

function renderizarEntregasAdmin() {
    const courierList = document.getElementById('courierList');
    courierList.innerHTML = deliveryState.courierMode
        ? '<p class="chart-unavailable">Vista personal de repartidor: sólo se muestran tus entregas.</p>'
        : deliveryState.repartidores.length ? deliveryState.repartidores.map(item => `<article class="courier-row"><div><strong>${escaparAdminHtml(item.nombre)}</strong><small>${escaparAdminHtml(item.vehiculo || 'Vehículo no indicado')} ${item.placa ? `· ${escaparAdminHtml(item.placa)}` : ''}</small></div><span class="delivery-status status-${item.disponibilidad.toLowerCase()}">${item.disponibilidad}</span></article>`).join('') : '<p class="chart-unavailable">Aún no hay repartidores.</p>';
    const availableCouriers = deliveryState.repartidores.filter(item => item.activa && item.disponibilidad !== 'OFFLINE');
    document.getElementById('deliveryList').innerHTML = deliveryState.entregas.length ? deliveryState.entregas.map(item => {
        const transitions = item.estado === 'ASSIGNED' ? ['PICKED_UP'] : item.estado === 'PICKED_UP' ? ['IN_TRANSIT', 'FAILED'] : item.estado === 'IN_TRANSIT' ? ['DELIVERED', 'FAILED'] : [];
        const recipient = item.destinatario ? `<div class="delivery-recipient"><strong>${escaparAdminHtml(item.destinatario.recipientName || '')}</strong><span>${escaparAdminHtml(item.destinatario.phone || '')}</span><small>${escaparAdminHtml(item.destinatario.line1 || '')}</small></div>` : '';
        const assignment = !deliveryState.courierMode && new Set(['PENDING_ASSIGNMENT', 'FAILED']).has(item.estado) ? `<div class="delivery-assign"><select data-courier-for="${item.pedido.id}">${availableCouriers.map(courier => `<option value="${courier.id}">${escaparAdminHtml(courier.nombre)} · ${courier.disponibilidad}</option>`).join('')}</select><button class="btn-submit" data-admin-action="assign-courier" data-order-id="${item.pedido.id}" ${availableCouriers.length ? '' : 'disabled'}>Asignar</button></div>` : '';
        return `<article class="delivery-card"><div class="delivery-card-head"><div><span>${escaparAdminHtml(item.pedido.folio)}</span><h3>${item.pedido.productos.map(product => `${product.cantidad}× ${escaparAdminHtml(product.nombre)}`).join(', ')}</h3></div><span class="delivery-status status-${item.estado.toLowerCase()}">${item.estado}</span></div><div class="delivery-meta"><span>Pedido: ${item.pedido.estado}</span><span>Total: $${item.pedido.total.toFixed(2)}</span><span>Repartidor: ${escaparAdminHtml(item.repartidor?.nombre || 'Sin asignar')}</span></div>${recipient}${assignment}<div class="delivery-actions">${transitions.map(status => `<button class="${status === 'FAILED' ? 'btn-delete' : 'btn-submit'}" data-admin-action="delivery-status" data-delivery-id="${item.id}" data-status="${status}" data-version="${item.version}">${status === 'PICKED_UP' ? 'Recogido' : status === 'IN_TRANSIT' ? 'En ruta' : status === 'DELIVERED' ? 'Entregado' : 'Reportar fallo'}</button>`).join('')}</div></article>`;
    }).join('') : '<p class="chart-unavailable">No hay pedidos de entrega.</p>';
}

async function crearRepartidorAdmin(event) {
    event.preventDefault();
    try {
        const response = await fetch('/api/admin/repartidores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sucursalId: Number(deliveryBranchSelect.value), nombre: document.getElementById('courierName').value, usuario: document.getElementById('courierUsername').value, telefono: document.getElementById('courierPhone').value, contrasena: document.getElementById('courierPassword').value, vehiculo: document.getElementById('courierVehicle').value, placa: document.getElementById('courierPlate').value }) });
        const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo crear el repartidor.'); courierCreateForm.reset(); await cargarEntregasAdmin(); mostrarToast('Repartidor creado con acceso restringido.','success');
    } catch (error) { mostrarToast(error.message,'error'); }
}

async function asignarRepartidorAdmin(orderId) {
    const select = document.querySelector(`[data-courier-for="${orderId}"]`); if (!select?.value) return;
    try { const response = await fetch(`/api/admin/pedidos/${orderId}/asignar-repartidor`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ repartidorId:Number(select.value) }) }); const data=await response.json(); if(!response.ok) throw new Error(data.error||'No se pudo asignar.'); await cargarEntregasAdmin(); mostrarToast('Entrega asignada y acceso temporal habilitado.','success'); } catch(error){ mostrarToast(error.message,'error'); }
}

async function actualizarEstadoEntregaAdmin(id, estado, version) {
    const motivo = estado === 'FAILED' ? prompt('Motivo del fallo de entrega:') : '';
    if (estado === 'FAILED' && (!motivo || motivo.trim().length < 5)) return;
    try { const response = await fetch(`/api/admin/entregas/${id}/estado`, { method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ estado, versionEsperada:version, motivo:motivo?.trim()||'' }) }); const data=await response.json(); if(!response.ok) throw new Error(data.error||'No se pudo actualizar.'); await cargarEntregasAdmin(); mostrarToast('Estado de entrega actualizado.','success'); } catch(error){ mostrarToast(error.message,'error'); }
}

async function cargarCaja() {
    try {
        if (!adminBranches.length) {
            const branchResponse = await fetch('/api/admin/sucursales');
            const branches = await branchResponse.json();
            if (!branchResponse.ok) throw new Error(branches.error || 'No se pudieron cargar las sucursales.');
            adminBranches = branches;
        }
        const previous = Number(cashBranchSelect.value || 0);
        cashBranchSelect.innerHTML = adminBranches.filter(branch => branch.activa).map(branch => `<option value="${branch.id}">${escaparAdminHtml(branch.nombre)}</option>`).join('');
        const selected = adminBranches.find(branch => branch.id === previous) || adminBranches.find(branch => branch.predeterminada) || adminBranches[0];
        if (!selected) throw new Error('No existe una sucursal activa.');
        cashBranchSelect.value = selected.id;
        const code = String(cashRegisterCode.value || 'MAIN').trim() || 'MAIN';
        const response = await fetch(`/api/admin/caja?sucursalId=${selected.id}&caja=${encodeURIComponent(code)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo cargar la caja.');
        cashState = data;
        renderizarCaja();
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

function renderizarCaja() {
    const shift = cashState.turnoAbierto;
    document.getElementById('cashClosedState').hidden = Boolean(shift);
    document.getElementById('cashOpenState').hidden = !shift;
    if (shift) {
        document.getElementById('cashExpected').textContent = `$${shift.efectivoEsperado.toFixed(2)}`;
        document.getElementById('cashSales').textContent = `$${shift.ventasEfectivo.toFixed(2)}`;
        document.getElementById('cashRefunds').textContent = `$${shift.reembolsosEfectivo.toFixed(2)}`;
        document.getElementById('cashOpenedBy').textContent = shift.abiertoPor?.nombre || 'Operador';
        document.getElementById('cashShiftMeta').textContent = `Turno #${shift.id} · ${new Date(shift.abiertoEn).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}`;
        document.getElementById('cashCounted').value = shift.efectivoEsperado.toFixed(2);
        document.getElementById('cashMovementsList').innerHTML = shift.movimientos.map(movement => `<div class="cash-movement-row"><span>${etiquetaMovimientoCaja(movement.tipo)}</span><strong class="${movement.monto < 0 ? 'negative' : ''}">${movement.monto < 0 ? '−' : '+'}$${Math.abs(movement.monto).toFixed(2)}</strong><small>${escaparAdminHtml(movement.motivo)} · ${escaparAdminHtml(movement.actor?.nombre || '')}</small><small>${new Date(movement.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></div>`).join('');
    }
    document.getElementById('cashHistoryList').innerHTML = (cashState.turnosRecientes || []).length
        ? cashState.turnosRecientes.map(turn => `<div class="cash-history-row"><span>Turno #${turn.id} · ${escaparAdminHtml(turn.codigoCaja)}<small>${new Date(turn.cerradoEn).toLocaleString('es-MX')}</small></span><span>Esperado $${turn.efectivoEsperado.toFixed(2)}</span><span>Contado $${turn.efectivoContado.toFixed(2)}</span><strong class="${turn.diferencia === 0 ? 'cash-difference-ok' : 'cash-difference-alert'}">${turn.diferencia >= 0 ? '+' : '−'}$${Math.abs(turn.diferencia).toFixed(2)}</strong></div>`).join('')
        : '<p class="chart-unavailable">Aún no hay cierres para esta caja.</p>';
}

function etiquetaMovimientoCaja(type) {
    return ({ OPENING_FLOAT: 'Fondo inicial', CASH_SALE: 'Venta en efectivo', CASH_REFUND: 'Reembolso en efectivo', CASH_IN: 'Entrada manual', CASH_OUT: 'Salida manual', ADJUSTMENT: 'Ajuste' })[type] || type;
}

async function abrirTurnoCaja(event) {
    event.preventDefault();
    try {
        const response = await fetch('/api/admin/caja/abrir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sucursalId: Number(cashBranchSelect.value), codigoCaja: cashRegisterCode.value, fondoInicial: Number(document.getElementById('cashOpeningFloat').value), notas: document.getElementById('cashOpeningNotes').value.trim() }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo abrir la caja.');
        mostrarToast('Turno abierto; los cobros en efectivo ya están habilitados.', 'success');
        await cargarCaja();
    } catch (error) { mostrarToast(error.message, 'error'); }
}

async function registrarMovimientoCaja(event) {
    event.preventDefault();
    const shift = cashState.turnoAbierto;
    if (!shift) return;
    const key = `cash-${crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`}`;
    try {
        const response = await fetch(`/api/admin/caja/${shift.id}/movimientos`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify({ tipo: document.getElementById('cashMovementType').value, monto: Number(document.getElementById('cashMovementAmount').value), motivo: document.getElementById('cashMovementReason').value.trim(), claveIdempotencia: key }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo registrar el movimiento.');
        cashMovementForm.reset();
        await cargarCaja();
        mostrarToast('Movimiento agregado al libro de caja.', 'success');
    } catch (error) { mostrarToast(error.message, 'error'); }
}

async function cerrarTurnoCaja(event) {
    event.preventDefault();
    const shift = cashState.turnoAbierto;
    if (!shift) return;
    try {
        const response = await fetch(`/api/admin/caja/${shift.id}/cerrar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ efectivoContado: Number(document.getElementById('cashCounted').value), notas: document.getElementById('cashClosingNotes').value.trim(), versionEsperada: shift.version }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo cerrar la caja.');
        mostrarToast(data.diferencia === 0 ? 'Turno cerrado sin diferencias.' : `Turno cerrado con diferencia de $${data.diferencia.toFixed(2)}.`, data.diferencia === 0 ? 'success' : 'warning');
        cashCloseForm.reset();
        await cargarCaja();
    } catch (error) { mostrarToast(error.message, 'error'); }
}

async function cargarCatalogoPos() {
    const branchId = Number(cashBranchSelect.value || 0);
    if (!branchId) return;
    try {
        const response = await fetch(`/api/admin/pos/catalogo?sucursalId=${branchId}&modalidad=${posFulfillment.value}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo cargar el catálogo POS.');
        posCatalog = data;
        renderizarCatalogoPos();
        renderizarCarritoPos();
    } catch (error) { mostrarToast(error.message, 'error'); }
}

function renderizarCatalogoPos() {
    const query = posProductSearch.value.trim().toLocaleLowerCase('es-MX');
    const products = posCatalog.filter(product => product.disponible && product.categoria !== 'Extras' && (!query || `${product.nombre} ${product.categoria}`.toLocaleLowerCase('es-MX').includes(query)));
    document.getElementById('posCatalogGrid').innerHTML = products.map(product => `<button class="pos-product-card" type="button" data-pos-product="${product.id}"><small>${escaparAdminHtml(product.categoria)}</small><strong>${escaparAdminHtml(product.nombre)}</strong><small>${product.stock} disponibles</small><strong>$${precioBasePos(product).toFixed(2)}</strong></button>`).join('') || '<p class="pos-cart-empty">No hay productos disponibles.</p>';
    document.querySelectorAll('[data-pos-product]').forEach(button => button.addEventListener('click', () => abrirProductoPos(Number(button.dataset.posProduct))));
}

function precioBasePos(product, variant = null) {
    const base = Number(product.precio) + Number(variant?.diferenciaPrecio || 0);
    return Number((base * (1 - Number(product.descuento || 0) / 100)).toFixed(2));
}

function abrirProductoPos(id) {
    const product = posCatalog.find(entry => entry.id === id);
    if (!product) return;
    posSelectedProduct = product;
    document.getElementById('posProductTitle').textContent = product.nombre;
    const groups = [];
    if (product.variantes?.length) groups.push(`<div class="pos-option-group"><span>VARIANTE</span><div class="pos-option-grid">${product.variantes.map((variant, index) => `<label><input type="radio" name="posVariant" value="${variant.id}" ${variant.predeterminada || (!product.variantes.some(item => item.predeterminada) && index === 0) ? 'checked' : ''}>${escaparAdminHtml(variant.nombre)} ${variant.diferenciaPrecio ? `+$${Number(variant.diferenciaPrecio).toFixed(2)}` : ''}</label>`).join('')}</div></div>`);
    for (const group of product.gruposModificadores || []) groups.push(`<div class="pos-option-group" data-pos-group="${group.id}" data-min="${group.minimo}" data-max="${group.maximo}"><span>${escaparAdminHtml(group.nombre)} · ${group.minimo}-${group.maximo}</span><div class="pos-option-grid">${group.opciones.map(option => `<label><input type="checkbox" name="posModifier" value="${option.id}" ${option.predeterminada ? 'checked' : ''}>${escaparAdminHtml(option.nombre)} ${option.diferenciaPrecio ? `+$${Number(option.diferenciaPrecio).toFixed(2)}` : ''}</label>`).join('')}</div></div>`);
    const extras = posCatalog.filter(extra => product.extrasPermitidos?.includes(extra.id) && extra.disponible);
    if (extras.length) groups.push(`<div class="pos-option-group"><span>EXTRAS</span><div class="pos-option-grid">${extras.map(extra => `<label><input type="checkbox" name="posExtra" value="${extra.id}">${escaparAdminHtml(extra.nombre)} +$${precioBasePos(extra).toFixed(2)}</label>`).join('')}</div></div>`);
    document.getElementById('posProductOptions').innerHTML = groups.join('') || '<p class="pos-cart-empty">Sin personalización adicional.</p>';
    document.getElementById('posProductQuantity').value = 1;
    document.getElementById('posProductInstructions').value = '';
    document.getElementById('posProductModalOverlay').hidden = false;
}

function cerrarProductoPos() { document.getElementById('posProductModalOverlay').hidden = true; posSelectedProduct = null; posProductForm.reset(); }

function agregarProductoPos(event) {
    event.preventDefault();
    if (!posSelectedProduct) return;
    for (const groupNode of document.querySelectorAll('[data-pos-group]')) {
        const count = groupNode.querySelectorAll('input:checked').length;
        if (count < Number(groupNode.dataset.min) || count > Number(groupNode.dataset.max)) return mostrarToast(`Revisa las selecciones de ${groupNode.querySelector('span').textContent}.`, 'warning');
    }
    const variantId = Number(posProductForm.querySelector('[name="posVariant"]:checked')?.value || 0) || null;
    const modifierIds = [...posProductForm.querySelectorAll('[name="posModifier"]:checked')].map(input => Number(input.value));
    const extraIds = [...posProductForm.querySelectorAll('[name="posExtra"]:checked')].map(input => Number(input.value));
    const quantity = Number(document.getElementById('posProductQuantity').value);
    const variant = posSelectedProduct.variantes?.find(item => item.id === variantId);
    const modifierPrice = (posSelectedProduct.gruposModificadores || []).flatMap(group => group.opciones).filter(option => modifierIds.includes(option.id)).reduce((sum, option) => sum + Number(option.diferenciaPrecio), 0);
    const extraPrice = posCatalog.filter(extra => extraIds.includes(extra.id)).reduce((sum, extra) => sum + precioBasePos(extra), 0);
    posCart.push({ key: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, productoId: posSelectedProduct.id, nombre: posSelectedProduct.nombre, cantidad: quantity, varianteId: variantId, variante: variant?.nombre || '', modificadoresIds: modifierIds, extrasIds: extraIds, instrucciones: document.getElementById('posProductInstructions').value.trim(), unitPrice: precioBasePos(posSelectedProduct, variant) + modifierPrice + extraPrice });
    cerrarProductoPos();
    renderizarCarritoPos();
}

function renderizarCarritoPos() {
    document.getElementById('posCartItems').innerHTML = posCart.length ? posCart.map(item => `<div class="pos-cart-item"><span>${item.cantidad}× ${escaparAdminHtml(item.nombre)}</span><button type="button" data-remove-pos="${item.key}">Quitar</button><small>${escaparAdminHtml(item.variante || 'Configuración estándar')}</small><strong>$${(item.unitPrice * item.cantidad).toFixed(2)}</strong></div>`).join('') : '<p class="pos-cart-empty">Agrega productos del catálogo.</p>';
    document.getElementById('posCartTotal').textContent = `$${posCart.reduce((sum, item) => sum + item.unitPrice * item.cantidad, 0).toFixed(2)}`;
    document.querySelectorAll('[data-remove-pos]').forEach(button => button.addEventListener('click', () => { posCart = posCart.filter(item => item.key !== button.dataset.removePos); renderizarCarritoPos(); }));
}

function buscarClientesPos() {
    clearTimeout(posCustomerTimer);
    const query = posCustomerSearch.value.trim();
    if (query.length < 2) { document.getElementById('posCustomerResults').hidden = true; return; }
    posCustomerTimer = setTimeout(async () => {
        try {
            const response = await fetch(`/api/admin/pos/clientes?q=${encodeURIComponent(query)}`);
            const customers = await response.json();
            const panel = document.getElementById('posCustomerResults');
            panel.innerHTML = customers.map(customer => `<button type="button" data-pos-customer="${customer.id}"><strong>${escaparAdminHtml(customer.nombre)}</strong><small>${escaparAdminHtml(customer.email || customer.telefono || '')}</small></button>`).join('') || '<small>Sin coincidencias</small>';
            panel.hidden = false;
            panel.querySelectorAll('[data-pos-customer]').forEach(button => button.addEventListener('click', () => seleccionarClientePos(customers.find(customer => customer.id === Number(button.dataset.posCustomer)))));
        } catch { /* la venta anónima sigue disponible */ }
    }, 250);
}

function seleccionarClientePos(customer) {
    posSelectedCustomer = customer;
    posCustomerSearch.value = '';
    document.getElementById('posCustomerResults').hidden = true;
    const selected = document.getElementById('posSelectedCustomer');
    selected.hidden = false;
    selected.innerHTML = `Cliente: <strong>${escaparAdminHtml(customer.nombre)}</strong> · <button type="button" id="btnClearPosCustomer">usar venta anónima</button>`;
    document.getElementById('btnClearPosCustomer').addEventListener('click', () => { posSelectedCustomer = null; selected.hidden = true; });
}

async function crearVentaPos() {
    if (!posCart.length) return mostrarToast('Agrega al menos un producto al pedido POS.', 'warning');
    const button = document.getElementById('btnCreatePosSale');
    const key = `pos-${crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`}`;
    button.disabled = true;
    try {
        const response = await fetch('/api/admin/pos/ventas', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify({ sucursalId: Number(cashBranchSelect.value), modalidad: posFulfillment.value, metodoPago: document.getElementById('posPaymentMethod').value, clienteId: posSelectedCustomer?.id || null, referenciaMesa: document.getElementById('posTableReference').value.trim(), notasPedido: document.getElementById('posOrderNotes').value.trim(), claveIdempotencia: key, productos: posCart.map(({ productoId, cantidad, varianteId, modificadoresIds, extrasIds, instrucciones }) => ({ productoId, cantidad, varianteId, modificadoresIds, extrasIds, instrucciones })) }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo crear la venta POS.');
        posCart = [];
        renderizarCarritoPos();
        document.getElementById('posOrderNotes').value = '';
        await Promise.all([cargarCaja(), cargarCatalogoPos(), cargarPedidosCocina()]);
        mostrarToast(`${data.pedido.folio} cobrado y enviado a cocina.`, 'success');
    } catch (error) { mostrarToast(error.message, 'error'); } finally { button.disabled = false; }
}

async function cargarCategoriasAdmin() {
    try {
        const response = await fetch('/api/admin/categorias');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudieron cargar las categorías.');
        adminCategories = data;
        categoryAdminList.innerHTML = '';
        data.forEach(category => {
            const card = document.createElement('article');
            card.className = `category-admin-card${category.activa ? '' : ' inactive'}`;
            card.innerHTML = `<div><strong>${escaparAdminHtml(category.nombre)}</strong><span>${escaparAdminHtml(category.slug)} · orden ${category.orden} · ${category.productos} productos</span></div><div class="inline-actions"><button type="button" class="btn-edit">Editar</button>${category.activa ? '<button type="button" class="btn-delete">Archivar</button>' : ''}</div>`;
            card.querySelector('.btn-edit').addEventListener('click', () => editarCategoriaAdmin(category.id));
            card.querySelector('.btn-delete')?.addEventListener('click', () => archivarCategoriaAdmin(category.id));
            categoryAdminList.appendChild(card);
        });
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

function nuevaCategoriaAdmin() {
    categoryAdminId.value = '';
    categoryFormTitle.textContent = 'Nueva categoría';
    categoryName.value = '';
    categorySlug.value = '';
    categoryOrder.value = adminCategories.length;
    categoryActive.checked = true;
    categoryDescription.value = '';
}

function editarCategoriaAdmin(id) {
    const category = adminCategories.find(entry => entry.id === id);
    if (!category) return;
    categoryAdminId.value = category.id;
    categoryFormTitle.textContent = `Editar ${category.nombre}`;
    categoryName.value = category.nombre;
    categorySlug.value = category.slug;
    categoryOrder.value = category.orden;
    categoryActive.checked = category.activa;
    categoryDescription.value = category.descripcion || '';
}

async function guardarCategoriaAdmin(event) {
    event.preventDefault();
    const id = Number(categoryAdminId.value || 0);
    try {
        const response = await fetch(id ? `/api/admin/categorias/${id}` : '/api/admin/categorias', {
            method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre: categoryName.value.trim(), slug: categorySlug.value.trim(), orden: Number(categoryOrder.value), activa: categoryActive.checked, descripcion: categoryDescription.value.trim() }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo guardar la categoría.');
        mostrarToast('Categoría guardada y publicada en PostgreSQL.', 'success');
        nuevaCategoriaAdmin();
        await cargarCategoriasAdmin();
        await cargarInventario();
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

async function archivarCategoriaAdmin(id) {
    if (!window.confirm('¿Archivar esta categoría? Los productos conservarán su historial y podrán reasignarse.')) return;
    try {
        const response = await fetch(`/api/admin/categorias/${id}`, { method: 'DELETE' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo archivar la categoría.');
        mostrarToast('Categoría archivada.', 'success');
        await cargarCategoriasAdmin();
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

const weekdayLabels = Object.freeze({
    MONDAY: 'Lunes', TUESDAY: 'Martes', WEDNESDAY: 'Miércoles', THURSDAY: 'Jueves',
    FRIDAY: 'Viernes', SATURDAY: 'Sábado', SUNDAY: 'Domingo'
});

function valorNumericoONulo(value) {
    return String(value).trim() === '' ? null : Number(value);
}

async function cargarSucursalesAdmin() {
    try {
        const selectedId = Number(branchAdminSelect.value || 0);
        const response = await fetch('/api/admin/sucursales');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudieron cargar las sucursales.');
        adminBranches = data;
        branchAdminSelect.innerHTML = data.map(branch => `<option value="${branch.id}">${escaparAdminHtml(branch.nombre)} (${escaparAdminHtml(branch.codigo)})</option>`).join('');
        if (selectedId && data.some(branch => branch.id === selectedId)) branchAdminSelect.value = String(selectedId);
        renderizarSucursalAdmin();
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

function renderizarSucursalAdmin() {
    const branch = adminBranches.find(entry => entry.id === Number(branchAdminSelect.value));
    branchHoursEditor.innerHTML = '';
    branchChannelsEditor.innerHTML = '';
    if (!branch) return;
    branchName.value = branch.nombre;
    branchCode.value = branch.codigo;
    branchAddress.value = branch.direccion.linea1;
    branchCity.value = branch.direccion.ciudad;
    branchState.value = branch.direccion.estado;
    branchPostalCode.value = branch.direccion.codigoPostal;
    branchPhone.value = branch.telefono || '';
    branchTimezone.value = branch.zonaHoraria;
    branchActive.checked = branch.activa;
    branchDefault.checked = branch.predeterminada;

    Object.entries(weekdayLabels).forEach(([weekday, label]) => {
        const hours = branch.horarios.find(entry => entry.dia === weekday) || { abre: '00:00', cierra: '22:00', cerrada: false };
        const row = document.createElement('div');
        row.className = 'branch-hours-row';
        row.dataset.weekday = weekday;
        row.innerHTML = `
            <strong>${label}</strong>
            <input type="time" data-field="opens" value="${hours.abre}" required>
            <span>a</span>
            <input type="time" data-field="closes" value="${hours.cierra}" required>
            <label class="compact-check"><input type="checkbox" data-field="closed" ${hours.cerrada ? 'checked' : ''}><span>Cerrado</span></label>
        `;
        branchHoursEditor.appendChild(row);
    });

    branch.canales.forEach(channel => {
        const row = document.createElement('div');
        row.className = 'branch-channel-row';
        row.dataset.channel = channel.canal;
        row.dataset.mode = channel.modalidad;
        row.innerHTML = `
            <div class="branch-channel-title"><strong>${escaparAdminHtml(channel.modalidad)}</strong><span>${escaparAdminHtml(channel.canal)}</span></div>
            <div class="form-group"><label>Promesa (min)</label><input type="number" data-field="lead" min="0" max="1440" value="${channel.preparacionMinutos}" required></div>
            <div class="form-group"><label>Pedido mínimo</label><input type="number" data-field="minimum" min="0" step="0.01" value="${channel.pedidoMinimo ?? ''}"></div>
            <div class="form-group"><label>Radio km</label><input type="number" data-field="radius" min="0" step="0.1" value="${channel.radioEntregaKm ?? ''}"></div>
            <div class="form-group"><label>Tarifa</label><input type="number" data-field="fee" min="0" step="0.01" value="${channel.costoEntrega ?? ''}"></div>
            <div class="form-group"><label>Gratis desde</label><input type="number" data-field="free" min="0" step="0.01" value="${channel.entregaGratisDesde ?? ''}"></div>
        `;
        branchChannelsEditor.appendChild(row);
    });
}

async function guardarSucursalAdmin(event) {
    event.preventDefault();
    const branchId = Number(branchAdminSelect.value);
    const horarios = [...branchHoursEditor.querySelectorAll('.branch-hours-row')].map(row => ({
        dia: row.dataset.weekday,
        abre: row.querySelector('[data-field="opens"]').value,
        cierra: row.querySelector('[data-field="closes"]').value,
        cerrada: row.querySelector('[data-field="closed"]').checked,
    }));
    const canales = [...branchChannelsEditor.querySelectorAll('.branch-channel-row')].map(row => ({
        canal: row.dataset.channel,
        modalidad: row.dataset.mode,
        habilitado: true,
        preparacionMinutos: Number(row.querySelector('[data-field="lead"]').value),
        pedidoMinimo: valorNumericoONulo(row.querySelector('[data-field="minimum"]').value),
        radioEntregaKm: valorNumericoONulo(row.querySelector('[data-field="radius"]').value),
        costoEntrega: valorNumericoONulo(row.querySelector('[data-field="fee"]').value),
        entregaGratisDesde: valorNumericoONulo(row.querySelector('[data-field="free"]').value),
    }));
    try {
        const response = await fetch(`/api/admin/sucursales/${branchId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nombre: branchName.value.trim(), codigo: branchCode.value.trim(), zonaHoraria: branchTimezone.value.trim(),
                direccion: branchAddress.value.trim(), ciudad: branchCity.value.trim(), estado: branchState.value.trim(),
                codigoPostal: branchPostalCode.value.trim(), pais: 'MX', telefono: branchPhone.value.trim(),
                activa: branchActive.checked, predeterminada: branchDefault.checked, horarios, canales,
            }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'No se pudo guardar la sucursal.');
        mostrarToast('Sucursal, horarios y modalidades guardados.', 'success');
        await cargarSucursalesAdmin();
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

function escaparAdminHtml(value) {
    return String(value ?? '').replace(/[&<>'"]/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    })[character]);
}

async function cargarConfigurador() {
    try {
        const selectedId = Number(configuratorProductSelect.value || 0);
        const response = await fetch('/api/admin/configurador');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo cargar el configurador.');
        configuratorCatalog = data;
        configuratorProductSelect.innerHTML = data.productos
            .map(product => `<option value="${product.id}">${escaparAdminHtml(product.nombre)}</option>`)
            .join('');
        if (selectedId && data.productos.some(product => product.id === selectedId)) configuratorProductSelect.value = String(selectedId);
        renderizarConfiguradorProducto();
        renderizarSelectorCatalogoModificadores();
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

function renderizarSelectorCatalogoModificadores(preferredId) {
    const currentId = Number(preferredId || modifierCatalogSelect.value || 0);
    modifierCatalogSelect.innerHTML = configuratorCatalog.grupos.map(group => `<option value="${group.id}">${escaparAdminHtml(group.nombre)}</option>`).join('');
    if (currentId && configuratorCatalog.grupos.some(group => group.id === currentId)) modifierCatalogSelect.value = String(currentId);
    renderizarGrupoModificadores();
}

function agregarFilaOpcionModificador(option = {}) {
    modifierOptionEditor.querySelector('.empty-configurator')?.remove();
    const row = document.createElement('div');
    row.className = 'modifier-option-row';
    if (option.id) row.dataset.optionId = option.id;
    row.innerHTML = `
        <div class="form-group"><label>Nombre</label><input data-field="name" maxlength="100" required value="${escaparAdminHtml(option.nombre || '')}"></div>
        <div class="form-group"><label>Diferencia ($)</label><input type="number" data-field="price" min="-10000" max="10000" step="0.01" required value="${Number(option.diferenciaPrecio || 0)}"></div>
        <label class="compact-check"><input type="checkbox" data-field="default" ${option.predeterminada ? 'checked' : ''}><span>Predeterminada</span></label>
        <button type="button" class="btn-delete">Retirar</button>
    `;
    row.querySelector('.btn-delete').addEventListener('click', () => row.remove());
    modifierOptionEditor.appendChild(row);
}

function renderizarGrupoModificadores() {
    const group = configuratorCatalog.grupos.find(entry => entry.id === Number(modifierCatalogSelect.value));
    modifierOptionEditor.innerHTML = '';
    if (!group) {
        nuevoGrupoModificadores();
        return;
    }
    modifierGroupName.value = group.nombre;
    modifierGroupCode.value = group.codigo;
    modifierGroupMin.value = group.minimo;
    modifierGroupMax.value = group.maximo;
    modifierGroupOrder.value = group.orden || 0;
    modifierGroupDescription.value = group.descripcion || '';
    group.opciones.forEach(option => agregarFilaOpcionModificador(option));
    btnArchiveModifierGroup.disabled = false;
}

function nuevoGrupoModificadores() {
    modifierCatalogSelect.value = '';
    modifierGroupName.value = '';
    modifierGroupCode.value = '';
    modifierGroupMin.value = 0;
    modifierGroupMax.value = 1;
    modifierGroupOrder.value = configuratorCatalog.grupos.length;
    modifierGroupDescription.value = '';
    modifierOptionEditor.innerHTML = '';
    agregarFilaOpcionModificador({ nombre: 'Sin cambio', diferenciaPrecio: 0, predeterminada: true });
    btnArchiveModifierGroup.disabled = true;
    modifierGroupName.focus();
}

async function guardarGrupoModificadores(event) {
    event.preventDefault();
    const groupId = Number(modifierCatalogSelect.value || 0);
    const opciones = [...modifierOptionEditor.querySelectorAll('.modifier-option-row')].map(row => ({
        id: row.dataset.optionId ? Number(row.dataset.optionId) : undefined,
        nombre: row.querySelector('[data-field="name"]').value.trim(),
        diferenciaPrecio: Number(row.querySelector('[data-field="price"]').value),
        predeterminada: row.querySelector('[data-field="default"]').checked,
        activa: true,
    }));
    const body = {
        nombre: modifierGroupName.value.trim(), codigo: modifierGroupCode.value.trim(), descripcion: modifierGroupDescription.value.trim(),
        minimo: Number(modifierGroupMin.value), maximo: Number(modifierGroupMax.value), orden: Number(modifierGroupOrder.value), opciones,
    };
    try {
        const response = await fetch(groupId ? `/api/admin/configurador/grupos/${groupId}` : '/api/admin/configurador/grupos', {
            method: groupId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo guardar el grupo.');
        configuratorCatalog = data;
        renderizarConfiguradorProducto();
        renderizarSelectorCatalogoModificadores(data.id || groupId);
        mostrarToast('Grupo y opciones guardados.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

async function archivarGrupoModificadores() {
    const groupId = Number(modifierCatalogSelect.value || 0);
    if (!groupId || !window.confirm('¿Archivar este grupo? Se retirará de los productos, pero permanecerá en pedidos históricos.')) return;
    try {
        const response = await fetch(`/api/admin/configurador/grupos/${groupId}`, { method: 'DELETE' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo archivar el grupo.');
        configuratorCatalog = data;
        renderizarConfiguradorProducto();
        renderizarSelectorCatalogoModificadores();
        mostrarToast('Grupo archivado sin afectar pedidos históricos.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

function agregarFilaVariante(variant = {}) {
    variantEditor.querySelector('.empty-configurator')?.remove();
    const row = document.createElement('div');
    row.className = `variant-editor-row${variant.activa === false ? ' inactive' : ''}`;
    if (variant.id) row.dataset.variantId = variant.id;
    row.innerHTML = `
        <div class="form-group variant-name-field">
            <label>Nombre</label>
            <input type="text" data-field="name" maxlength="100" required value="${escaparAdminHtml(variant.nombre || '')}" placeholder="Ej. Grande (591 ml)">
        </div>
        <div class="form-group variant-price-field">
            <label>Diferencia ($)</label>
            <input type="number" data-field="price" min="-10000" max="10000" step="0.01" required value="${Number(variant.diferenciaPrecio || 0)}">
        </div>
        <label class="compact-check" title="Variante predeterminada">
            <input type="radio" name="defaultProductVariant" data-field="default" ${variant.predeterminada ? 'checked' : ''}>
            <span>Predeterminada</span>
        </label>
        <label class="compact-check" title="Variante disponible">
            <input type="checkbox" data-field="active" ${variant.activa !== false ? 'checked' : ''}>
            <span>Activa</span>
        </label>
        <button type="button" class="btn-delete variant-remove">Retirar</button>
    `;
    const active = row.querySelector('[data-field="active"]');
    const defaultRadio = row.querySelector('[data-field="default"]');
    active.addEventListener('change', () => {
        row.classList.toggle('inactive', !active.checked);
        if (!active.checked) defaultRadio.checked = false;
        asegurarVariantePredeterminada();
    });
    defaultRadio.addEventListener('change', () => {
        if (defaultRadio.checked) active.checked = true;
        row.classList.remove('inactive');
    });
    row.querySelector('.variant-remove').addEventListener('click', () => {
        row.remove();
        asegurarVariantePredeterminada();
    });
    variantEditor.appendChild(row);
    asegurarVariantePredeterminada();
}

function asegurarVariantePredeterminada() {
    const activeRows = [...variantEditor.querySelectorAll('.variant-editor-row')]
        .filter(row => row.querySelector('[data-field="active"]').checked);
    if (activeRows.length && !activeRows.some(row => row.querySelector('[data-field="default"]').checked)) {
        activeRows[0].querySelector('[data-field="default"]').checked = true;
    }
}

function renderizarConfiguradorProducto() {
    const productId = Number(configuratorProductSelect.value);
    const product = configuratorCatalog.productos.find(entry => entry.id === productId);
    variantEditor.innerHTML = '';
    modifierGroupEditor.innerHTML = '';
    if (!product) {
        variantEditor.innerHTML = '<p class="empty-configurator">No hay productos activos para configurar.</p>';
        return;
    }
    product.variantes.forEach(variant => agregarFilaVariante(variant));
    if (!product.variantes.length) variantEditor.innerHTML = '<p class="empty-configurator">Este producto usa solamente su precio base. Agrega una variante si necesitas tamaños o presentaciones.</p>';

    const linked = new Set(product.gruposModificadoresIds);
    configuratorCatalog.grupos.forEach(group => {
        const label = document.createElement('label');
        label.className = 'modifier-admin-card';
        const rule = group.obligatorio
            ? `Obligatorio · ${group.minimo === group.maximo ? group.minimo : `${group.minimo}–${group.maximo}`}`
            : `Opcional · máx. ${group.maximo}`;
        const options = group.opciones.slice(0, 6).map(option => option.nombre).join(', ');
        const remainder = Math.max(0, group.opciones.length - 6);
        label.innerHTML = `
            <input type="checkbox" value="${group.id}" ${linked.has(group.id) ? 'checked' : ''}>
            <span class="modifier-admin-copy">
                <span class="modifier-admin-title"><strong>${escaparAdminHtml(group.nombre)}</strong><em>${escaparAdminHtml(rule)}</em></span>
                <small>${escaparAdminHtml(group.descripcion || '')}</small>
                <span>${escaparAdminHtml(options)}${remainder ? ` y ${remainder} más` : ''}</span>
            </span>
        `;
        modifierGroupEditor.appendChild(label);
    });
}

async function guardarConfiguradorProducto(event) {
    event.preventDefault();
    const productId = Number(configuratorProductSelect.value);
    if (!productId) return;
    const variantes = [...variantEditor.querySelectorAll('.variant-editor-row')].map(row => ({
        id: row.dataset.variantId ? Number(row.dataset.variantId) : undefined,
        nombre: row.querySelector('[data-field="name"]').value.trim(),
        diferenciaPrecio: Number(row.querySelector('[data-field="price"]').value),
        predeterminada: row.querySelector('[data-field="default"]').checked,
        activa: row.querySelector('[data-field="active"]').checked,
    }));
    const gruposModificadoresIds = [...modifierGroupEditor.querySelectorAll('input[type="checkbox"]:checked')].map(input => Number(input.value));
    try {
        const response = await fetch(`/api/admin/configurador/productos/${productId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ variantes, gruposModificadoresIds }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo guardar la personalización.');
        configuratorCatalog = data;
        renderizarConfiguradorProducto();
        mostrarToast('Personalización guardada y auditada.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

let notificationAdminState = { plantillas: [], cola: [] };

async function cargarSaludOperativaAdmin() {
    const summary=document.getElementById('operationalHealthSummary'),alerts=document.getElementById('operationalHealthAlerts'); summary.innerHTML='<p class="chart-unavailable">Comprobando servicios…</p>'; alerts.innerHTML='';
    try { const response=await fetch('/api/admin/operacion/salud'),data=await response.json(); if(!response.ok)throw new Error(data.error||'No se pudo comprobar la operación.'); summary.innerHTML=[['Estado',data.estado.toUpperCase(),`Revisión ${new Date(data.revisadoEn).toLocaleTimeString('es-MX')}`],['PostgreSQL',`${data.baseDeDatos.latenciaMs} ms`,`${data.baseDeDatos.migracionesAplicadas} migraciones`],['Solicitudes',data.aplicacion.solicitudes,`${data.aplicacion.promedioMs} ms promedio`],['Errores 5xx',data.aplicacion.errores5xx,`${data.aplicacion.memoriaMb} MB memoria`],['Cola pendiente',data.colas.pendientes,`${data.colas.fallidas} fallidas`],['SLA vencido',data.operacion.ticketsSlaVencido,`${data.operacion.excepcionesInventario} excepciones de stock`]].map(([label,value,detail])=>`<article><span>${label}</span><strong>${value}</strong><small>${detail}</small></article>`).join(''); alerts.innerHTML=data.alertas.length?data.alertas.map(alert=>`<div class="health-alert ${alert.nivel}"><strong>${escaparAdminHtml(alert.codigo)}</strong><span>${alert.cantidad}</span></div>`).join(''):'<div class="health-all-clear">Sin alertas críticas activas.</div>'; } catch(error){summary.innerHTML=`<p class="chart-unavailable">${escaparAdminHtml(error.message)}</p>`;}
}

async function cargarNotificacionesAdmin() {
    const templatesContainer=document.getElementById('notificationTemplatesAdmin'), queueContainer=document.getElementById('notificationQueueAdmin');
    templatesContainer.innerHTML='<p class="chart-unavailable">Cargando plantillas…</p>'; queueContainer.innerHTML='<p class="chart-unavailable">Cargando cola…</p>';
    try {
        const response=await fetch('/api/admin/notificaciones'); const data=await response.json();
        if(!response.ok) throw new Error(data.error||'No se pudo cargar el centro de avisos.');
        notificationAdminState=data;
        templatesContainer.innerHTML=data.plantillas.length?data.plantillas.map(template=>`<form class="notification-template-card" data-notification-template="${template.id}"><header><div><span>${escaparAdminHtml(template.evento)} · ${escaparAdminHtml(template.canal)}</span><strong>${escaparAdminHtml(template.codigo)}</strong></div><label><input name="activa" type="checkbox" ${template.activa?'checked':''}> Activa</label></header><label>Asunto<input name="asunto" maxlength="255" value="${escaparAdminHtml(template.asunto||'')}"></label><label>Mensaje<textarea name="cuerpo" maxlength="10000" required>${escaparAdminHtml(template.cuerpo)}</textarea></label><footer><small>Versión ${template.version}</small><button class="btn-submit compact-action" type="submit">Guardar</button></footer></form>`).join(''):'<p class="chart-unavailable">No hay plantillas.</p>';
        const counts=data.cola.reduce((result,item)=>{result[item.estado]=(result[item.estado]||0)+1;return result;},{});
        document.getElementById('notificationQueueSummary').innerHTML=`<div><strong>${escaparAdminHtml((data.transporteCorreo?.modo||'disabled').toUpperCase())}</strong><span>TRANSPORTE</span></div>`+['PENDING','SENT','FAILED','CANCELLED'].map(status=>`<div><strong>${counts[status]||0}</strong><span>${status}</span></div>`).join('');
        queueContainer.innerHTML=data.cola.length?data.cola.slice(0,60).map(item=>`<article><span class="notification-queue-status status-${item.estado.toLowerCase()}">${item.estado}</span><div><strong>${escaparAdminHtml(item.evento)} · ${escaparAdminHtml(item.canal)}</strong><small>Usuario #${item.usuarioId} · intento ${item.intentos}/${item.maximoIntentos}</small>${item.referenciaProveedor?`<small>Referencia: ${escaparAdminHtml(item.referenciaProveedor)}</small>`:''}${item.error?`<small class="notification-error">${escaparAdminHtml(item.error)}</small>`:''}</div><time>${new Date(item.fecha).toLocaleString('es-MX')}</time></article>`).join(''):'<p class="chart-unavailable">La cola está vacía.</p>';
    } catch(error){ templatesContainer.innerHTML=`<p class="chart-unavailable">${escaparAdminHtml(error.message)}</p>`; queueContainer.innerHTML=''; }
}

async function guardarPlantillaNotificacionAdmin(event) {
    const form=event.target.closest('[data-notification-template]'); if(!form) return; event.preventDefault();
    const payload={ asunto:form.elements.asunto.value.trim()||null, cuerpo:form.elements.cuerpo.value.trim(), activa:form.elements.activa.checked };
    try { const response=await fetch(`/api/admin/notificaciones/plantillas/${form.dataset.notificationTemplate}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}); const data=await response.json(); if(!response.ok) throw new Error(data.error||'No se pudo guardar la plantilla.'); mostrarToast('Plantilla actualizada y auditada.','success'); await cargarNotificacionesAdmin(); } catch(error){ mostrarToast(error.message,'error'); }
}

async function procesarNotificacionesAdmin() {
    const button=document.getElementById('btnProcessNotificationsAdmin'); button.disabled=true;
    try { const response=await fetch('/api/admin/notificaciones/procesar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({limite:100})}); const data=await response.json(); if(!response.ok) throw new Error(data.error||'No se pudo procesar la cola.'); mostrarToast(`${data.enviadas} avisos entregados; ${data.fallidas} con reintento; ${data.recuperadas||0} recuperados.`,data.fallidas?'info':'success'); await cargarNotificacionesAdmin(); } catch(error){ mostrarToast(error.message,'error'); } finally { button.disabled=false; }
}

async function cargarConfiguracionComercial() {
    try {
        const response = await fetch('/api/admin/configuracion-comercial');
        const settings = await response.json();
        if (!response.ok) throw new Error(settings.error || 'No se pudo cargar la configuración.');
        if (!settings) throw new Error('La configuración comercial todavía no existe. Ejecuta el seed.');

        commerceCurrency.value = settings.moneda;
        commerceTaxRate.value = settings.tasaImpuesto;
        commerceTips.value = settings.propinasSugeridas.join(', ');
        commercePricesIncludeTax.checked = settings.preciosIncluyenImpuestos;
        commerceGuestCheckout.checked = settings.compraInvitado;
        commerceScheduledOrders.checked = settings.pedidosProgramados;
        commerceMaxScheduledDays.value = settings.diasMaximosProgramacion;
        commerceOrderInterval.value = settings.intervaloPedidosMinutos;
        commerceCancellationWindow.value = settings.ventanaCancelacionMinutos;
        commerceLoyaltyEnabled.checked = settings.fidelidadHabilitada;
        commercePointsPerCurrency.value = settings.puntosPorMoneda;
        commerceCurrencyPerPoint.value = settings.valorMonedaPorPunto;
        commerceMinimumRedeem.value = settings.minimoCanjePuntos;
        commerceMaximumRedeemPercent.value = settings.maximoCanjePorcentaje;
        commercePointsExpirationDays.value = settings.vencimientoPuntosDias || 365;
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

async function guardarConfiguracionComercial(event) {
    event.preventDefault();
    const tips = commerceTips.value.split(',').map(value => Number(value.trim())).filter(Number.isFinite);
    if (!tips.length) {
        mostrarToast('Agrega al menos una opción de propina válida.', 'error');
        return;
    }

    try {
        const response = await fetch('/api/admin/configuracion-comercial', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                moneda: commerceCurrency.value.trim().toUpperCase(),
                tasaImpuesto: Number(commerceTaxRate.value),
                propinasSugeridas: tips,
                preciosIncluyenImpuestos: commercePricesIncludeTax.checked,
                compraInvitado: commerceGuestCheckout.checked,
                pedidosProgramados: commerceScheduledOrders.checked,
                diasMaximosProgramacion: Number(commerceMaxScheduledDays.value),
                intervaloPedidosMinutos: Number(commerceOrderInterval.value),
                ventanaCancelacionMinutos: Number(commerceCancellationWindow.value),
                fidelidadHabilitada: commerceLoyaltyEnabled.checked,
                puntosPorMoneda: Number(commercePointsPerCurrency.value),
                valorMonedaPorPunto: Number(commerceCurrencyPerPoint.value),
                minimoCanjePuntos: Number(commerceMinimumRedeem.value),
                maximoCanjePorcentaje: Number(commerceMaximumRedeemPercent.value),
                vencimientoPuntosDias: Number(commercePointsExpirationDays.value),
            }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'No se pudo guardar la configuración.');
        mostrarToast('Configuración comercial guardada y auditada.', 'success');
        await cargarConfiguracionComercial();
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

async function procesarVencimientosFidelidad() {
    const original = btnProcessLoyaltyExpirations.textContent;
    btnProcessLoyaltyExpirations.disabled = true;
    btnProcessLoyaltyExpirations.textContent = 'Procesando…';
    try {
        const response = await fetch('/api/admin/fidelidad/vencimientos/procesar', { method: 'POST' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'No se pudieron procesar los vencimientos.');
        const postponed = result.cuentasPospuestas ? `; ${result.cuentasPospuestas} cuentas pospuestas por reservas activas` : '';
        mostrarToast(`${result.puntosVencidos} puntos vencidos en ${result.movimientosCreados} movimientos${postponed}.`, 'success');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    } finally {
        btnProcessLoyaltyExpirations.disabled = false;
        btnProcessLoyaltyExpirations.textContent = original;
    }
}

// Cargar la lista de productos para inventario
async function cargarInventario() {
    try {
        if (!adminBranches.length) {
            const branchResponse = await fetch('/api/sucursales');
            const branchData = await branchResponse.json();
            if (!branchResponse.ok) throw new Error(branchData.error || 'No se pudieron cargar las sucursales.');
            adminBranches = branchData;
        }
        const activeBranches = adminBranches.filter(branch => branch.activa !== false);
        const previousBranch = Number(inventoryBranch.value || inventoryContext.branchId);
        inventoryBranch.innerHTML = activeBranches.map(branch => `<option value="${branch.id}">${escaparAdminHtml(branch.nombre)}</option>`).join('');
        const selectedBranch = activeBranches.find(branch => branch.id === previousBranch)
            || activeBranches.find(branch => branch.predeterminada)
            || activeBranches[0];
        if (!selectedBranch) throw new Error('No hay una sucursal activa para administrar existencias.');
        inventoryBranch.value = String(selectedBranch.id);
        inventoryContext = { branchId: selectedBranch.id, channel: inventoryChannel.value || 'WEB' };
        const params = new URLSearchParams({ sucursalId: inventoryContext.branchId, canal: inventoryContext.channel });
        const response = await fetch(`/api/admin/existencias-productos?${params}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Error al cargar catálogo');
        productos = data.productos;
        inventoryContextHint.textContent = `${data.contexto.sucursal.name} · ${inventoryChannel.options[inventoryChannel.selectedIndex].text}`;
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
        const nombreSeguro = escaparAdminHtml(prod.nombre);
        const categoriaSegura = escaparAdminHtml(prod.categoria);
        const imagenSegura = escaparAdminHtml(prod.imagen);

        row.innerHTML = `
            <td><strong>#${prod.id}</strong></td>
            <td><img class="table-img secure-fallback-image" src="${imagenSegura}" data-fallback-src="${obtenerImagenDefecto(prod.nombre)}" alt="${nombreSeguro}" loading="lazy" decoding="async" referrerpolicy="no-referrer"></td>
            <td><strong>${nombreSeguro}</strong></td>
            <td><span class="order-status-badge">${categoriaSegura}</span></td>
            <td>$${prod.precio.toFixed(2)}</td>
            <td>${prod.descuento > 0 ? `<span style="color:var(--danger); font-weight:bold;">${prod.descuento}% OFF</span>` : 'Sin dcto.'}</td>
            <td>
                <div class="quick-stock-form">
                    <span class="stock-badge ${warningClass}" title="${prod.ofertaConfigurada ? 'Oferta configurada' : 'Sin oferta; al guardar se creara'}">${prod.stock}</span>
                    <input type="number" class="stock-input" id="stock-input-${prod.id}" value="${prod.stock}" min="0">
                    <button class="btn-update-stock" data-admin-action="stock-update" data-product-id="${prod.id}" title="Actualizar Stock">✓</button>
                </div>
            </td>
            <td><strong>${prod.likes || 0}</strong></td>
            <td>
                <div class="actions-cell">
                    <button class="btn-edit" data-admin-action="product-edit" data-product-id="${prod.id}">Editar</button>
                    <button class="btn-edit" style="background:#4a372c;" data-admin-action="product-reviews" data-product-id="${prod.id}">Reseñas</button>
                    <button class="btn-delete" data-admin-action="product-delete" data-product-id="${prod.id}">Eliminar</button>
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
        const response = await fetch(`/api/admin/existencias-productos/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stock: nuevoStock, sucursalId: inventoryContext.branchId, canal: inventoryContext.channel })
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Error al actualizar stock');
        await cargarInventario();
        mostrarToast(data.mensaje || 'Stock contextual actualizado correctamente.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast('Error al actualizar stock.', 'error');
    }
}

function analyticsQueryString() {
    const params=new URLSearchParams({desde:document.getElementById('analyticsFrom').value,hasta:document.getElementById('analyticsTo').value});
    const branch=document.getElementById('analyticsBranch').value,channel=document.getElementById('analyticsChannel').value,fulfillment=document.getElementById('analyticsFulfillment').value;
    if(branch) params.set('sucursalId',branch); if(channel) params.set('canal',channel); if(fulfillment) params.set('modalidad',fulfillment); return params.toString();
}

async function cargarReporteAdmin() {
    try {
        if(!adminBranches.length){const branchResponse=await fetch('/api/admin/sucursales');const branchData=await branchResponse.json();if(branchResponse.ok)adminBranches=branchData;}
        const branchSelect=document.getElementById('analyticsBranch'),previous=branchSelect.value;
        branchSelect.innerHTML='<option value="">Todas</option>'+adminBranches.filter(branch=>branch.activa).map(branch=>`<option value="${branch.id}">${escaparAdminHtml(branch.nombre)}</option>`).join(''); if([...branchSelect.options].some(option=>option.value===previous))branchSelect.value=previous;
        const today=new Date(),from=new Date(today.getTime()-29*86_400_000); if(!document.getElementById('analyticsTo').value)document.getElementById('analyticsTo').value=today.toISOString().slice(0,10); if(!document.getElementById('analyticsFrom').value)document.getElementById('analyticsFrom').value=from.toISOString().slice(0,10);
        const response=await fetch(`/api/admin/reportes/resumen?${analyticsQueryString()}`),data=await response.json(); if(!response.ok)throw new Error(data.error||'No se pudo construir el reporte.');
        const sales=data.ventas;
        document.getElementById('analyticsExecutiveKpis').innerHTML=[['Venta neta',`$${sales.netRevenue.toFixed(2)}`,'Cobrado menos reembolsos'],['Ticket promedio',`$${sales.averageTicket.toFixed(2)}`,`${sales.captured} pagos capturados`],['Reembolsos',`$${sales.refunds.toFixed(2)}`,`Venta bruta $${sales.grossRevenue.toFixed(2)}`],['Entregas a tiempo',sales.onTimeDelivered+sales.lateDelivered?`${Math.round(sales.onTimeDelivered/(sales.onTimeDelivered+sales.lateDelivered)*100)}%`:'—',`${sales.onTimeDelivered} a tiempo · ${sales.lateDelivered} tarde`],['Descuentos',`$${sales.discounts.toFixed(2)}`,'Promociones aplicadas'],['Propinas',`$${sales.tips.toFixed(2)}`,'Importe capturado']].map(([label,value,detail])=>`<article><span>${label}</span><strong>${value}</strong><small>${detail}</small></article>`).join('');
        const reconciliation=data.conciliacionCaja;
        document.getElementById('analyticsCashReconciliation').innerHTML=`<div class="reconciliation-state ${reconciliation.reconciled?'ok':'warning'}"><span>${reconciliation.reconciled?'Conciliada':'Con diferencia'}</span><strong>$${reconciliation.difference.toFixed(2)}</strong></div><dl><div><dt>Efectivo según pagos</dt><dd>$${reconciliation.expected.toFixed(2)}</dd></div><div><dt>Movimientos de caja</dt><dd>$${reconciliation.ledger.toFixed(2)}</dd></div></dl>`;
        const operation=data.operacion;
        document.getElementById('analyticsOperationalExceptions').innerHTML=[['Tickets SLA vencido',operation.ticketsSlaVencido],['Excepciones de inventario',operation.excepcionesInventario],['Órdenes de compra abiertas',operation.ordenesCompraAbiertas],['Variación de costo',`$${operation.variacionCostoCompra.toFixed(2)}`]].map(([label,value])=>`<div class="analytics-exception-row"><span>${label}</span><strong>${value}</strong></div>`).join('');
        totalOrdersCount.textContent=sales.orders; totalEarningsVal.textContent=`$${sales.netRevenue.toFixed(2)}`;
    } catch(error){mostrarToast(error.message,'error');}
}

function exportarReporteAdmin(){window.location.assign(`/api/admin/reportes/exportar.csv?${analyticsQueryString()}`);}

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
    const totalRecaudado = pedidos.reduce((sum, pedido) => {
        if (!['Pagado', 'Reembolso parcial'].includes(pedido.estadoPago)) return sum;
        return sum + Number(pedido.pago?.monto || pedido.total) - Number(pedido.pago?.reembolsado || 0);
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
        const metodo = ped.metodoPago || 'Efectivo';
        const pagoRegistrado = ['Pagado', 'Reembolso parcial', 'Reembolsado'].includes(ped.estadoPago);
        const paymentLabel = `<span class="payment-badge ${metodo.includes('Tarjeta') ? 'card' : 'cash'}">
            ${metodo.includes('Tarjeta') ? '💳' : '💵'} ${metodo} (${ped.estadoPago})
        </span>`;

        // Definir botón de acción condicional para pedidos pendientes
        let actionButtonMarkup = '';
        if (!pagoRegistrado && !metodo.includes('Tarjeta')) {
            actionButtonMarkup = `<button class="btn-entregar" data-admin-action="collect-payment" data-order-id="${ped.id}" title="Confirmar el pago en efectivo">Registrar cobro</button>`;
        } else if (Number(ped.pago?.saldoReembolsable || 0) > 0 && ['Pagado', 'Reembolso parcial'].includes(ped.estadoPago)) {
            actionButtonMarkup = `<button class="btn-refund" data-admin-action="refund" data-order-id="${ped.id}">Reembolsar</button>`;
        }

        row.innerHTML = `
            <td><strong>#${ped.id}</strong></td>
            <td>${fechaFormateada}</td>
            <td>${itemsListHtml}</td>
            <td><strong style="color:var(--primary); font-size:15px;">$${ped.total.toFixed(2)}</strong></td>
            <td>${paymentLabel}</td>
            <td>
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <span class="order-status-badge">${ped.estado}</span>
                    ${actionButtonMarkup}
                </div>
            </td>
        `;
        salesTableBody.appendChild(row);
    });
}

// Registrar el cobro en efectivo sin alterar el flujo operativo del pedido
async function registrarCobro(event, id) {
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
        const order = pedidos.find(entry => entry.id === id);
        const response = await fetch(`/api/admin/pedidos/${id}/pago`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ versionEsperada: order?.pago?.version }) });

        if (!response.ok) throw new Error('Error al actualizar el estado del pedido');
        
        pedidos = await response.json();
        renderizarVentas();
        mostrarToast('Cobro registrado con éxito.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast('Error al actualizar el pedido.', 'error');
        // Si hay error en la petición, rehabilitamos el botón para permitir reintentar
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Registrar cobro';
        }
    }
}

function abrirModalReembolso(id) {
    const order = pedidos.find(entry => entry.id === id);
    if (!order?.pago || Number(order.pago.saldoReembolsable) <= 0) return;
    refundOrderId = id;
    const available = Number(order.pago.saldoReembolsable);
    refundAmount.max = available.toFixed(2);
    refundAmount.value = available.toFixed(2);
    refundReason.value = '';
    refundAvailable.textContent = `Saldo disponible: $${available.toFixed(2)} ${order.moneda || 'MXN'}`;
    refundOrderSummary.textContent = `${order.folio || `Pedido #${id}`} · ${order.metodoPago} · ${order.estadoPago}`;
    refundModalOverlay.hidden = false;
    refundReason.focus();
}

function cerrarModalReembolso() {
    refundModalOverlay.hidden = true;
    refundOrderId = null;
    refundForm.reset();
}

async function registrarReembolsoAdmin(event) {
    event.preventDefault();
    if (!refundOrderId) return;
    const key = globalThis.crypto?.randomUUID?.() || `refund-${refundOrderId}-${Date.now()}`;
    const submit = refundForm.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
        const response = await fetch(`/api/admin/pedidos/${refundOrderId}/reembolsos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
            body: JSON.stringify({ monto: Number(refundAmount.value), motivo: refundReason.value.trim(), claveIdempotencia: key })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo registrar el reembolso.');
        pedidos = pedidos.map(order => order.id === data.id ? data : order);
        cerrarModalReembolso();
        renderizarVentas();
        renderizarTableroCocina();
        mostrarToast('Reembolso registrado en el libro financiero.', 'success');
    } catch (error) {
        mostrarToast(error.message, 'error');
    } finally {
        submit.disabled = false;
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
    if (!editMode) formData.append('stock', stock);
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
    prodStock.disabled = true;
    prodCategoria.value = prod.categoria;
    prodDescuento.value = prod.descuento || 0;
    
    // Configurar imagen existente
    currentImagePath = prod.imagen;
    selectedFile = null;
    if (prod.imagen) {
        previewImg.onerror = () => {
            previewImg.onerror = null;
            previewImg.src = obtenerImagenDefecto(prod.nombre);
        };
        previewImg.referrerPolicy = 'no-referrer';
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
    prodStock.disabled = false;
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

async function cargarOperacionCocina() {
    try {
        if (!adminBranches.length) {
            const response = await fetch('/api/admin/sucursales');
            adminBranches = await response.json();
            if (!response.ok) throw new Error(adminBranches.error || 'No se pudieron cargar las sucursales.');
        }
        const branch = adminBranches.find(entry => entry.predeterminada) || adminBranches.find(entry => entry.activa);
        if (!branch) return;
        const response = await fetch(`/api/admin/operacion?sucursalId=${branch.id}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo cargar la operación.');
        operationsState = { ...data, branchId: branch.id };
        renderizarOperacionCocina();
    } catch (error) { mostrarToast(error.message, 'error'); }
}

function renderizarOperacionCocina() {
    document.getElementById('operationsStations').innerHTML = operationsState.estaciones.map(station => `<article class="operations-station" style="--station-color:${station.color}"><div><strong>${escaparAdminHtml(station.nombre)}</strong><small>${station.enPreparacion}/${station.capacidad} activas</small></div><label>Capacidad simultánea <input type="number" min="1" max="500" value="${station.capacidad}" data-station-capacity="${station.id}"><button type="button" data-save-station="${station.id}">Guardar</button></label></article>`).join('');
    document.querySelectorAll('[data-save-station]').forEach(button => button.addEventListener('click', () => guardarCapacidadEstacion(Number(button.dataset.saveStation))));
    document.getElementById('operationsPauses').innerHTML = operationsState.pausas.length ? operationsState.pausas.map(pause => `<article class="operations-pause"><div><strong>${escaparAdminHtml(pause.motivo)}</strong><small>${etiquetaAlcancePausa(pause)} · ${pause.creadoPor}${pause.terminaEn ? ` · hasta ${new Date(pause.terminaEn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</small></div><button type="button" data-resume-pause="${pause.id}">Reanudar</button></article>`).join('') : '<p class="chart-unavailable">Operación normal: no hay pausas activas.</p>';
    document.querySelectorAll('[data-resume-pause]').forEach(button => button.addEventListener('click', () => reanudarPausaOperativa(Number(button.dataset.resumePause))));
}

function etiquetaAlcancePausa(pause) { return pause.alcance === 'BRANCH' ? 'Toda la sucursal' : pause.alcance === 'FULFILLMENT' ? `Modalidad ${pause.modalidad}` : `Estación ${pause.estacion}`; }

function abrirModalPausaOperativa() {
    operationalPauseForm.reset();
    document.getElementById('operationalPauseStation').innerHTML = operationsState.estaciones.map(station => `<option value="${station.id}">${escaparAdminHtml(station.nombre)}</option>`).join('');
    actualizarCamposPausaOperativa();
    document.getElementById('operationalPauseModalOverlay').hidden = false;
}
function cerrarModalPausaOperativa() { document.getElementById('operationalPauseModalOverlay').hidden = true; operationalPauseForm.reset(); }
function actualizarCamposPausaOperativa() { document.getElementById('operationalPauseModeField').hidden = operationalPauseScope.value !== 'FULFILLMENT'; document.getElementById('operationalPauseStationField').hidden = operationalPauseScope.value !== 'STATION'; }

async function crearPausaOperativa(event) {
    event.preventDefault();
    const duration = Number(document.getElementById('operationalPauseDuration').value);
    try {
        const response = await fetch('/api/admin/operacion/pausas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sucursalId: operationsState.branchId, alcance: operationalPauseScope.value, modalidad: operationalPauseScope.value === 'FULFILLMENT' ? document.getElementById('operationalPauseMode').value : null, estacionId: operationalPauseScope.value === 'STATION' ? Number(document.getElementById('operationalPauseStation').value) : null, motivo: document.getElementById('operationalPauseReason').value.trim(), terminaEn: duration ? new Date(Date.now() + duration * 60_000).toISOString() : null }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo activar la pausa.');
        cerrarModalPausaOperativa();
        await cargarOperacionCocina();
        mostrarToast('Pausa operativa activa.', 'success');
    } catch (error) { mostrarToast(error.message, 'error'); }
}

async function reanudarPausaOperativa(id) {
    try { const response = await fetch(`/api/admin/operacion/pausas/${id}/reanudar`, { method: 'POST' }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo reanudar.'); await cargarOperacionCocina(); mostrarToast('Operación reanudada.', 'success'); } catch (error) { mostrarToast(error.message, 'error'); }
}

async function guardarCapacidadEstacion(id) {
    const input = document.querySelector(`[data-station-capacity="${id}"]`);
    try { const response = await fetch(`/api/admin/operacion/estaciones/${id}/capacidad`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ capacidad: Number(input.value) }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo guardar la capacidad.'); await cargarOperacionCocina(); mostrarToast('Capacidad actualizada.', 'success'); } catch (error) { mostrarToast(error.message, 'error'); }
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
        if (ped.estado === 'Entregado' || ped.estado === 'Cancelado') return;
        let targetContainer = null;
        let actionButtonMarkup = '';
        const accepted = ped.produccion?.decision === 'ACCEPTED';
        const tasks = ped.produccion?.tareas || [];
        const allCompleted = tasks.length > 0 && tasks.every(task => task.estadoCodigo === 'COMPLETED');

        if (ped.estado === 'Pendiente') {
            targetContainer = colPendiente;
            countPendiente++;
            actionButtonMarkup = accepted
                ? '<span class="production-waiting-label">Inicia una línea para comenzar</span>'
                : `<div class="kitchen-decision"><button class="kanban-action-btn prepare-btn" data-admin-action="kitchen-accept" data-order-id="${ped.id}">Aceptar</button><button class="kanban-action-btn kitchen-reject-btn" data-admin-action="kitchen-reject" data-order-id="${ped.id}">Rechazar</button></div>`;
        } else if (ped.estado === 'En preparación') {
            targetContainer = colPreparando;
            countPreparando++;
            actionButtonMarkup = allCompleted
                ? `<button class="kanban-action-btn ready-btn" data-admin-action="order-status" data-order-id="${ped.id}" data-status="Listo para entregar">Verificar y marcar listo</button>`
                : '<span class="production-waiting-label">Completa todas las líneas</span>';
        } else if (ped.estado === 'Listo para entregar') {
            targetContainer = colListo;
            countListo++;
            const esEfectivoPendiente = (ped.metodoPago || '').includes('Efectivo') && ped.estadoPago !== 'Pagado';
            actionButtonMarkup = esEfectivoPendiente
                ? `<button class="kanban-action-btn ready-btn" data-admin-action="kitchen-cash" data-order-id="${ped.id}">Confirmar cobro</button>`
                : `<button class="kanban-action-btn deliver-btn" data-admin-action="order-status" data-order-id="${ped.id}" data-status="Entregado">Verificar entrega</button>`;
        }

        if (targetContainer) {
            const card = document.createElement('div');
            card.className = 'kanban-card';
            
            const dateStr = new Date(ped.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            const itemsHtml = ped.productos.map(item => `<li><strong>${item.cantidad}x</strong> ${item.nombre}</li>`).join('');
            const itemById = new Map(ped.productos.map(item => [item.lineaPedidoId, item]));
            const tasksHtml = tasks.length ? `<div class="production-task-list">${tasks.map(task => renderizarTareaProduccion(task, itemById.get(task.articuloPedidoId))).join('')}</div>` : '';
            const productionMeta = accepted ? `<div class="production-order-meta"><span>Aceptó ${ped.produccion.aceptadoPor || 'operador'}</span><span>${tasks.length} línea${tasks.length === 1 ? '' : 's'}</span><span>${ped.produccion.prometidoPara ? `Promesa ${new Date(ped.produccion.prometidoPara).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Promesa pendiente'}</span></div>` : '';

            card.innerHTML = `
                <div class="kanban-card-header">
                    <span class="order-id">Pedido #${ped.id}</span>
                    <span class="order-time">⏰ ${dateStr}</span>
                </div>
                <div class="kanban-card-body">
                    <ul class="kanban-items-list">
                        ${itemsHtml}
                    </ul>
                    ${productionMeta}
                    ${tasksHtml}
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

async function aceptarPedidoCocina(id) {
    try {
        const order = pedidos.find(entry => entry.id === id);
        const response = await fetch(`/api/admin/pedidos/${id}/aceptar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ versionEsperada: order?.version }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo aceptar el pedido.');
        await Promise.all([cargarPedidosCocina(), cargarOperacionCocina()]);
        mostrarToast('Pedido aceptado y dividido por estaciones.', 'success');
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

function abrirRechazoPedido(id) {
    const order = pedidos.find(entry => entry.id === id);
    productionActionForm.reset();
    productionActionMode.value = 'REJECT';
    productionActionEntityId.value = id;
    productionActionTitle.textContent = 'Rechazar pedido';
    productionActionSummary.textContent = `${order?.folio || `Pedido #${id}`} · el stock y el pago se revertirán en la misma transacción.`;
    productionIssueTypeField.hidden = true;
    productionSubstitutionField.hidden = true;
    productionPriceAdjustmentField.hidden = true;
    productionActionModalOverlay.hidden = false;
}

function abrirIncidenciaTarea(id, preferredType = '') {
    const order = pedidos.find(entry => entry.produccion?.tareas?.some(task => task.id === id));
    const task = order?.produccion?.tareas?.find(entry => entry.id === id);
    productionActionForm.reset();
    productionActionMode.value = 'ISSUE';
    productionActionEntityId.value = id;
    productionActionTitle.textContent = 'Registrar incidencia';
    productionActionSummary.textContent = `${order?.folio || 'Pedido'} · ${task?.estacion || 'Estación'} · ${task?.estado || ''}`;
    productionIssueTypeField.hidden = false;
    productionPriceAdjustmentField.hidden = false;
    productionIssueType.value = preferredType || 'OUT_OF_STOCK';
    productionSubstitutionField.hidden = productionIssueType.value !== 'SUBSTITUTION';
    productionPriceAdjustment.value = '0';
    productionActionModalOverlay.hidden = false;
}

function cerrarModalAccionProduccion() {
    productionActionModalOverlay.hidden = true;
    productionActionForm.reset();
}

async function guardarAccionProduccion(event) {
    event.preventDefault();
    const mode = productionActionMode.value;
    const id = Number(productionActionEntityId.value);
    const submit = productionActionForm.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
        let url;
        let body;
        if (mode === 'REJECT') {
            const order = pedidos.find(entry => entry.id === id);
            url = `/api/admin/pedidos/${id}/rechazar`;
            body = { motivo: productionActionReason.value.trim(), versionEsperada: order?.version };
        } else {
            url = `/api/admin/produccion/tareas/${id}/incidencias`;
            body = {
                tipo: productionIssueType.value,
                descripcion: productionActionReason.value.trim(),
                sustitucion: productionSubstitution.value.trim(),
                ajustePrecio: Number(productionPriceAdjustment.value || 0),
            };
        }
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo registrar la acción.');
        cerrarModalAccionProduccion();
        await Promise.all([cargarPedidosCocina(), cargarOperacionCocina()]);
        mostrarToast(mode === 'REJECT' ? 'Pedido rechazado con trazabilidad.' : 'Incidencia registrada.', 'success');
    } catch (error) {
        mostrarToast(error.message, 'error');
    } finally {
        submit.disabled = false;
    }
}

async function actualizarTareaProduccion(id, estado) {
    const order = pedidos.find(entry => entry.produccion?.tareas?.some(task => task.id === id));
    const task = order?.produccion?.tareas?.find(entry => entry.id === id);
    try {
        const response = await fetch(`/api/admin/produccion/tareas/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado, versionEsperada: task?.version }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo actualizar la línea.');
        await cargarPedidosCocina();
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

async function resolverIncidenciaProduccion(id) {
    try {
        const response = await fetch(`/api/admin/produccion/incidencias/${id}/resolver`, { method: 'POST' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo resolver la incidencia.');
        await cargarPedidosCocina();
        mostrarToast('Incidencia resuelta; la línea puede continuar.', 'success');
    } catch (error) {
        mostrarToast(error.message, 'error');
    }
}

// Actualizar el estado de preparación de un pedido
async function actualizarEstadoPedido(id, nuevoEstado) {
    try {
        const order = pedidos.find(entry => entry.id === id);
        const response = await fetch(`/api/admin/pedidos/${id}/estado`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado: nuevoEstado, versionEsperada: order?.version })
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Error al actualizar estado');

        pedidos = data;
        renderizarTableroCocina();
        mostrarToast('Pedido actualizado correctamente', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message || 'Error al actualizar estado del pedido.', 'error');
    }
}

function renderizarTareaProduccion(task, item) {
    const actions = [];
    if (task.estadoCodigo === 'QUEUED') actions.push(`<button class="primary" data-admin-action="production-status" data-task-id="${task.id}" data-status="IN_PROGRESS">Iniciar</button>`);
    if (task.estadoCodigo === 'IN_PROGRESS') {
        actions.push(`<button class="primary" data-admin-action="production-status" data-task-id="${task.id}" data-status="COMPLETED">Terminar</button>`);
        actions.push(`<button data-admin-action="production-issue" data-task-id="${task.id}">Incidencia</button>`);
    }
    if (task.estadoCodigo === 'BLOCKED') actions.push(`<button data-admin-action="production-issue" data-task-id="${task.id}">Agregar incidencia</button>`);
    if (task.estadoCodigo === 'COMPLETED') actions.push(`<button data-admin-action="production-issue" data-task-id="${task.id}" data-issue-type="REMAKE">Solicitar rehecho</button>`);
    const openIssues = (task.incidencias || []).filter(issue => issue.estado === 'OPEN');
    const issues = openIssues.map(issue => `<div class="production-issue">${issue.descripcion}${issue.sustitucion ? ` · ${issue.sustitucion}` : ''}<button data-admin-action="resolve-production-issue" data-issue-id="${issue.id}">Resolver</button></div>`).join('');
    return `<div class="production-task ${task.estadoCodigo === 'BLOCKED' ? 'blocked' : ''} ${task.estadoCodigo === 'COMPLETED' ? 'completed' : ''}" style="--station-color:${task.colorEstacion}">
        <div class="production-task-header"><strong>${task.estacion}</strong><span>${task.estado}${task.responsable ? ` · ${task.responsable}` : ''}</span></div>
        <div class="production-task-item">${item ? `${item.cantidad}× ${item.nombre}` : `Línea #${task.articuloPedidoId}`}</div>
        ${issues}
        <div class="production-task-actions">${actions.join('')}</div>
    </div>`;
}

// En pedidos en efectivo, cocina confirma primero el ingreso y luego habilita la entrega.
async function registrarCobroCocina(id) {
    try {
        const order = pedidos.find(entry => entry.id === id);
        const response = await fetch(`/api/admin/pedidos/${id}/pago`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ versionEsperada: order?.pago?.version }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo registrar el cobro');
        pedidos = data;
        renderizarTableroCocina();
        renderizarVentas();
        mostrarToast('Cobro confirmado. El pedido ya puede entregarse.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message || 'Error al registrar el cobro.', 'error');
    }
}

// ==========================================
// MÓDULO DE REPORTES GRÁFICOS (CHART.JS)
// ==========================================
function renderizarGraficosVentas() {
    const ctxTime = document.getElementById('salesTimeChart');
    const ctxCat = document.getElementById('categorySalesChart');
    if (!ctxTime || !ctxCat) return;
    if (typeof Chart !== 'function') {
        ctxTime.parentElement.innerHTML = '<p class="chart-unavailable">El gráfico estará disponible cuando se cargue el componente visual.</p>';
        ctxCat.parentElement.innerHTML = '<p class="chart-unavailable">El gráfico estará disponible cuando se cargue el componente visual.</p>';
        return;
    }

    // Destruir gráficos anteriores para evitar superposiciones de canvas
    if (salesTimeChart) salesTimeChart.destroy();
    if (categorySalesChart) categorySalesChart.destroy();

    // 1. Procesar datos para Ventas en el Tiempo (Agrupar por día)
    const ventasPorDia = {};
    pedidos.forEach(p => {
        // Formato DD/MM
        const date = new Date(p.fecha).toLocaleDateString('es-MX', { month: 'short', day: '2-digit' });
        if (p.estadoPago === 'Pagado') {
            ventasPorDia[date] = (ventasPorDia[date] || 0) + p.total;
        }
    });

    const labelsTime = Object.keys(ventasPorDia);
    const dataTime = Object.values(ventasPorDia);

    // 2. Procesar datos de Ventas por Categoría
    const ventasPorCategoria = {};
    pedidos.forEach(p => {
        if (p.estadoPago === 'Pagado') {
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
        await cargarTicketsSoporteAdmin();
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
                <button class="btn-delete" data-admin-action="delete-suggestion" data-suggestion-id="${sug.id}" style="padding:6px 12px; font-size:11px;">Eliminar sugerencia</button>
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

async function abrirModeracionResenas(productId) {
    const prod = productos.find(p => p.id === productId);
    if (!prod) return;

    activeProductForReviews = prod;

    const overlay = document.getElementById('reviewsModalOverlay');
    const title = document.getElementById('reviewsModalTitle');
    const list = document.getElementById('reviewsModalList');

    if (!overlay || !list || !title) return;

    title.textContent = `💬 Moderar Reseñas - ${prod.nombre}`;
    overlay.style.display = 'flex';
    list.innerHTML = '<div style="padding:20px; color:var(--text-secondary);">Cargando reseñas…</div>';
    try {
        const response = await fetch(`/api/admin/productos/${productId}/resenas`);
        const reviews = await response.json();
        if (!response.ok) throw new Error(reviews.error || 'No se pudieron cargar las reseñas.');
        activeProductForReviews = { ...prod, resenas: reviews, 'reseñas': reviews };
        renderListadoResenasModal();
    } catch (error) {
        list.innerHTML = `<div style="padding:20px; color:var(--danger);">${error.message}</div>`;
    }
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
                <span style="font-weight:700; color:var(--text-primary);">${r.usuario} ${r.compraVerificada ? '<small class="review-verified-badge">Compra verificada</small>' : ''}</span>
                <span style="color:#FF9F0A;">${starsMarkup}</span>
            </div>
            <p style="color:var(--text-secondary); line-height:1.3; margin:2px 0;">"${r.comentario || '(Sin comentario)'}"</p>
            <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.05); padding-top:6px; margin-top:2px;">
                <span style="font-size:10px; color:var(--text-secondary);">${dateStr} · ${r.estado === 'HIDDEN' ? 'Oculta' : 'Publicada'}</span>
                <button class="${r.estado === 'HIDDEN' ? 'btn-submit' : 'btn-delete'}" data-admin-action="moderate-review" data-product-id="${activeProductForReviews.id}" data-review-id="${r.id}" data-status="${r.estado === 'HIDDEN' ? 'PUBLISHED' : 'HIDDEN'}" style="padding:4px 8px; font-size:10px; border-radius:12px;">${r.estado === 'HIDDEN' ? 'Restaurar' : 'Ocultar'}</button>
            </div>
            ${r.motivoModeracion ? `<small style="color:var(--text-secondary);">Motivo: ${r.motivoModeracion}</small>` : ''}
        `;
        list.appendChild(card);
    });
}

function cerrarReviewsModal() {
    const overlay = document.getElementById('reviewsModalOverlay');
    if (overlay) overlay.style.display = 'none';
    activeProductForReviews = null;
}

async function moderarResena(productId, reviewId, estado) {
    const motivo = estado === 'HIDDEN' ? prompt('Motivo para ocultar la reseña (mínimo 5 caracteres):') : '';
    if (estado === 'HIDDEN' && (!motivo || motivo.trim().length < 5)) return;
    try {
        const response = await fetch(`/api/admin/productos/${productId}/resenas/${reviewId}/moderar`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ estado, motivo: motivo?.trim() || '' }),
        });
        const reviews = await response.json();
        if (!response.ok) throw new Error(reviews.error || 'No se pudo moderar la reseña.');
        activeProductForReviews = { ...activeProductForReviews, resenas: reviews, 'reseñas': reviews };
        renderListadoResenasModal();
        await cargarInventario();
        mostrarToast(estado === 'HIDDEN' ? 'Reseña ocultada y auditada.' : 'Reseña restaurada y auditada.', 'success');
    } catch (error) {
        console.error(error);
        mostrarToast(error.message, 'error');
    }
}

let supportTicketsAdmin = [];
async function cargarTicketsSoporteAdmin() {
    const container = document.getElementById('supportTicketsAdminContainer'); if(!container) return;
    container.innerHTML = '<p class="chart-unavailable">Cargando tickets…</p>';
    try { const response=await fetch('/api/admin/soporte/tickets'); const data=await response.json(); if(!response.ok) throw new Error(data.error||'No se pudieron cargar tickets.'); supportTicketsAdmin=data; renderizarTicketsSoporteAdmin(); } catch(error){ container.innerHTML=`<p class="chart-unavailable">${escaparAdminHtml(error.message)}</p>`; }
}

function renderizarTicketsSoporteAdmin() {
    const container=document.getElementById('supportTicketsAdminContainer');
    container.innerHTML=supportTicketsAdmin.length?supportTicketsAdmin.map(ticket=>`<article class="support-admin-card"><div class="delivery-card-head"><div><span>${escaparAdminHtml(ticket.folio)} · ${ticket.tipo}</span><h3>${escaparAdminHtml(ticket.asunto)}</h3></div><span class="delivery-status status-${ticket.estado.toLowerCase()}">${ticket.estado}</span></div><p>${escaparAdminHtml(ticket.descripcion)}</p><div class="delivery-meta"><span>${escaparAdminHtml(ticket.cliente.nombre)}</span><span>Prioridad ${ticket.prioridad}</span><span class="sla-${ticket.slaEstado.toLowerCase()}">SLA ${ticket.slaEstado}</span></div><div class="support-admin-messages">${ticket.mensajes.map(message=>`<div class="${message.visibilidad.toLowerCase()}"><strong>${escaparAdminHtml(message.autor?.nombre||'Sistema')} · ${message.visibilidad}</strong><span>${escaparAdminHtml(message.texto)}</span></div>`).join('')}</div><div class="delivery-actions"><button class="btn-cancel" data-admin-action="support-message" data-ticket-id="${ticket.id}" data-internal="true">Nota interna</button><button class="btn-submit" data-admin-action="support-message" data-ticket-id="${ticket.id}" data-internal="false">Responder</button>${!['RESOLVED','CLOSED'].includes(ticket.estado)?`<button class="btn-submit" data-admin-action="support-resolve" data-ticket-id="${ticket.id}" data-priority="${ticket.prioridad}">Resolver</button>`:''}</div></article>`).join(''):'<p class="chart-unavailable">No hay tickets.</p>';
}

async function mensajeTicketSoporteAdmin(id,interna){const mensaje=prompt(interna?'Nota interna:':'Respuesta para el cliente:');if(!mensaje?.trim())return;try{const response=await fetch(`/api/admin/soporte/tickets/${id}/mensajes`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mensaje:mensaje.trim(),interna})});const data=await response.json();if(!response.ok)throw new Error(data.error||'No se pudo enviar.');await cargarTicketsSoporteAdmin();mostrarToast(interna?'Nota interna guardada.':'Respuesta enviada.','success');}catch(error){mostrarToast(error.message,'error');}}
async function resolverTicketSoporteAdmin(id,prioridad){try{const response=await fetch(`/api/admin/soporte/tickets/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({estado:'RESOLVED',prioridad})});const data=await response.json();if(!response.ok)throw new Error(data.error||'No se pudo resolver.');await cargarTicketsSoporteAdmin();mostrarToast('Ticket resuelto y auditado.','success');}catch(error){mostrarToast(error.message,'error');}}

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

const COMPLIANCE_DOMAIN_LABELS = { FOOD_SAFETY: 'Inocuidad', ACCESSIBILITY: 'Accesibilidad', CYBERSECURITY: 'Ciberseguridad', REGULATORY: 'Regulatorio', CONTINUITY: 'Continuidad' };

async function cargarCumplimientoAdmin() {
    if (!adminSessionCapabilities.has('compliance.execute')) return;
    const controlList = document.getElementById('complianceControlList');
    controlList.innerHTML = '<p class="chart-unavailable">Cargando controles…</p>';
    try {
        const response = await fetch('/api/admin/cumplimiento');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudo cargar cumplimiento.');
        complianceState = data;
        const branchOptions = data.sucursales.map(branch => `<option value="${branch.id}">${escaparAdminHtml(branch.nombre)}</option>`).join('');
        document.getElementById('foodSafetyBranch').innerHTML = branchOptions;
        const lotOptions = data.lotes.map(lot => `<option value="${lot.id}">${escaparAdminHtml(lot.codigo)} · ${escaparAdminHtml(lot.ingrediente)} · ${escaparAdminHtml(lot.sucursal)}</option>`).join('');
        document.getElementById('foodSafetyLot').innerHTML = `<option value="">Sin lote</option>${lotOptions}`;
        document.getElementById('recallLots').innerHTML = lotOptions;
        document.getElementById('complianceOwner').innerHTML = `<option value="">Sin asignar</option>${data.personal.map(person => `<option value="${person.id}">${escaparAdminHtml(person.nombre)} · ${escaparAdminHtml(person.rol)}</option>`).join('')}`;
        document.getElementById('nutritionProduct').innerHTML = data.nutricion.productos.map(product => `<option value="${product.id}">${escaparAdminHtml(product.nombre)}${product.perfil.disponible ? ' · verificado' : ' · pendiente'}</option>`).join('');
        cargarPerfilNutricionalEnFormulario();
        renderizarCumplimientoAdmin();
    } catch (error) {
        controlList.innerHTML = `<p class="chart-unavailable">${escaparAdminHtml(error.message)}</p>`;
        mostrarToast(error.message, 'error');
    }
}

function renderizarCumplimientoAdmin() {
    const now = Date.now();
    const activeControls = complianceState.controles.filter(control => !['COMPLETED', 'CANCELLED'].includes(control.estado));
    const overdue = activeControls.filter(control => control.venceEn && new Date(control.venceEn).getTime() < now).length;
    const failedLogs = complianceState.bitacora.filter(entry => !entry.aprobado).length;
    const activeRecalls = complianceState.retiros.filter(recall => recall.estado === 'ACTIVE').length;
    const allergyOrders = complianceState.pedidosAlergia || [];
    const nutrition = complianceState.nutricion || { totalProductos: 0, perfilesVerificados: 0, productos: [] };
    document.getElementById('complianceSummary').innerHTML = [
        ['Controles abiertos', activeControls.length, `${overdue} vencidos`],
        ['Resultados fallidos', failedLogs, 'requieren corrección'],
        ['Retiros activos', activeRecalls, 'lotes en cuarentena'],
        ['Evidencias recientes', complianceState.bitacora.length, 'máximo 100'],
        ['Alergias pendientes', allergyOrders.filter(order => order.estado !== 'INCIDENT').length, 'protocolo obligatorio'],
        ['Nutrición verificada', nutrition.perfilesVerificados, `de ${nutrition.totalProductos} productos`],
    ].map(([label, value, detail]) => `<article><span>${label}</span><strong>${value}</strong><small>${detail}</small></article>`).join('');

    const nextAllergenStatus = { DECLARED: 'ACCEPTED', ACCEPTED: 'PREPARED', PREPARED: 'SEALED' };
    const nextAllergenLabel = { DECLARED: 'Aceptar protocolo', ACCEPTED: 'Confirmar preparación', PREPARED: 'Sellar y liberar' };
    document.getElementById('allergyOrderList').innerHTML = allergyOrders.length ? allergyOrders.map(order => `<article class="compliance-row ${order.estado === 'INCIDENT' ? 'severity-critical' : 'severity-high'}"><div><span>${escaparAdminHtml(order.folio)} · ${escaparAdminHtml(order.sucursal?.nombre || 'Sin sucursal')}</span><strong>${escaparAdminHtml(order.detalle)}</strong><small>${order.productos.map(escaparAdminHtml).join(' · ')}</small><small>Declarada ${new Date(order.creadoEn).toLocaleString('es-MX')}</small></div><div class="compliance-actions"><span class="purchase-status status-${order.estado.toLowerCase()}">${escaparAdminHtml(order.estado)}</span>${nextAllergenStatus[order.estado] ? `<button type="button" class="btn-submit compact-action" data-admin-action="allergen-status" data-order-id="${order.id}" data-status="${nextAllergenStatus[order.estado]}">${nextAllergenLabel[order.estado]}</button>` : ''}${order.estado !== 'INCIDENT' ? `<button type="button" class="btn-delete compact-action" data-admin-action="allergen-incident" data-order-id="${order.id}">Reportar incidente</button>` : ''}</div></article>`).join('') : '<p class="chart-unavailable">No hay pedidos activos con alergia declarada.</p>';

    document.getElementById('nutritionCoverageList').innerHTML = nutrition.productos.length ? nutrition.productos.map(product => `<article class="compliance-row ${product.perfil.disponible ? 'severity-low' : 'severity-medium'}"><div><span>Producto #${product.id}</span><strong>${escaparAdminHtml(product.nombre)}</strong><small>${product.perfil.disponible ? `Verificado ${new Date(product.perfil.verificadoEn).toLocaleDateString('es-MX')} · ${escaparAdminHtml(product.perfil.porcion.descripcion)}` : 'Pendiente de una fuente y valores verificables; la tienda no mostrará estimaciones.'}</small></div><span class="purchase-status status-${product.perfil.disponible ? 'completed' : 'open'}">${product.perfil.disponible ? 'VERIFICADO' : 'PENDIENTE'}</span></article>`).join('') : '<p class="chart-unavailable">No hay productos activos.</p>';

    document.getElementById('complianceControlList').innerHTML = complianceState.controles.length ? complianceState.controles.map(control => `<article class="compliance-row severity-${control.severidad.toLowerCase()}"><div><span>${escaparAdminHtml(control.codigo)} · ${escaparAdminHtml(COMPLIANCE_DOMAIN_LABELS[control.dominio] || control.dominio)}</span><strong>${escaparAdminHtml(control.titulo)}</strong><small>${escaparAdminHtml(control.descripcion)}</small><small>${control.responsable ? `Responsable: ${escaparAdminHtml(control.responsable.nombre)} · ` : ''}${control.venceEn ? `vence ${new Date(control.venceEn).toLocaleString('es-MX')}` : 'sin vencimiento'}${control.siguienteRevision ? ` · próxima revisión ${new Date(control.siguienteRevision).toLocaleDateString('es-MX')}` : ''}</small>${control.evidenciaUrl ? `<a href="${escaparAdminHtml(control.evidenciaUrl)}" target="_blank" rel="noopener noreferrer">Abrir evidencia</a>` : ''}</div><div class="compliance-actions"><span class="purchase-status status-${control.estado.toLowerCase()}">${escaparAdminHtml(control.estado)}</span>${!['COMPLETED','CANCELLED'].includes(control.estado) ? `<button type="button" class="btn-cancel compact-action" data-admin-action="compliance-progress" data-control-id="${control.id}">En curso</button><button type="button" class="btn-submit compact-action" data-admin-action="compliance-complete" data-control-id="${control.id}">Completar</button>` : ''}</div></article>`).join('') : '<p class="chart-unavailable">No hay controles.</p>';

    document.getElementById('foodSafetyLogList').innerHTML = complianceState.bitacora.length ? complianceState.bitacora.map(entry => `<article class="compliance-row ${entry.aprobado ? 'severity-low' : 'severity-critical'}"><div><span>${escaparAdminHtml(entry.tipo)} · ${new Date(entry.ocurridoEn).toLocaleString('es-MX')}</span><strong>${escaparAdminHtml(entry.sucursal.nombre)}${entry.lote ? ` · ${escaparAdminHtml(entry.lote.ingrediente)} / ${escaparAdminHtml(entry.lote.codigo)}` : ''}</strong><small>${escaparAdminHtml(entry.detalle)}</small>${entry.valor !== null ? `<small>Medición: ${entry.valor} ${escaparAdminHtml(entry.unidad || '')} · límites ${entry.minimo ?? '—'} a ${entry.maximo ?? '—'}</small>` : ''}${entry.accionCorrectiva ? `<small>Acción: ${escaparAdminHtml(entry.accionCorrectiva)}</small>` : ''}</div><span class="purchase-status status-${entry.aprobado ? 'received' : 'cancelled'}">${entry.aprobado ? 'APROBADO' : 'FALLIDO'}</span></article>`).join('') : '<p class="chart-unavailable">No hay registros de inocuidad.</p>';

    document.getElementById('productRecallList').innerHTML = complianceState.retiros.length ? complianceState.retiros.map(recall => `<article class="recall-card severity-${recall.severidad.toLowerCase()}"><header><div><span>${escaparAdminHtml(recall.folio)} · ${escaparAdminHtml(recall.severidad)}</span><strong>${escaparAdminHtml(recall.titulo)}</strong><small>${escaparAdminHtml(recall.motivo)}</small></div><span class="purchase-status status-${recall.estado.toLowerCase()}">${escaparAdminHtml(recall.estado)}</span></header>${recall.instruccionesVerificadas ? `<p><b>Instrucciones verificadas:</b> ${escaparAdminHtml(recall.instruccionesVerificadas)}</p>` : '<p class="notification-error">Faltan instrucciones verificadas; no puede activarse.</p>'}<div class="recall-lots">${recall.lotes.map(lot => `<div data-recall-lot-row><div><strong>${escaparAdminHtml(lot.codigo)} · ${escaparAdminHtml(lot.ingrediente)}</strong><small>${escaparAdminHtml(lot.sucursal)} · actual ${lot.cantidadActual} / inicial ${lot.cantidadInicial}</small></div>${recall.estado === 'ACTIVE' ? `<input data-recovered type="number" min="0" max="${lot.cantidadInicial}" step="0.0001" value="${lot.cantidadRecuperada}"><select data-disposition><option value="">Disposición</option><option value="RELEASED" ${lot.disposicion === 'RELEASED' ? 'selected' : ''}>Liberado</option><option value="RETURNED" ${lot.disposicion === 'RETURNED' ? 'selected' : ''}>Devuelto</option><option value="DESTROYED" ${lot.disposicion === 'DESTROYED' ? 'selected' : ''}>Destruido</option></select><button type="button" class="btn-cancel compact-action" data-admin-action="recall-reconcile" data-recall-id="${recall.id}" data-lot-id="${lot.id}">Conciliar</button>` : `<span>${escaparAdminHtml(lot.disposicion || lot.estado)}</span>`}</div>`).join('')}</div><footer>${recall.estado === 'DRAFT' ? `<button type="button" class="btn-submit" data-admin-action="recall-activate" data-recall-id="${recall.id}">Activar y poner lotes en cuarentena</button>` : ''}${recall.estado === 'ACTIVE' ? `<button type="button" class="btn-submit" data-admin-action="recall-close" data-recall-id="${recall.id}">Cerrar retiro</button>` : ''}${recall.causaRaiz ? `<small>Causa: ${escaparAdminHtml(recall.causaRaiz)} · acción: ${escaparAdminHtml(recall.accionCorrectiva || '')}</small>` : ''}</footer></article>`).join('') : '<p class="chart-unavailable">No hay retiros.</p>';
}

async function enviarCumplimiento(url, options, successMessage) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'No se pudo guardar el registro.');
    await cargarCumplimientoAdmin();
    mostrarToast(successMessage, 'success');
    return data;
}

async function registrarBitacoraInocuidad(event) {
    event.preventDefault();
    const body = { tipo: document.getElementById('foodSafetyType').value, sucursalId: Number(document.getElementById('foodSafetyBranch').value), loteId: document.getElementById('foodSafetyLot').value || null, valor: document.getElementById('foodSafetyValue').value, unidad: document.getElementById('foodSafetyUnit').value, minimo: document.getElementById('foodSafetyMinimum').value, maximo: document.getElementById('foodSafetyMaximum').value, aprobado: document.getElementById('foodSafetyPassed').checked, detalle: document.getElementById('foodSafetyDetails').value, accionCorrectiva: document.getElementById('foodSafetyCorrective').value, evidenciaUrl: document.getElementById('foodSafetyEvidence').value };
    try { await enviarCumplimiento('/api/admin/inocuidad/bitacora', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 'Control de inocuidad registrado.'); event.target.reset(); document.getElementById('foodSafetyPassed').checked = true; } catch (error) { mostrarToast(error.message, 'error'); }
}

async function crearControlCumplimiento(event) {
    event.preventDefault();
    const body = { codigo: document.getElementById('complianceCode').value, dominio: document.getElementById('complianceDomain').value, severidad: document.getElementById('complianceSeverity').value, frecuenciaDias: document.getElementById('complianceFrequency').value || null, titulo: document.getElementById('complianceTitle').value, descripcion: document.getElementById('complianceDescription').value, responsableId: document.getElementById('complianceOwner').value || null, venceEn: document.getElementById('complianceDueAt').value ? new Date(document.getElementById('complianceDueAt').value).toISOString() : null };
    try { await enviarCumplimiento('/api/admin/cumplimiento/controles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 'Control creado y auditado.'); event.target.reset(); } catch (error) { mostrarToast(error.message, 'error'); }
}

async function crearRetiroProducto(event) {
    event.preventDefault();
    const body = { severidad: document.getElementById('recallSeverity').value, titulo: document.getElementById('recallTitle').value, motivo: document.getElementById('recallReason').value, instruccionesVerificadas: document.getElementById('recallInstructions').value, referenciaAutoridad: document.getElementById('recallAuthority').value, lotesIds: [...document.getElementById('recallLots').selectedOptions].map(option => Number(option.value)) };
    try { await enviarCumplimiento('/api/admin/inocuidad/retiros', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 'Borrador de retiro creado.'); event.target.reset(); } catch (error) { mostrarToast(error.message, 'error'); }
}

function cargarPerfilNutricionalEnFormulario() {
    const product = complianceState.nutricion?.productos?.find(item => item.id === Number(document.getElementById('nutritionProduct').value));
    const profile = product?.perfil?.disponible ? product.perfil : null;
    document.getElementById('nutritionServingDescription').value = profile?.porcion.descripcion || '';
    document.getElementById('nutritionServingQuantity').value = profile?.porcion.cantidad ?? '';
    document.getElementById('nutritionServingUnit').value = profile?.porcion.unidad || '';
    const fields = { nutritionCalories: 'caloriesKcal', nutritionProtein: 'proteinG', nutritionCarbs: 'carbohydratesG', nutritionSugars: 'sugarsG', nutritionFat: 'fatG', nutritionSaturatedFat: 'saturatedFatG', nutritionFiber: 'fiberG', nutritionSodium: 'sodiumMg', nutritionCaffeine: 'caffeineMg' };
    Object.entries(fields).forEach(([id, key]) => { document.getElementById(id).value = profile?.nutrientes?.[key] ?? ''; });
    document.getElementById('nutritionSource').value = profile?.fuenteUrl || '';
    document.getElementById('nutritionMethodology').value = profile?.metodologia || '';
}

async function guardarPerfilNutricional(event) {
    event.preventDefault();
    const productId = Number(document.getElementById('nutritionProduct').value);
    const value = id => document.getElementById(id).value;
    const body = {
        descripcionPorcion: value('nutritionServingDescription'), cantidadPorcion: value('nutritionServingQuantity'), unidadPorcion: value('nutritionServingUnit'),
        caloriesKcal: value('nutritionCalories'), proteinG: value('nutritionProtein'), carbohydratesG: value('nutritionCarbs'), sugarsG: value('nutritionSugars'), fatG: value('nutritionFat'), saturatedFatG: value('nutritionSaturatedFat'), fiberG: value('nutritionFiber'), sodiumMg: value('nutritionSodium'), caffeineMg: value('nutritionCaffeine'),
        fuenteUrl: value('nutritionSource'), metodologia: value('nutritionMethodology'), pais: 'MX', verificadoEn: new Date().toISOString(),
    };
    try { await enviarCumplimiento(`/api/admin/cumplimiento/nutricion/productos/${productId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 'Perfil nutricional verificado y publicado.'); } catch (error) { mostrarToast(error.message, 'error'); }
}

async function actualizarManejoAlergenos(orderId, status) {
    const notes = prompt('Notas verificables de la acción realizada:');
    if (!notes || notes.trim().length < 5) return;
    const evidenceUrl = prompt('URL HTTPS de evidencia (opcional):') || '';
    try { await enviarCumplimiento(`/api/admin/inocuidad/pedidos/${orderId}/alergenos`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado: status, notas: notes.trim(), evidenciaUrl: evidenceUrl.trim() }) }, 'Protocolo de alérgenos actualizado.'); } catch (error) { mostrarToast(error.message, 'error'); }
}

async function reportarIncidenteAlergenos(orderId) {
    const notes = prompt('Describe el incidente con detalle verificable:'); if (!notes || notes.trim().length < 5) return;
    const correctiveAction = prompt('Acción correctiva inmediata:'); if (!correctiveAction || correctiveAction.trim().length < 5) return;
    const evidenceUrl = prompt('URL HTTPS de evidencia (opcional):') || '';
    try { await enviarCumplimiento(`/api/admin/inocuidad/pedidos/${orderId}/alergenos`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado: 'INCIDENT', notas: notes.trim(), accionCorrectiva: correctiveAction.trim(), evidenciaUrl: evidenceUrl.trim() }) }, 'Incidente registrado; se abrió un control crítico.'); } catch (error) { mostrarToast(error.message, 'error'); }
}

async function actualizarControlCumplimiento(id, estado) {
    const notas = prompt(estado === 'COMPLETED' ? 'Notas verificables del resultado (o agrega después una URL HTTPS):' : 'Notas de avance:');
    if (notas === null || (estado === 'COMPLETED' && notas.trim().length < 5)) return;
    const evidenciaUrl = estado === 'COMPLETED' ? (prompt('URL HTTPS de evidencia (opcional si las notas son suficientes):') || '') : '';
    try { await enviarCumplimiento(`/api/admin/cumplimiento/controles/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado, notas: notas.trim(), evidenciaUrl: evidenciaUrl.trim() }) }, 'Control actualizado.'); } catch (error) { mostrarToast(error.message, 'error'); }
}

async function activarRetiroProducto(id) { if (!confirm('Esto pondrá inmediatamente todos los lotes en cuarentena. ¿Continuar?')) return; try { await enviarCumplimiento(`/api/admin/inocuidad/retiros/${id}/activar`, { method: 'POST' }, 'Retiro activado; lotes en cuarentena.'); } catch (error) { mostrarToast(error.message, 'error'); } }

async function conciliarLoteRetiro(control) {
    const row = control.closest('[data-recall-lot-row]');
    const body = { cantidadRecuperada: Number(row.querySelector('[data-recovered]').value || 0), disposicion: row.querySelector('[data-disposition]').value, notas: '' };
    try { await enviarCumplimiento(`/api/admin/inocuidad/retiros/${control.dataset.recallId}/lotes/${control.dataset.lotId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 'Lote conciliado.'); } catch (error) { mostrarToast(error.message, 'error'); }
}

async function cerrarRetiroProducto(id) {
    const causaRaiz = prompt('Causa raíz verificada:'); if (!causaRaiz || causaRaiz.trim().length < 5) return;
    const accionCorrectiva = prompt('Acción correctiva y preventiva:'); if (!accionCorrectiva || accionCorrectiva.trim().length < 5) return;
    try { await enviarCumplimiento(`/api/admin/inocuidad/retiros/${id}/cerrar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ causaRaiz: causaRaiz.trim(), accionCorrectiva: accionCorrectiva.trim() }) }, 'Retiro cerrado y auditado.'); } catch (error) { mostrarToast(error.message, 'error'); }
}

function handleDelegatedAdminAction(event) {
    const control = event.target.closest('[data-admin-action]');
    if (!control || control.disabled) return;
    const action = control.dataset.adminAction;
    if (action === 'assign-courier') asignarRepartidorAdmin(Number(control.dataset.orderId));
    else if (action === 'delivery-status') actualizarEstadoEntregaAdmin(Number(control.dataset.deliveryId), control.dataset.status, Number(control.dataset.version));
    else if (action === 'stock-update') actualizarStockRapido(Number(control.dataset.productId));
    else if (action === 'product-edit') iniciarEdicion(Number(control.dataset.productId));
    else if (action === 'product-reviews') abrirModeracionResenas(Number(control.dataset.productId));
    else if (action === 'product-delete') eliminarProducto(Number(control.dataset.productId));
    else if (action === 'collect-payment') registrarCobro(event, Number(control.dataset.orderId));
    else if (action === 'refund') abrirModalReembolso(Number(control.dataset.orderId));
    else if (action === 'kitchen-accept') aceptarPedidoCocina(Number(control.dataset.orderId));
    else if (action === 'kitchen-reject') abrirRechazoPedido(Number(control.dataset.orderId));
    else if (action === 'order-status') actualizarEstadoPedido(Number(control.dataset.orderId), control.dataset.status);
    else if (action === 'kitchen-cash') registrarCobroCocina(Number(control.dataset.orderId));
    else if (action === 'production-status') actualizarTareaProduccion(Number(control.dataset.taskId), control.dataset.status);
    else if (action === 'production-issue') abrirIncidenciaTarea(Number(control.dataset.taskId), control.dataset.issueType);
    else if (action === 'resolve-production-issue') resolverIncidenciaProduccion(Number(control.dataset.issueId));
    else if (action === 'delete-suggestion') eliminarSugerencia(Number(control.dataset.suggestionId));
    else if (action === 'moderate-review') moderarResena(Number(control.dataset.productId), Number(control.dataset.reviewId), control.dataset.status);
    else if (action === 'support-message') mensajeTicketSoporteAdmin(Number(control.dataset.ticketId), control.dataset.internal === 'true');
    else if (action === 'support-resolve') resolverTicketSoporteAdmin(Number(control.dataset.ticketId), control.dataset.priority);
    else if (action === 'compliance-progress') actualizarControlCumplimiento(Number(control.dataset.controlId), 'IN_PROGRESS');
    else if (action === 'compliance-complete') actualizarControlCumplimiento(Number(control.dataset.controlId), 'COMPLETED');
    else if (action === 'recall-activate') activarRetiroProducto(Number(control.dataset.recallId));
    else if (action === 'recall-reconcile') conciliarLoteRetiro(control);
    else if (action === 'recall-close') cerrarRetiroProducto(Number(control.dataset.recallId));
    else if (action === 'allergen-status') actualizarManejoAlergenos(Number(control.dataset.orderId), control.dataset.status);
    else if (action === 'allergen-incident') reportarIncidenteAlergenos(Number(control.dataset.orderId));
}
