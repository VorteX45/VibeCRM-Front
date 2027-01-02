/**
 * Модуль UI для канбан-доски заказов (orders.html)
 * Отрисовка колонок, drag-and-drop, смена статуса, toast-уведомления
 * Использует глобальные переменные из orders-ui.js и orders-api.js:
 * clientsMap, originalOrders, currentDisplayedOrders, escapeHtml, renderKanban-зависимости
 */

// ============================================
// 16. renderOrdersKanban(orders)
// ============================================

/**
 * Статусы колонок канбан-доски в порядке отображения
 */
const KANBAN_STATUS = [
    { status: 'new', label: 'Новые', color: 'bg-primary' },
    { status: 'in_progress', label: 'В работе', color: 'bg-warning text-dark' },
    { status: 'completed', label: 'Завершены', color: 'bg-success' },
    { status: 'cancelled', label: 'Отменен', color: 'bg-danger' }
];

/**
 * Отрисовывает канбан-доску: 4 колонки по статусам,
 * в шапке каждой — название, бейдж со счетчиком и общая сумма.
 * Карточки draggable — перетаскивание между колонками меняет статус заказа.
 * @param {Array} orders - Массив объектов заказов
 */
function renderKanban(orders) {
    const kanban = document.getElementById('orders-kanban');
    const columns = document.getElementById('orders-kanban-columns');
    if (!kanban || !columns) return;

    let html = '';

    KANBAN_STATUS.forEach(({ status, label, color }) => {
        const items = orders.filter(o => o.status === status);
        const count = items.length;
        const total = items.reduce((sum, o) => sum + (parseFloat(o.amount || 0)), 0).toFixed(2);

        let cards = '';
        items.forEach(order => {
            const clientName = order.client_name || clientsMap[order.client_id] || ('Клиент #' + order.client_id);
            const amountFormatted = parseFloat(order.amount || 0).toFixed(2);

            cards += `
                <div class="card kanban-card mb-3" draggable="true" data-order-id="${order.id}" data-status="${status}">
                    <div class="card-body">
                        <h6 class="card-title">
                            <span class="text-muted small">#${order.id}</span> ${escapeHtml(order.title || '-')}
                        </h6>
                        <p class="card-text text-muted">${escapeHtml(clientName)}</p>
                        <p class="mb-0"><strong>${amountFormatted} ₽</strong></p>
                        <p class="text-muted small">${new Date(order.created_at).toLocaleDateString()}</p>
                        <div class="d-flex justify-content-end">
                            <button class="btn btn-sm btn-primary edit-save-btn" title="Редактировать">
                                📝
                            </button>
                            <button class="btn btn-sm btn-danger edit-delete-btn" title="Удалить">
                                <span style="color: white;">✕</span>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        });

        html += `
            <div class="col-md-3 col-lg-3">
                <div class="card kanban-column">
                    <div class="card-header d-flex justify-content-between align-items-center">
                        <span class="fw-bold">${label}</span>
                        <span class="d-flex align-items-center gap-2">
                            <span class="badge ${color}" data-kanban-count="${status}">${count}</span>
                            <span class="text-muted" data-kanban-total="${status}">${total} ₽</span>
                        </span>
                    </div>
                    <div class="card-body kanban-column-body" data-status="${status}">
                        ${cards || '<p class="text-muted text-center mb-0 kanban-empty">Нет заказов</p>'}
                    </div>
                </div>
            </div>
        `;
    });

    columns.innerHTML = html;

    // DOM пересоздан — сбрасываем флаг, чтобы обработчики вешались на новые кнопки
    editButtonsSetup = false;
    setupEditButtons();
}

/**
 * Показывает toast-уведомление (Bootstrap Toast)
 * @param {string} message - Текст сообщения
 * @param {string} type - Тип: 'success' | 'danger' | 'warning'
 */
function showOrderToast(message, type = 'danger') {
    const container = document.getElementById('orders-toast-container');
    if (!container) {
        alert(message);
        return;
    }
    const toast = document.createElement('div');
    toast.className = `toast align-items-center text-bg-${type} border-0`;
    toast.setAttribute('role', 'alert');
    toast.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">${escapeHtml(message)}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;
    container.appendChild(toast);
    const bootstrapToast = new bootstrap.Toast(toast, { delay: 3000 });
    bootstrapToast.show();
}

/**
 * Смена статуса заказа перетаскиванием карточки в другую колонку.
 * Оптимистически обновляет локальное состояние; при ошибке API
 * откатывает статус и показывает toast.
 * @param {number} orderId - ID заказа
 * @param {string} newStatus - Новый статус
 */
async function changeOrderStatus(orderId, newStatus) {
    const order = originalOrders.find(o => o.id === orderId);
    if (!order) return;

    if (order.status === newStatus) return;

    // Оптимистическое обновление локального состояния
    const oldStatus = order.status;
    order.status = newStatus;
    const filteredOrder = currentDisplayedOrders.find(o => o.id === orderId);
    if (filteredOrder) filteredOrder.status = newStatus;

    renderKanban(currentDisplayedOrders.length ? currentDisplayedOrders : originalOrders);

    try {
        await apiRequest(`/api/v1/orders/update-status/${orderId}`, 'PATCH', { status: newStatus });
        showOrderToast(`Статус заказа #${orderId} обновлен`, 'success');
    } catch (error) {
        // Откат: возвращаем карточку в исходную колонку
        order.status = oldStatus;
        if (filteredOrder) filteredOrder.status = oldStatus;
        renderKanban(currentDisplayedOrders.length ? currentDisplayedOrders : originalOrders);
        showOrderToast(`Ошибка: не удалось изменить статус заказа #${orderId}`);
    }
}

/**
 * Инициализация drag-and-drop для канбан-доски
 */
function setupKanbanDragDrop() {
    const columns = document.getElementById('orders-kanban-columns');
    if (!columns) return;

    // Флаг перетаскивания: подавляет клик по карточке после drag-and-drop
    let isDragging = false;

    // Начало перетаскивания карточки — сохраняем ID заказа
    columns.addEventListener('dragstart', (e) => {
        const card = e.target.closest('.kanban-card');
        if (!card) return;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(card.dataset.orderId));
        isDragging = true;
        // Небольшая задержка, чтобы браузер успел снять snapshot карточки
        requestAnimationFrame(() => card.classList.add('kanban-card-dragging'));
    });

    // Конец перетаскивания (или отмена)
    columns.addEventListener('dragend', (e) => {
        const card = e.target.closest('.kanban-card');
        if (card) card.classList.remove('kanban-card-dragging');
        isDragging = false;
    });

    // Клик по карточке — открывает модальное окно редактирования заказа.
    // Игнорируем клики по кнопкам внутри карточки и клики после перетаскивания.
    columns.addEventListener('click', (e) => {
        const card = e.target.closest('.kanban-card');
        if (!card || isDragging) return;
        if (e.target.closest('button')) return;
        openEditModal(parseInt(card.dataset.orderId));
    });

    // Подсветка целевой зоны при наведении
    columns.addEventListener('dragover', (e) => {
        const body = e.target.closest('.kanban-column-body');
        if (!body) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        body.parentElement.classList.add('kanban-column-drag-over');
    });

    // Убираем подсветку при уходе с колонки
    columns.addEventListener('dragleave', (e) => {
        const body = e.target.closest('.kanban-column-body');
        if (!body || body.contains(e.relatedTarget)) return;
        body.parentElement.classList.remove('kanban-column-drag-over');
    });

    // Сброс карточки в колонку — меняем статус заказа
    columns.addEventListener('drop', (e) => {
        const body = e.target.closest('.kanban-column-body');
        if (!body) return;
        e.preventDefault();
        body.parentElement.classList.remove('kanban-column-drag-over');

        const orderId = parseInt(e.dataTransfer.getData('text/plain'));
        const newStatus = body.dataset.status;
        if (isNaN(orderId) || !newStatus) return;

        changeOrderStatus(orderId, newStatus);
    });
}
