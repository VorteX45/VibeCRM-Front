/**
 * Модуль UI для страницы заказов (orders.html)
 * Отвечает за отрисовку DOM, модальные окна и форматирование
 * Использует глобальные переменные и API-функции из orders-api.js: clientsMap, originalOrders, pendingOrderChanges, loadOrders, loadClients, apiCreateOrder, apiUpdateOrder
 */

// ============================================
// 1. updateStatusBadge(row, status)
// ============================================

/**
 * Экранирование HTML-специальных символов
 */
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}


// ============================================
// 2. updateStatusBadge(row, status)
// ============================================

/**
 * Обновляет визуальный бейдж статуса в строке таблицы
 * @param {HTMLElement} row - Строка таблицы
 * @param {string} status - Статус заказа ('new', 'in_progress', 'completed', 'cancelled')
 */
function updateStatusBadge(row, status) {
    const badge = row.querySelector('.status-badge');
    if (!badge) return;
    
    let statusClass = 'bg-secondary';
    let statusText = '-';
    
    switch(status) {
        case 'new':
            statusClass = 'bg-primary';
            statusText = 'Новый';
            break;
        case 'in_progress':
            statusClass = 'bg-warning text-dark';
            statusText = 'В работе';
            break;
        case 'completed':
            statusClass = 'bg-success';
            statusText = 'Завершен';
            break;
        case 'cancelled':
            statusClass = 'bg-danger';
            statusText = 'Отменен';
            break;
    }
    
    badge.className = 'badge ' + statusClass;
    badge.textContent = statusText;
}


// ============================================
// 3. renderOrdersTable(orders)
// ============================================

/**
 * Сортирует заказы по статусу: Новый -> В работе -> Завершен -> Отменен,
 * внутри каждой группы — от новых к старым
 * @param {Array} orders - Массив объектов заказов
 */
function sortOrdersByStatus(orders) {
    const statusOrder = { new: 0, in_progress: 1, completed: 2, cancelled: 3 };
    return [...orders].sort((a, b) => {
        const orderA = statusOrder[a.status] ?? 4;
        const orderB = statusOrder[b.status] ?? 4;
        if (orderA !== orderB) return orderA - orderB;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
}

/**
 * Отрисовывает таблицу заказов
 * @param {Array} orders - Массив объектов заказов
 */
function renderOrdersTable(orders) {
    const tableBody = document.getElementById('orders-table-body');
    
    if (!tableBody) return;

    let html = '';

    const sortedOrders = sortOrdersByStatus(orders);

    sortedOrders.forEach(order => {
        // Форматируем сумму с двумя знаками после запятой
        const amountFormatted = parseFloat(order.amount || 0).toFixed(2);
        
        // Имя клиента из map или fallback
        const clientName = clientsMap[order.client_id] || ('Клиент #' + order.client_id);
        
        // Цвет и текст статуса
        let statusClass = 'bg-secondary';
        let statusText = '-';
        
        switch(order.status) {
            case 'new':
                statusClass = 'bg-primary';
                statusText = 'Новый';
                break;
            case 'in_progress':
                statusClass = 'bg-warning text-dark';
                statusText = 'В работе';
                break;
            case 'completed':
                statusClass = 'bg-success';
                statusText = 'Завершен';
                break;
            case 'cancelled':
                statusClass = 'bg-danger';
                statusText = 'Отменен';
                break;
        }
        
        html += `
            <tr data-order-id="${order.id}">
                <td><span class="text-muted small">#${order.id}</span> ${escapeHtml(order.title || '-')}</td>
                <td>${escapeHtml(clientName)}</td>
                <td>${amountFormatted} ₽</td>
                <td class="text-center">
                    <span class="badge ${statusClass}">${statusText}</span>
                </td>
                <td>${new Date(order.created_at).toLocaleDateString()}</td>
                <td>
                    <button class="btn btn-sm btn-primary edit-save-btn" title="Редактировать">
                        📝
                    </button>
                    <button class="btn btn-sm btn-danger edit-delete-btn" title="Удалить">
                        <span style="color: white;">✕</span>
                    </button>
                </td>
            </tr>
        `;
    });

    if (orders.length === 0) {
        html += `
            <tr>
                <td colspan="6" class="text-center text-muted">Нет заказов</td>
            </tr>
        `;
    }

    tableBody.innerHTML = html;

    // Если активен канбан — обновляем доску тоже
    if (getOrdersView() === 'kanban') {
        renderKanban(orders);
    }

    // DOM пересоздан — сбрасываем флаг, чтобы обработчики вешались на новые кнопки
    editButtonsSetup = false;
    setupEditButtons();
}


// ============================================
// 4. setupEditButtons()
// ============================================

/**
 * Установка обработчиков для кнопок редактирования
 */
// Глобальные флаги для предотвращения дублирования обработчиков
let editButtonsSetup = false;
let clientFilterSetup = false;
let searchFilterSetup = false;

function setupEditButtons() {
    // Если уже настроены обработчики - возвращаем (избегаем дублирования)
    if (editButtonsSetup) return;

    console.log('[orders-ui.js] setupEditButtons вызван');
    console.log('[orders-ui.js] originalOrders загружен:', originalOrders ? 'да' : 'нет', '- кол-во:', originalOrders?.length || 0);
    editButtonsSetup = true;
    
    const editSaveBtns = document.querySelectorAll('.edit-save-btn');
    console.log('[orders-ui.js] Найдено кнопок редактирования:', editSaveBtns.length);
    
    const editDeleteBtns = document.querySelectorAll('.edit-delete-btn');
    console.log('[orders-ui.js] Найдено кнопок удаления:', editDeleteBtns.length);
    
    const editStatusSelects = document.querySelectorAll('.edit-status-select');
    console.log('[orders-ui.js] Найдено select статусов:', editStatusSelects.length);

    // Обработчики для кнопок "Сохранить" (работают и в таблице, и в канбане)
    editSaveBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const row = this.closest('[data-order-id]');
            const orderId = parseInt(row.dataset.orderId);
            
            // Открываем модальное окно редактирования с данными заказа
            openEditModal(orderId);
        });
    });

    // Обработчики для кнопок "Удалить" (работают и в таблице, и в канбане)
    editDeleteBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const row = this.closest('[data-order-id]');
            const orderId = parseInt(row.dataset.orderId);
            
            if (!confirm('Удалить заказ?')) return;

            deleteOrder(orderId);
        });
    });

    // Обработчики для select статуса (без автоматического сохранения)
    editStatusSelects.forEach(select => {
        select.addEventListener('change', function() {
            const row = this.closest('tr');
            const orderId = parseInt(row.dataset.orderId);
            
            // Обновляем визуальный статус
            updateStatusBadge(row, this.value);
            
            // Сохраняем изменения в pendingOrderChanges
            const changes = getPendingChanges(orderId);
            changes.status = this.value;
            pendingOrderChanges.set(orderId, changes);
        });
    });

    // Обработчик для фильтра по клиенту
    const clientFilter = document.getElementById('client-filter');
    if (clientFilter && !clientFilterSetup) {
        clientFilterSetup = true;
        clientFilter.addEventListener('change', function() {
            applyClientFilter();
        });
    }

    // Поиск по названию заказа или имени клиента (фильтрует таблицу и канбан)
    const searchInput = document.getElementById('order-search');
    if (searchInput && !searchFilterSetup) {
        searchFilterSetup = true;
        searchInput.addEventListener('input', applyClientFilter);
    }
}


