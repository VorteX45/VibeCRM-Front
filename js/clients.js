/**
 * Страница клиентов (clients.html)
 */

// Хранилище исходных данных клиентов для редактирования
let originalClients = [];

// Хранилище незавершенных изменений клиентов
let pendingClientChanges = new Map();

/**
 * Безопасное экранирование строк от HTML-инъекций
 */
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Загрузка списка клиентов из API
 */
async function loadClients() {
    try {
        const data = await apiRequest('/api/v1/clients/list', 'GET');
        
        if (data && Array.isArray(data)) {
            originalClients = data;
            // Сортируем: сначала активные клиенты, потом неактивные
            const sortedClients = data.sort((a, b) => {
                const aActive = a.active !== false;
                const bActive = b.active !== false;
                if (aActive && bActive) return 0; // оба активны - порядок не важен
                if (!aActive && !bActive) return 0; // оба неактивны - порядок не важен
                return aActive ? -1 : 1; // активный должен быть раньше (вверху), неактивный позже (внизу)
            });
            renderClientsTable(sortedClients);
        } else {
            document.getElementById('clients-table-body').innerHTML = '<tr><td colspan="5" class="text-center">Нет клиентов</td></tr>';
        }
    } catch (error) {
        console.error('Ошибка загрузки клиентов:', error);
        document.getElementById('clients-table-body').innerHTML = `<tr><td colspan="5" class="text-center text-danger">Ошибка: ${error.message}</td></tr>`;
    }
}

/**
 * Отрисовка таблицы клиентов с возможностью редактирования
 */
function renderClientsTable(clients) {
    const tableBody = document.getElementById('clients-table-body');
    
    if (!tableBody) return;

    let html = '';
    
    clients.forEach(client => {
        // Статус клиента из поля active
        const isActive = client.active !== false; // true, null или undefined - активен
        const statusClass = isActive ? 'bg-success' : 'bg-danger';
        const statusText = isActive ? 'Активен' : 'Неактивен';
        
        html += `
            <tr data-client-id="${client.id}">
                <td>${escapeHtml(String(client.name || ''))}</td>
                <td>${escapeHtml(String(client.phone || ''))}</td>
                <td>${escapeHtml(String(client.email || ''))}</td>
                <td>${escapeHtml(String(client.company || ''))}</td>
                <td class="text-center">
                    <span class="badge ${statusClass}">${statusText}</span>
                </td>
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

    tableBody.innerHTML = html;

    // Настраиваем обработчики событий для кнопок редактирования и удаления
    setupEditButtons();
}

/**
 * Установка обработчиков для кнопок редактирования
 */
function setupEditButtons() {
    const editSaveBtns = document.querySelectorAll('.edit-save-btn');
    const editDeleteBtns = document.querySelectorAll('.edit-delete-btn');

    // Обработчики для кнопок "Сохранить"
    editSaveBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const row = this.closest('tr');
            const clientId = parseInt(row.dataset.clientId);
            console.log('Edit button clicked for client ID:', clientId);
            
            // Открываем модальное окно редактирования с данными клиента
            openEditModal(clientId);
        });
    });

    // Обработчики для кнопок "Удалить"
    editDeleteBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const row = this.closest('tr');
            const clientId = parseInt(row.dataset.clientId);
            
            if (!confirm('Удалить клиента?')) return;

            deleteClient(clientId);
        });
    });
}

/**
 * Открыть модальное окно редактирования клиента
 */
function openEditModal(clientId) {
    console.log('openEditModal called with ID:', clientId);
    
    // Используем модальное окно modal-client (то же самое, что для добавления)
    const modalEl = document.getElementById('modal-client');
    if (!modalEl) {
        console.error('modal-client not found in DOM!');
        return;
    }

    // Заполняем форму данными клиента
    const client = originalClients.find(c => c.id === clientId);
    if (!client) {
        alert('Клиент не найден');
        return;
    }
    
    document.getElementById('client-id').value = clientId;
    document.getElementById('client-name').value = client.name || '';
    document.getElementById('client-phone').value = client.phone || '';
    document.getElementById('client-email').value = client.email || '';
    document.getElementById('client-company').value = client.company || '';
    
    // Чекбокс статуса (если active не существует, считаем клиент активным)
    const isActive = client.active !== false;
    const activeCheckbox = document.getElementById('client-active');
    if (activeCheckbox) {
        activeCheckbox.checked = isActive;
    }

    // Меняем заголовок модального окна
    const modalTitle = document.getElementById('modal-client-title');
    if (modalTitle) {
        modalTitle.textContent = 'Редактировать клиента';
    }

    console.log('Form fields filled, showing modal...');

    // Показываем модальное окно через Bootstrap Modal API
    const modal = new bootstrap.Modal(modalEl);
    modal.show();
}

/**
 * Удаление клиента по ID
 */
async function deleteClient(id) {
    try {
        await apiRequest(`/api/v1/clients/${id}`, 'DELETE');
        loadClients();
    } catch (error) {
        console.error('Ошибка удаления клиента:', error);
        alert('Ошибка удаления: ' + error.message);
    }
}



/**
 * Инициализация после загрузки страницы
 */
document.addEventListener('DOMContentLoaded', function() {
    const formClient = document.getElementById('form-client');
    
    if (!formClient) return;

    // Загрузка клиентов при старте страницы
    loadClients();

    // Обработчик формы добавления/редактирования клиента
    formClient.addEventListener('submit', async function(e) {
        e.preventDefault();

        const formData = new FormData(formClient);
        
        console.log('Form submit - ID:', formData.get('id'));
        
        // Если есть ID (из input с id="client-id") - это редактирование, нужно использовать PATCH
        const clientIdStr = formData.get('id');
        if (clientIdStr && clientIdStr.trim() !== '') {
            // Это редактирование существующего клиента
            const clientId = parseInt(clientIdStr);
            console.log('Editing client:', clientId);
            
            try {
                // Получаем статус из чекбокса (если есть)
                const isActive = document.getElementById('client-active')?.checked !== false;
                
                await apiRequest(`/api/v1/clients/${clientId}`, 'PATCH', {
                    name: formData.get('client-name'),
                    phone: formData.get('client-phone'),
                    email: formData.get('client-email') || null,
                    company: formData.get('client-company') || null,
                    active: isActive
                });
            } catch (error) {
                console.error('Ошибка сохранения клиента:', error);
                alert('Ошибка сохранения: ' + error.message);
                return;
            }
        } else {
            // Это добавление нового клиента
            const clientData = {
                name: formData.get('client-name'),
                phone: formData.get('client-phone'),
                email: formData.get('client-email') || null,
                company: formData.get('client-company') || null,
                active: true // Новые клиенты по умолчанию активны
            };

            console.log('Adding new client:', clientData);
            try {
                await apiRequest('/api/v1/clients/', 'POST', clientData);
            } catch (error) {
                console.error('Ошибка сохранения клиента:', error);
                alert('Ошибка сохранения: ' + error.message);
                return;
            }
        }
        
        // Закрываем модальное окно
        const modalEl = document.getElementById('modal-client');
        if (modalEl) {
            const modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();
        }

        // Сбрасываем форму и загружаем клиентов заново
        formClient.reset();
        loadClients();
    });
});
