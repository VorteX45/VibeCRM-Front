/**
 * UI-логика страницы задач (tasks.html)
 * Фильтры, рендер списка, модалка создания/редактирования, тосты
 */

// Состояние
let currentTasks = [];
let activeFilter = 'all';

const TASK_TYPE_ICONS = {
    call: '📞',
    meeting: '🤝',
    email: '✉️',
    task: '📁'
};

const PRIORITY_BADGES = {
    high: 'bg-danger',
    medium: 'bg-warning text-dark',
    low: 'bg-secondary'
};

const PRIORITY_LABELS = {
    high: 'Срочно',
    medium: 'Нормально',
    low: 'Низкий'
};

/**
 * Экранирование HTML для безопасного рендерования
 */
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function endOfDay() {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d;
}

/**
 * Форматирование даты дедлайна для отображения
 */
function formatDueDate(dueDate) {
    if (!dueDate) return '';
    const d = new Date(dueDate);
    if (isNaN(d)) return dueDate;
    return d.toLocaleString('ru-RU', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}

/**
 * Статус дедлайна задачи: 'overdue' | 'today' | null
 * - overdue: due_date < текущий момент и статус pending
 * - today: дедлайн в диапазоне [текущий момент, конец дня] и статус pending
 */
function getDeadlineStatus(task) {
    if (!task.due_date || task.status !== 'pending') return null;
    const d = new Date(task.due_date);
    if (isNaN(d)) return null;

    const now = new Date();
    if (d < now) return 'overdue';
    if (d <= endOfDay()) return 'today';
    return null;
}

/**
 * Предикат вкладок: проходит ли задача фильтр активной пилюли.
 * Используется и для мгновенного фильтра списка, и для бейджей,
 * чтобы счётчики всегда совпадали с отображаемым списком.
 */
function matchesPill(task, filter) {
    if (filter === 'all') return true;
    if (filter === 'completed') return task.status === 'completed';

    const d = new Date(task.due_date);
    if (isNaN(d)) return false;

    const now = new Date();
    switch (filter) {
        case 'today':
            return task.status === 'pending' && d >= now && d <= endOfDay();
        case 'overdue':
            return task.status === 'pending' && d < now;
        case 'upcoming':
            return task.status === 'pending' && d > endOfDay();
        default:
            return false;
    }
}

/**
 * Рендер дедлайна со статусом: красный «Просрочено», оранжевый «Сегодня» или обычный
 */
function renderDeadline(task) {
    if (!task.due_date) return null;
    const status = getDeadlineStatus(task);

    const wrap = document.createElement('div');
    wrap.className = 'text-sm';

    const dateSpan = document.createElement('span');
    dateSpan.textContent = formatDueDate(task.due_date);
    if (status === 'overdue') dateSpan.className = 'text-danger';
    else if (status === 'today') dateSpan.className = 'text-warning';
    wrap.appendChild(dateSpan);

    if (status) {
        const badge = document.createElement('span');
        badge.className = status === 'overdue' ? 'badge bg-danger ms-1' : 'badge bg-warning text-dark ms-1';
        badge.textContent = status === 'overdue' ? 'Просрочено' : 'Сегодня';
        wrap.appendChild(badge);
    }

    return wrap;
}

/**
 * Сбор серверных фильтров из селектов типа/приоритета.
 * Фильтр по вкладкам (пилюлям) применяется на клиенте в matchesPill.
 */
function buildFilters() {
    const filters = {};
    const typeFilter = document.getElementById('task-type-filter').value;
    const priorityFilter = document.getElementById('task-priority-filter').value;
    if (typeFilter) filters.type = typeFilter;
    if (priorityFilter) filters.priority = priorityFilter;
    return filters;
}

/**
 * Загрузка полного списка задач (сервер фильтрует только тип/приоритет).
 * currentTasks — полный набор для текущих селектов; пилюли фильтруют его на клиенте.
 */
async function loadTasks() {
    try {
        currentTasks = await fetchTasks(buildFilters());
        applyPillFilter();
        updateBadges();
    } catch (error) {
        showTaskToast('Ошибка загрузки задач', 'danger');
    }
}

/**
 * Мгновенный фильтр списка по активной пилюле (без запроса к серверу)
 */
function applyPillFilter() {
    const filtered = currentTasks.filter(task => matchesPill(task, activeFilter));
    renderTasksList(filtered);
}

/**
 * Пересчёт бейджей по полному currentTasks (не по отфильтрованному подмножеству)
 */
function updateBadges() {
    const todayCount = currentTasks.filter(task => matchesPill(task, 'today')).length;
    const overdueCount = currentTasks.filter(task => matchesPill(task, 'overdue')).length;

    const badgeToday = document.getElementById('badge-today');
    const badgeOverdue = document.getElementById('badge-overdue');
    if (badgeToday) badgeToday.textContent = todayCount;
    if (badgeOverdue) badgeOverdue.textContent = overdueCount;
}

/**
 * Рендер списка задач
 */
function renderTasksList(tasks) {
    const list = document.getElementById('tasks-list');
    if (!list) return;
    list.innerHTML = '';

    if (!tasks.length) {
        const li = document.createElement('li');
        li.className = 'list-group-item text-center text-muted';
        li.textContent = 'Задачи не найдены';
        list.appendChild(li);
        return;
    }

    tasks.forEach(task => list.appendChild(renderTaskItem(task)));
}

/**
 * Рендер одного элемента списка задач
 */
function renderTaskItem(task) {
    const li = document.createElement('li');
    li.className = 'list-group-item d-flex align-items-center gap-2' + (task.status === 'completed' ? ' task-done' : '');

    // Чекбокс: смена статуса на completed/pending
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.status === 'completed';
    checkbox.className = 'form-check-input me-2';
    checkbox.addEventListener('change', () => toggleTaskStatus(task.id, checkbox.checked, checkbox, li));

    // Иконка типа
    const icon = document.createElement('span');
    icon.textContent = TASK_TYPE_ICONS[task.type] || '📁';

    // Заголовок + метаданные (клиент/заказ, дедлайн)
    const info = document.createElement('div');
    info.className = 'flex-grow-1';
    const title = document.createElement('div');
    title.className = 'task-title';
    title.textContent = task.title;
    info.appendChild(title);

    // Метаданные: клиент · заказ
    const meta = document.createElement('div');
    meta.className = 'text-muted text-sm';
    const parts = [];
    if (task.client_name) parts.push(task.client_name);
    if (task.order_title) parts.push(task.order_title);
    meta.textContent = parts.join(' · ');
    info.appendChild(meta);

    // Дедлайн со статусом (просрочено / сегодня)
    const deadline = renderDeadline(task);
    if (deadline) info.appendChild(deadline);

    li.appendChild(checkbox);
    li.appendChild(icon);
    li.appendChild(info);

    // Бейдж приоритета
    const badge = document.createElement('span');
    badge.className = `badge ${PRIORITY_BADGES[task.priority] || 'bg-secondary'}`;
    badge.textContent = PRIORITY_LABELS[task.priority] || task.priority;
    li.appendChild(badge);

    // Кнопки редактирования / удаления
    const actions = document.createElement('div');
    actions.className = 'd-flex gap-1';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-outline-primary btn-sm';
    editBtn.textContent = '✏️';
    editBtn.title = 'Редактировать';
    editBtn.addEventListener('click', () => openEditModal(task));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn-outline-danger btn-sm';
    deleteBtn.textContent = '🗑️';
    deleteBtn.title = 'Удалить';
    deleteBtn.addEventListener('click', () => confirmDeleteTask(task.id, task.title));

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);
    li.appendChild(actions);

    return li;
}

