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
 * Сортирует заказы: "Завершен" и "Отменен" — вниз,
 * внутри нижней группы — от новых к старым
 * @param {Array} orders - Массив объектов заказов
 */
function sortOrdersByStatus(orders) {
    const bottom = ['completed', 'cancelled'];
    const top = orders.filter(order => !bottom.includes(order.status));
    const bottomOrders = orders
        .filter(order => bottom.includes(order.status))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return [...top, ...bottomOrders];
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
                <td>${escapeHtml(order.title || '-')}</td>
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

    // Обработчики для кнопок "Сохранить"
    editSaveBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const row = this.closest('tr');
            const orderId = parseInt(row.dataset.orderId);
            
            // Открываем модальное окно редактирования с данными заказа
            openEditModal(orderId);
        });
    });

    // Обработчики для кнопок "Удалить"
    editDeleteBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const row = this.closest('tr');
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
    
    // Фильтруем всегда от полного списка, чтобы не было накопительного фильтра
    let ordersToShow = originalOrders;
    
    if (filterValue) {
        const clientId = parseInt(filterValue);
        ordersToShow = originalOrders.filter(order => order.client_id === clientId);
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
// 16. Инициализация при загрузке страницы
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
