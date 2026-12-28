/**
 * Проверка авторизации пользователя и редирект по правилам
 */
function checkAuth() {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    const token = localStorage.getItem('token');

    // Если страница 'index.html' (или пустая) и токен ЕСТЬ -> редирект на clients.html
    if ((currentPage === 'index.html' || currentPage === '') && token) {
        window.location.href = 'clients.html';
        return;
    }

    // Если страница НЕ 'index.html' и токена НЕТ -> редирект на index.html
    // Но не если мы уже на index.html (иначе будет бесконечный цикл)
    if (currentPage !== 'index.html' && !token) {
        window.location.href = 'index.html';
        return;
    }

    // Если страница 'users.html' и роль != 'admin' -> редирект на clients.html
    if (currentPage === 'users.html') {
        const role = localStorage.getItem('role');
        if (role && role !== 'admin') {
            window.location.href = 'clients.html';
            return;
        }
    }
}

/**
 * Инициализация навбара: имя пользователя, скрытие ссылки users для non-admin, обработчик logout
 */
function initNavbar() {
    const currentUserInfo = document.getElementById('current-user-info');
    const navUsersLink = document.getElementById('nav-users');
    const btnLogout = document.getElementById('btn-logout');



    if (!currentUserInfo) {
        console.warn('[initNavbar] Element #current-user-info not found!');
        return;
    }

    // Получаем данные пользователя из localStorage
    let name = localStorage.getItem('name');
    let username = localStorage.getItem('username') || 'Гость';
    let role = localStorage.getItem('role') || '';



    // Если имя не задано или null, используем логин как имя
    if (!name || name === null || name === 'null' || name === '') {
        name = username;

    }

    // Подставляем имя пользователя в #current-user-info
    currentUserInfo.textContent = `${name} (${username})`;


    // Ссылка на пользователей: если admin - убираем d-none, иначе добавляем d-none
    if (navUsersLink) {
        if (role === 'admin') {
            navUsersLink.classList.remove('d-none');
        } else {
            navUsersLink.classList.add('d-none');
        }
    }

    // Обработчик logout: очистка localStorage и редирект на index.html
    if (btnLogout) {
        btnLogout.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();

            // Очистка localStorage
            localStorage.removeItem('token');
            localStorage.removeItem('role');
            localStorage.removeItem('username');

            // Редирект на index.html
            window.location.href = 'index.html';
        });
    }
}

/**
 * Обработчик сабмита формы входа (для index.html)
 */
function initLoginForm() {
    const loginForm = document.getElementById('login-form');

    if (!loginForm) return;

    // Слушатель сабмита логина на форме #login-form
    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();

        const usernameInput = document.getElementById('login-username');
        const passwordInput = document.getElementById('login-password');

        if (!usernameInput || !passwordInput) return;

        const username = usernameInput.value.trim();
        const password = passwordInput.value;

        // Запрос к API логина
        apiRequest('/api/v1/auth/login', 'POST', { username, password })
            .then(data => {
                console.log('[Login] Response data:', data);
                // Сохраняем данные в localStorage (access_token как 'token')
                localStorage.setItem('token', data.access_token);
                localStorage.setItem('role', data.role || '');
                localStorage.setItem('username', data.username || '');
                
                // name может быть null, сохраняем как есть
                if (data.name !== undefined) {
                    localStorage.setItem('name', data.name); // Сохраняем null как null
                } else {
                    localStorage.removeItem('name');
                }

                // Проверяем токен на сервере для валидации и получаем данные пользователя
                return apiRequest('/api/v1/auth/me', 'GET')
                    .then(user => {
                        // Сохраняем имя пользователя из ответа /me
                        if (user.name !== undefined) {
                            localStorage.setItem('name', user.name);
                        } else {
                            localStorage.removeItem('name');
                        }
                        if (user.username !== undefined) {
                            localStorage.setItem('username', user.username);
                        }
                        if (user.role !== undefined) {
                            localStorage.setItem('role', user.role);
                        }
                        // Токен валиден - прямой редирект
                        // Токен валиден - прямой редирект
                        window.location.href = 'clients.html';
                    })
                    .catch(error => {
                        console.error('Ошибка проверки токена:', error);
                        // Токен недействителен - очищаем и показываем ошибку
                        localStorage.removeItem('token');
                        localStorage.removeItem('role');
                        localStorage.removeItem('username');
                        throw error;
                    });
            })
            .catch(error => {
                console.error('Ошибка входа:', error);
                const loginError = document.getElementById('login-error');
                if (loginError) {
                    loginError.textContent = error.message;
                    loginError.classList.remove('d-none');
                }
            });
    });
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    
    if (currentPage === 'index.html') {
        initLoginForm();
    }
    
    // Всегда инициализируем navbar и проверку авторизации
    checkAuth();
    initNavbar();
});