/**
 * Смена статуса задачи через чекбокс (PATCH status)
 */
async function toggleTaskStatus(id, completed, checkbox, li) {
    const status = completed ? 'completed' : 'pending';

    // Оптимистичное обновление UI: галочка и анимация сразу
    checkbox.checked = completed;
    li.classList.toggle('task-done', completed);

    try {
        await updateTask(id, { status });
        const task = currentTasks.find(t => t.id === id);
        if (task) task.status = status;
        if (!matchesPill(task, activeFilter)) {
            // Задача больше не подходит под активный фильтр — перерисовать список
            applyPillFilter();
        }
        updateBadges();
        showTaskToast(completed ? 'Задача выполнена' : 'Задача снова в работе', 'success');
    } catch (error) {
        // Откат: вернуть галочку и убрать анимацию
        checkbox.checked = !completed;
        li.classList.remove('task-done');
        showTaskToast('Ошибка: не удалось изменить статус задачи', 'danger');
    }
}

/**
 * Открытие модалки создания/редактирования задачи
 */
function openEditModal(task) {
    const form = document.getElementById('form-task');
    const idField = document.getElementById('task-id');
    const titleField = document.getElementById('task-title');
    const typeField = document.getElementById('task-type');
    const priorityField = document.getElementById('task-priority');
    const dueDateField = document.getElementById('task-due-date');
    const clientField = document.getElementById('task-client-select');
    const orderField = document.getElementById('task-order-select');
    const descField = document.getElementById('task-description');

    if (task) {
        idField.value = task.id;
        titleField.value = task.title || '';
        typeField.value = task.type || 'task';
        priorityField.value = task.priority || 'medium';
        dueDateField.value = task.due_date ? task.due_date.slice(0, 16) : '';
        clientField.value = task.client_id ? String(task.client_id) : '';
        orderField.value = task.order_id ? String(task.order_id) : '';
        descField.value = task.description || '';
        document.getElementById('modal-task-title').textContent = 'Редактирование задачи';
    } else {
        idField.value = '';
        form.reset();
        document.getElementById('modal-task-title').textContent = 'Новая задача';
    }

    const modal = document.getElementById('modal-task');
    new bootstrap.Modal(modal).show();
}

