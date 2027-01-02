/**
 * Управление пользователями
 * Updated: 2026-12-22 - removed ID column
 */

// Элементы DOM
const usersTableBody = document.getElementById('users-table-body');
const toastContainer = document.getElementById('toast-container');

/**
 * Показывает toast-уведомление (успех или ошибка)
 */
function showToast(message, type = 'success') {
    if (!toastContainer) return;
    const cls = type === 'danger' ? 'bg-danger' : 'bg-success';
    const toastEl = document.createElement('div');
    toastEl.className = `toast ${cls} text-white border-0`;
    toastEl.innerHTML = `<div class="d-flex align-items-center">
        <div class="toast-body">${escapeHtml(message)}</div>
    </div>`;
    toastContainer.appendChild(toastEl);
    const bootstrapToast = new bootstrap.Toast(toastEl, { delay: 3000 });
    bootstrapToast.show();
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
}

/**
 * Загрузка списка пользователей из API
 */
async function loadUsers(search = '') {
    const url = search
        ? `/api/v1/users/?search=${encodeURIComponent(search)}`
        : '/api/v1/users/';

    try {
        const response = await apiRequest(url, 'GET');
        
        if (!Array.isArray(response)) {
            throw new Error('Некорректный формат ответа от сервера');
        }

        renderUsersTable(response);
    } catch (error) {
        console.error('Ошибка загрузки пользователей:', error);
        showToast(error.message || 'Не удалось загрузить список пользователей', 'danger');
    }
}

/**
 * Рендеринг таблицы пользователей
 */
function renderUsersTable(users) {
    usersTableBody.innerHTML = '';

    if (users.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = '<td colspan="6" class="text-center text-muted">Нет пользователей</td>';
        usersTableBody.appendChild(row);
        return;
    }

    users.forEach(user => {
        const tr = document.createElement('tr');
        
        // Опции для select роли
        let roleOptions = '';
        if (user.role === 'admin') {
            roleOptions = '<option value="admin" selected>Администратор</option><option value="supervisor">Руководитель</option><option value="manager">Менеджер</option>';
        } else if (user.role === 'supervisor') {
            roleOptions = '<option value="admin">Администратор</option><option value="supervisor" selected>Руководитель</option><option value="manager">Менеджер</option>';
        } else {
            roleOptions = '<option value="admin">Администратор</option><option value="supervisor">Руководитель</option><option value="manager" selected>Менеджер</option>';
        }

        tr.innerHTML = `
            <td>
                <input type="text" class="form-control form-control-sm" id="name-input-${user.id}" value="${escapeHtml(user.name || '-')}">
            </td>
            <td>
                <input type="text" class="form-control form-control-sm" id="username-input-${user.id}" value="${escapeHtml(user.username || '-')}">
            </td>
            <td>
                <select class="form-select form-select-sm" id="role-select-${user.id}">
                    ${roleOptions}
                </select>
            </td>
            <td>
                <input type="checkbox" class="form-check-input" id="is-active-${user.id}" ${user.is_active ? 'checked' : ''}>
            </td>
            <td>
                ${formatDateTime(user.updated_at)}
            </td>
            <td>
                <button class="btn btn-sm btn-primary" onclick="saveUser(${user.id})">Сохранить</button>
                <button class="btn btn-sm btn-warning" onclick="resetPassword(${user.id})" ${isAdmin() ? '' : 'style="display:none"'}>Сброс пароля</button>
                <button class="btn btn-sm btn-danger" onclick="deleteUser(${user.id})">Удалить</button>
            </td>
        `;

        usersTableBody.appendChild(tr);
    });
}

/**
 * Сохранение всех данных пользователя (имя, логин, роль)
 */
async function saveUser(userId) {
    const nameInput = document.getElementById(`name-input-${userId}`);
    const usernameInput = document.getElementById(`username-input-${userId}`);
    const select = document.getElementById(`role-select-${userId}`);
    const isActiveInput = document.getElementById(`is-active-${userId}`);
    const saveButton = document.querySelector(`button[onclick="saveUser(${userId})"]`);
    
    if (!select || !nameInput || !usernameInput || !isActiveInput) return;

    // Сохраняем исходную роль, чтобы вернуть её при ошибке (например, нельзя сменить роль последнего админа)
    const originalRole = select.value;

    // Блокируем кнопку во время запроса, чтобы избежать двойного сохранения
    if (saveButton) saveButton.disabled = true;

    const data = {
        name: nameInput.value.trim(),
        username: usernameInput.value.trim(),
        role: select.value,
        is_active: isActiveInput.checked
    };
    
    try {
        await apiRequest(`/api/v1/users/${userId}`, 'PATCH', data);
        showToast('Пользователь успешно обновлен');
    } catch (error) {
        console.error('Ошибка сохранения пользователя:', error);
        // Сервер отклонил запрос целиком — возвращаем роль к исходному значению
        select.value = originalRole;
        showToast(error.message || 'Не удалось сохранить изменения', 'danger');
    } finally {
        if (saveButton) saveButton.disabled = false;
    }
}