// ============================================
// 5. openEditModal(orderId)
// ============================================

/**
 * Открыть модальное окно редактирования заказа
 * @param {number} orderId - ID заказа для редактирования
 */
function openEditModal(orderId) {
    const modalEl = document.getElementById('modal-edit-order');
    if (!modalEl) {
        console.error('[orders-ui.js] Модальное окно редактирования не найдено');
        return;
    }

    // Заполняем форму данными заказа
    const order = originalOrders.find(o => o.id === orderId);
    
    if (!order) {
        console.error('[orders-ui.js] Заказ не найден в originalOrders:', orderId, 'originalOrders.length:', originalOrders ? originalOrders.length : 'undefined');
        alert('Заказ не найден');
        return;
    }
    
    document.getElementById('edit-order-id').value = orderId;
    document.getElementById('edit-order-title').value = order.title || 'Новый заказ';
    document.getElementById('edit-order-client-select').value = order.client_id || '';
    document.getElementById('edit-order-amount').value = (order.amount === null || order.amount === undefined) ? 0 : order.amount;
    document.getElementById('edit-order-status-select').value = order.status || 'new';

    // Показываем модальное окно
    const modal = new bootstrap.Modal(modalEl);
    modal.show();
}


// ============================================
// 6. cancelEdit()
// ============================================

/**
 * Отмена редактирования (сброс pendingOrderChanges)
 */
function cancelEdit() {
    // Очищаем все pending changes
    pendingOrderChanges.clear();
    
    // Закрываем модальное окно
    const modalEl = document.getElementById('modal-edit-order');
    if (modalEl) {
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
    }
}


// ============================================
// 7. getPendingChanges(orderId)
// ============================================

/**
 * Получить изменения для заказа
 * @param {number} orderId - ID заказа
 * @returns {Object} Объект с изменениями
 */
function getPendingChanges(orderId) {
    return pendingOrderChanges.get(orderId) || {
        status: 'new', // default
        title: '',
        client_id: 0,
        amount: 0
    };
}


