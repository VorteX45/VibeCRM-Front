/**
 * Модуль API для страницы заказов (orders.html)
 * Содержит глобальные переменные и API-функции
 */

// Глобальные переменные данных
let clientsMap = {};
let pendingOrderChanges = new Map();
let originalOrders = [];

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

/**
 * Загрузка списка заказов
 */
async function loadOrders() {
    try {
        const data = await apiRequest('/api/v1/orders/list', 'GET');

        if (data && Array.isArray(data)) {
            // Сохраняем в глобальную переменную для использования в openEditModal
            originalOrders = data;

            // Отрисовываем таблицу одной функцией (включая обработчики кнопок и фильтра)
            renderOrdersTable(data);
        }
    } catch (error) {
        console.error('Ошибка загрузки заказов:', error);
    }
}

/**
 * Удаление заказа
 */
async function deleteOrder(orderId) {
    try {
        await apiRequest(`/api/v1/orders/delete/${orderId}`, 'DELETE');
        loadOrders();
    } catch (error) {
        alert('Ошибка удаления');
    }
}

/**
 * Получить изменения для заказа
 */
function getPendingChanges(orderId) {
    return pendingOrderChanges.get(orderId) || {
        status: 'new',
        title: '',
        client_id: 0,
        amount: 0
    };
}

/**
 * Вспомогательная функция для API запросов к заказам (PUT)
 */
async function apiUpdateOrder(orderId, orderData) {
    try {
        const response = await apiRequest(`/api/v1/orders/update/${orderId}`, 'PATCH', orderData);
        return response;
    } catch (error) {
        console.error('Ошибка обновления заказа:', error);
        throw error;
    }
}

/**
 * Вспомогательная функция для API запросов к заказам (POST)
 */
async function apiCreateOrder(orderData) {
    try {
        const response = await apiRequest('/api/v1/orders/create', 'POST', orderData);
        return response;
    } catch (error) {
        console.error('Ошибка создания заказа:', error);
        throw error;
    }
}

// Экспортируем функции как модуль
window.ordersApiModule = {
    loadOrders,
    loadClients,
    deleteOrder,
    apiUpdateOrder,
    apiCreateOrder
};