/**
 * Проверка: текущий пользователь администратор?
 */
function isAdmin() {
    return localStorage.getItem('role') === 'admin';
}

/**
 * Сброс пароля пользователя (только админ)
 */
async function resetPassword(userId) {
    if (!isAdmin()) return;

    const modalEl = document.getElementById('modal-reset-password');
    const form = document.getElementById('form-reset-password');
    if (modalEl) {
        if (form) form.dataset.userId = userId;
        bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
}

/**
 * Отправка нового пароля на сервер
 */
async function submitResetPassword() {
    const form = document.getElementById('form-reset-password');
    if (!form) return;

    const password = document.getElementById('reset-password-input').value.trim();
    const userId = form.dataset.userId;

    try {
        await apiRequest(`/api/v1/users/${userId}/reset-password`, 'POST', { password });

        // Закрываем модальное окно и очищаем форму
        const modalEl = document.getElementById('modal-reset-password');
        if (modalEl) {
            bootstrap.Modal.getOrCreateInstance(modalEl).hide();
        }
        form.reset();

        // Перезагружаем таблицу, чтобы обновить дату изменения
        const searchInput = document.getElementById('user-search');
        loadUsers(searchInput ? searchInput.value.trim() : '');
        showToast('Пароль успешно сброшен');
    } catch (error) {
        console.error('Ошибка сброса пароля:', error);
        showToast(error.message || 'Не удалось сбросить пароль', 'danger');
    }
}

/**
 * Удаление пользователя с подтверждением
 */
async function deleteUser(userId) {
    if (!confirm('Удалить пользователя?')) return;

    try {
        await apiRequest(`/api/v1/users/${userId}`, 'DELETE');
        showToast('Пользователь удален');
        loadUsers();
    } catch (error) {
        console.error('Ошибка удаления пользователя:', error);
        showToast(error.message || 'Не удалось удалить пользователя', 'danger');
    }
}

/**
 * Форматирование даты/времени: 28.12.2026 15:03
 */
function formatDateTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    const p = n => String(n).padStart(2, '0');
    return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * Экранирование HTML для безопасности
 */
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Сохранение нового пользователя из модального окна
 */
async function createUser() {
    const form = document.getElementById('form-user');
    if (!form) return;

    const data = {
        username: document.getElementById('user-username').value.trim(),
        name: document.getElementById('user-name').value.trim() || null,
        role: document.getElementById('user-role').value,
        password: document.getElementById('user-password').value,
        is_active: document.getElementById('user-is-active').checked
    };

    try {
        await apiRequest('/api/v1/users/', 'POST', data);

        // Закрываем модальное окно и очищаем форму
        const modalEl = document.getElementById('modal-user');
        if (modalEl) {
            bootstrap.Modal.getInstance(modalEl).hide();
        }
        form.reset();

        // Перезагружаем таблицу
        loadUsers();
        showToast('Пользователь успешно создан');
    } catch (error) {
        console.error('Ошибка создания пользователя:', error);
        showToast(error.message || 'Не удалось создать пользователя', 'danger');
    }
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    loadUsers();

    const searchInput = document.getElementById('user-search');
    if (searchInput) {
        let debounceTimer = null;
        searchInput.addEventListener('input', function() {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                loadUsers(searchInput.value.trim());
            }, 300);
        });
    }

    const formUser = document.getElementById('form-user');
    if (formUser) {
        formUser.addEventListener('submit', function(e) {
            e.preventDefault();
            createUser();
        });
    }

    const formResetPassword = document.getElementById('form-reset-password');
    if (formResetPassword) {
        formResetPassword.addEventListener('submit', function(e) {
            e.preventDefault();
            submitResetPassword();
        });
    }
});