// ============================================
// 8. deleteOrder(orderId)
// ============================================

/**
 * Удаление заказа
 * @param {number} orderId - ID заказа для удаления
 */
async function deleteOrder(orderId) {
    try {
        await apiRequest(`/api/v1/orders/delete/${orderId}`, 'DELETE');
        loadOrdersWithFilter();
    } catch (error) {
        alert('Ошибка удаления');
    }
}


// ============================================
// 9. saveEditOrder(e)
// ============================================

/**
 * Сохранение изменений заказа из модального окна редактирования
 * @param {Event} e - Event对象
 */
async function saveEditOrder(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    const orderId = parseInt(formData.get('id'));

    if (!orderId || isNaN(orderId)) {
        alert('Ошибка: некорректный ID заказа');
        return;
    }

    try {
        await apiRequest(`/api/v1/orders/update/${orderId}`, 'PATCH', {
            title: formData.get('title'),
            client_id: parseInt(formData.get('client_id')),
            amount: parseFloat(formData.get('amount')),
            status: formData.get('status')
        });

        // Удаляем изменения из pendingOrderChanges
        pendingOrderChanges.delete(orderId);
        
        // Перезагружаем таблицу
        loadOrdersWithFilter()
        
        // Закрываем модальное окно
        const modalEl = document.getElementById('modal-edit-order');
        if (modalEl) {
            const modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();
        }

    } catch (error) {
        alert('Ошибка сохранения изменений');
    }
}

/**
 * Сохранение нового заказа (форма добавления)
 */
async function saveOrder(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    const clientId = parseInt(formData.get('client_id'));

    if (!clientId || isNaN(clientId)) {
        alert('Ошибка: выберите клиента');
        return;
    }

    try {
        await apiCreateOrder({
            title: formData.get('title'),
            client_id: clientId,
            amount: parseFloat(formData.get('amount')) || 0,
            status: formData.get('status') || 'new'
        });

        // Сбрасываем форму
        e.target.reset();

        // Перезагружаем таблицу
        loadOrdersWithFilter();

        // Закрываем модальное окно
        const modalEl = document.getElementById('modal-order');
        if (modalEl) {
            const modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();
        }
    } catch (error) {
        alert('Ошибка создания заказа');
    }
}


// ============================================
// 10. applyClientFilter()
// ============================================

/**
 * Применяет фильтр по клиенту к таблице заказов
 */
function applyClientFilter() {
    const filterValue = document.getElementById('client-filter').value;
    const searchTerm = (document.getElementById('order-search')?.value || '').trim().toLowerCase();
    
    // Фильтруем всегда от полного списка, чтобы не было накопительного фильтра
    let ordersToShow = originalOrders;
    
    if (filterValue) {
        const clientId = parseInt(filterValue);
        ordersToShow = ordersToShow.filter(order => order.client_id === clientId);
    }
    
    if (searchTerm) {
        ordersToShow = ordersToShow.filter(order => {
            const title = (order.title || '').toLowerCase();
            const clientName = (clientsMap[order.client_id] || order.client_name || '').toLowerCase();
            return title.includes(searchTerm) || clientName.includes(searchTerm);
        });
    }
    
    currentDisplayedOrders = ordersToShow;
    renderOrdersTable(ordersToShow);
}


// ============================================
// 11. resetClientFilter()
// ============================================

/**
 * Сбрасывает фильтр по клиенту
 */
function resetClientFilter() {
    const filterSelect = document.getElementById('client-filter');
    if (filterSelect) {
        filterSelect.value = '';
        applyClientFilter();
    }
}


// ============================================
// 12. populateClientFilter()
// ============================================

/**
 * Заполняет селект фильтра списка клиентов
 */
function populateClientFilter() {
    const filterSelect = document.getElementById('client-filter');
    if (!filterSelect) return;
    
    // Сортируем клиентов по имени
    const sortedClients = Object.keys(clientsMap).sort((a, b) => {
        const nameA = clientsMap[a] || '';
        const nameB = clientsMap[b] || '';
        return nameA.localeCompare(nameB);
    });
    
    // Очищаем и заполняем селект
    filterSelect.innerHTML = '<option value="">Все клиенты</option>';
    
    sortedClients.forEach(clientId => {
        const option = document.createElement('option');
        option.value = clientId;
        option.textContent = clientsMap[clientId] || 'Неизвестный клиент';
        filterSelect.appendChild(option);
    });
}



// ============================================
// 14. loadClients()
// ============================================

/**
 * Загрузка списка клиентов
 */