/**
 * Сохранение задачи (создание или редактирование)
 */
async function saveTask() {
    const idField = document.getElementById('task-id');
    const title = document.getElementById('task-title').value.trim();
    const type = document.getElementById('task-type').value;
    const priority = document.getElementById('task-priority').value;
    const dueDate = document.getElementById('task-due-date').value;
    const clientId = document.getElementById('task-client-select').value;
    const orderId = document.getElementById('task-order-select').value;
    const description = document.getElementById('task-description').value;

    // Явная JS-валидация (защита на случай, если HTML-атрибуты уберут)
    if (title.trim() === '') {
        showTaskToast('Название не может быть пустым', 'danger');
        return;
    }
    if (dueDate === '') {
        showTaskToast('Укажите дату дедлайна', 'danger');
        return;
    }

    const data = {
        title,
        type,
        priority,
        due_date: dueDate || null,
        description,
        client_id: clientId ? parseInt(clientId, 10) : null,
        order_id: orderId ? parseInt(orderId, 10) : null
    };

    const isEdit = idField.value !== '';
    try {
        if (isEdit) {
            const updated = await updateTask(parseInt(idField.value, 10), data);
            const task = currentTasks.find(t => t.id === parseInt(idField.value, 10));
            if (task && updated) Object.assign(task, updated);
            showTaskToast('Задача обновлена', 'success');
        } else {
            const created = await createTask(data);
            if (created && typeof created === 'object') {
                currentTasks.push(created);
                currentTasks.sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
            }
            showTaskToast('Задача создана', 'success');
        }

        // Сброс формы и закрытие модалки
        const form = document.getElementById('form-task');
        form.reset();
        idField.value = '';
        document.getElementById('modal-task-title').textContent = 'Новая задача';
        bootstrap.Modal.getInstance(document.getElementById('modal-task'))?.hide();
        applyPillFilter();
        updateBadges();
    } catch (error) {
        showTaskToast(error.message || 'Ошибка сохранения задачи', 'danger');
    }
}

/**
 * Удаление задачи с подтверждением
 */
async function confirmDeleteTask(id, title) {
    if (!confirm(`Удалить задачу «${title}»?`)) return;
    try {
        await deleteTask(id);
        currentTasks = currentTasks.filter(t => t.id !== id);
        applyPillFilter();
        updateBadges();
        showTaskToast('Задача удалена', 'success');
    } catch (error) {
        showTaskToast('Ошибка: не удалось удалить задачу', 'danger');
    }
}

/**
 * Показывает toast-уведомление (Bootstrap Toast)
 */
function showTaskToast(message, type = 'danger') {
    const container = document.getElementById('tasks-toast-container');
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
 * Обработчики фильтров: пилюли + селекты типа/приоритета
 */
function setupFilterPills() {
    document.querySelectorAll('#task-filter-pills .filter-pill').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#task-filter-pills .filter-pill').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeFilter = btn.dataset.filter;
            applyPillFilter();
        });
    });

    document.getElementById('task-type-filter').addEventListener('change', loadTasks);
    document.getElementById('task-priority-filter').addEventListener('change', loadTasks);
}

// ============================================
// Инициализация при загрузке страницы
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    console.log('[tasks-ui.js] Страница задач загружена');

    setupFilterPills();

    const formTask = document.getElementById('form-task');
    if (formTask) {
        formTask.addEventListener('submit', (e) => {
            e.preventDefault();
            saveTask();
        });
    }

    // Кнопка «+ Новая задача»: сброс формы перед открытием модалки
    const newTaskBtn = document.getElementById('btn-new-task');
    if (newTaskBtn) {
        newTaskBtn.addEventListener('click', () => openEditModal(null));
    }

    Promise.all([loadTaskClients(), loadTaskOrders()]).then(() => {
        loadTasks();
        console.log('[tasks-ui.js] Задачи загружены');
    }).catch(error => {
        console.error('[tasks-ui.js] Ошибка при загрузке данных:', error);
    });
});