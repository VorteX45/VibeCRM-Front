// API base URL
const API_BASE = "http://localhost:10000";

/**
 * Общий запрос к API с токеном авторизации
 */
async function apiRequest(endpoint, method = "GET", body = null) {
    const token = localStorage.getItem("token");
    
    // Если токена нет - не делаем запрос (избегаем 401 ошибок на странице авторизации)
    // Исключение: endpoint /login - логин не требует токена
    if (!token && !endpoint.includes('/login')) {
        throw new Error('Необходима авторизация');
    }
    
    const options = {
        method: method,
        headers: {}
    };

    if (token) {
        options.headers["Authorization"] = `Bearer ${token}`;
    }

    if (body && Object.keys(body).length > 0) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    try {
        const response = await fetch(`${API_BASE}${endpoint}`, options);

        let data;
        try {
            data = await response.json();
        } catch (parseError) {
            console.warn('Не удалось распарсить ответ как JSON:', parseError);
        }

        if (response.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("role");
            localStorage.removeItem("username");
            
            // Перенаправление на страницу входа
            window.location.href = 'index.html';
            
            throw new Error(data?.detail || "Unauthorized");
        }

        if (response.status === 403) {
            localStorage.removeItem("token");
            localStorage.removeItem("role");
            localStorage.removeItem("username");
            
            // Перенаправление на страницу входа
            window.location.href = 'index.html';
            
            throw new Error(data?.detail || "Доступ запрещён");
        }

        if (!response.ok) {
            let errorMessage;
            if (data && typeof data === 'object' && 'detail' in data) {
                const detail = data.detail;
                // FastAPI 422: detail — массив объектов валидации, берём msg первого
                if (Array.isArray(detail) && detail.length > 0) {
                    errorMessage = detail[0].msg || JSON.stringify(detail);
                } else {
                    errorMessage = detail;
                }
            } else {
                errorMessage = data?.message || JSON.stringify(data) || `HTTP ${response.status}`;
            }
            throw new Error(errorMessage);
        }

        return data;
    } catch (error) {
        if (error instanceof TypeError && error.message.includes("fetch")) {
            console.error("Network request failed:", endpoint);
        } else if (!(error instanceof Error)) {
            throw new Error(String(error));
        }
        throw error;
    }
}

window.apiRequest = apiRequest;