async function loadClients() {
    try {
        const data = await apiRequest('/api/v1/clients/list', 'GET');
        
        if (data && Array.isArray(data)) {
            // Сохраняем в map: id -> name
            data.forEach(c => clientsMap[c.id] = c.name);
            
            // Заполняем select в модальном окне добавления
            const select = document.getElementById('order-client-select');
            if (select) {
                select.innerHTML = '<option value="">Выберите клиента</option>';
                data.forEach(client => {
                    const option = document.createElement('option');
                    option.value = client.id;
                    option.textContent = client.name || '-';
                    select.appendChild(option);
                });
            }

            // Заполняем select в модальном окне редактирования
            const editSelect = document.getElementById('edit-order-client-select');
            if (editSelect) {
                editSelect.innerHTML = '<option value="">Выберите клиента</option>';
                data.forEach(client => {
                    const option = document.createElement('option');
                    option.value = client.id;
                    option.textContent = client.name || '-';
                    editSelect.appendChild(option);
                });
            }
        }
    } catch (error) {
        // Ignored
    }
}


// ============================================
// 15. loadOrdersWithFilter()
// ============================================

/**
 * Загрузка списка заказов с учетом фильтра
 */
// Глобальная переменная для хранения текущих отображаемых заказов
let currentDisplayedOrders = [];

async function loadOrdersWithFilter() {
    // Перезагружаем заказы из БД, затем применяем фильтр к полному списку
    try {
        const apiLoadOrders = window.ordersApiModule && window.ordersApiModule.loadOrders;
        if (apiLoadOrders) {
            await apiLoadOrders();
            applyClientFilter();
        } else {
            // Fallback: вручную обновляем
            renderOrdersTable(originalOrders);
        }
    } catch (error) {
        console.error('Ошибка загрузки заказов с фильтром:', error);
    }
}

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


// ============================================
// 17. Переключение вида: Таблица / Канбан
// ============================================

/**
 * Возвращает текущий вид ('table' или 'kanban'), по умолчанию 'table'
 */
function getOrdersView() {
    return localStorage.getItem('orders-view') === 'kanban' ? 'kanban' : 'table';
}

/**
 * Переключает видимый контейнер (таблица / канбан),
 * обновляет активную кнопку и сохраняет режим в localStorage
 * @param {string} view - 'table' или 'kanban'
 */
function setOrdersView(view) {
    const tableWrap = document.getElementById('orders-table-wrap');
    const kanban = document.getElementById('orders-kanban');
    if (!tableWrap || !kanban) return;

    if (view === 'kanban') {
        tableWrap.classList.add('d-none');
        kanban.classList.remove('d-none');
    } else {
        tableWrap.classList.remove('d-none');
        kanban.classList.add('d-none');
    }

    document.querySelectorAll('.view-btn').forEach(btn => {
        const active = btn.dataset.view === view;
        btn.classList.toggle('btn-primary', active);
        btn.classList.toggle('btn-outline-primary', !active);
    });

    localStorage.setItem('orders-view', view);

    // При переключении на канбан рендерим доску с текущими данными
    if (view === 'kanban') {
        renderKanban(currentDisplayedOrders.length ? currentDisplayedOrders : originalOrders);
    }
}

// ============================================
// 18. Инициализация при загрузке страницы
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    console.log('[orders-ui.js] Страница заказов загружена');
    
    // Загружаем заказы и клиентов через модуль
    Promise.all([
        (async () => { await window.ordersApiModule.loadOrders(); })(),
        (async () => { await window.ordersApiModule.loadClients(); })()
    ]).then(() => {
        // Инициализируем currentDisplayedOrders при первой загрузке
        if (currentDisplayedOrders.length === 0 && originalOrders.length > 0) {
            currentDisplayedOrders = [...originalOrders];
        }
        
        // Заполняем фильтр клиентами после загрузки
        populateClientFilter();
        
        // Явно регистрируем обработчики фильтра и кнопок после загрузки данных
        setupEditButtons();

        // Переключатель вида: Таблица / Канбан (с сохранением режима в localStorage)
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', () => setOrdersView(btn.dataset.view));
        });
        setOrdersView(getOrdersView());

        // Drag-and-drop для канбан-доски (делегирование на контейнер колонок)
        setupKanbanDragDrop();

        // Регистрируем обработчик сабмита формы редактирования
        const editForm = document.getElementById('form-edit-order');
        if (editForm) {
            editForm.addEventListener('submit', saveEditOrder);
        }

        // Регистрируем обработчик сабмита формы добавления
        const formOrder = document.getElementById('form-order');
        if (formOrder) {
            formOrder.addEventListener('submit', saveOrder);
        }

        console.log('[orders-ui.js] Заказы и клиенты загружены');
    }).catch(error => {
        console.error('[orders-ui.js] Ошибка при загрузке данных:', error);
    });
});
