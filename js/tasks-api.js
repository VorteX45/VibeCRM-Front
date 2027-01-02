/**
 * Модуль API для страницы задач (tasks.html)
 * Эндпоинты: /api/v1/tasks/ (GET, POST), /api/v1/tasks/{id} (GET, PATCH, DELETE)
 */

// Глобальные данные для модалки
let taskClients = [];
let taskOrders = [];

/**
 * Загрузка списка задач с фильтрами.
 * Фильтры по дате считаются на клиенте (сегодня = startOfDay..endOfDay,
 * просроченные = date_to < today) и передаются как параметры запроса.
 */
async function fetchTasks(filters = {}) {
    const params = new URLSearchParams();
    if (filters.type) params.set('type_filter', filters.type);
    if (filters.priority) params.set('priority_filter', filters.priority);
    if (filters.status) params.set('status_filter', filters.status);
    if (filters.date_from) params.set('date_from', filters.date_from);
    if (filters.date_to) params.set('date_to', filters.date_to);

    const endpoint = params.toString() ? `/api/v1/tasks/?${params.toString()}` : '/api/v1/tasks/';
    try {
        const data = await apiRequest(endpoint, 'GET');
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error('Ошибка загрузки задач:', error);
        throw error;
    }
}

/**
 * Создание задачи
 */
async function createTask(taskData) {
    try {
        const response = await apiRequest('/api/v1/tasks/', 'POST', taskData);
        return response;
    } catch (error) {
        console.error('Ошибка создания задачи:', error);
        throw error;
    }
}

/**
 * Обновление задачи (PATCH — только переданные поля)
 */
async function updateTask(id, data) {
    try {
        const response = await apiRequest(`/api/v1/tasks/${id}`, 'PATCH', data);
        return response;
    } catch (error) {
        console.error('Ошибка обновления задачи:', error);
        throw error;
    }
}

/**
 * Удаление задачи
 */
async function deleteTask(id) {
    try {
        await apiRequest(`/api/v1/tasks/${id}`, 'DELETE');
    } catch (error) {
        console.error('Ошибка удаления задачи:', error);
        throw error;
    }
}

/**
 * Заполняет select модалки: пустой вариант + опции из списка
 */
function fillTaskSelect(selectId, items, getLabel, placeholder) {
    const select = document.getElementById(selectId);
    if (!select) return;
    select.innerHTML = '';
    const option = document.createElement('option');
    option.value = '';
    option.textContent = placeholder;
    select.appendChild(option);
    items.forEach(item => {
        const opt = document.createElement('option');
        opt.value = item.id;
        opt.textContent = getLabel(item) || '-';
        select.appendChild(opt);
    });
}

/**
 * Загрузка списка клиентов для select в модалке задач
 */
async function loadTaskClients() {
    try {
        const data = await apiRequest('/api/v1/clients/', 'GET');
        taskClients = Array.isArray(data) ? data : [];
        fillTaskSelect('task-client-select', taskClients, c => c.name, 'Без клиента');
    } catch (error) {
        console.error('Ошибка загрузки клиентов:', error);
    }
}

/**
 * Загрузка списка заказов для select в модалке задач
 */
async function loadTaskOrders() {
    try {
        const data = await apiRequest('/api/v1/orders/list', 'GET');
        taskOrders = Array.isArray(data) ? data : [];
        fillTaskSelect('task-order-select', taskOrders, o => o.title, 'Без заказа');
    } catch (error) {
        console.error('Ошибка загрузки заказов:', error);
    }
}