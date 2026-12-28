// Глобальная переменная экземпляра Chart.js для ежедневного графика
let salesChartInstanceDay = null;
// Глобальная переменная экземпляра Chart.js для недельного графика
let salesChartInstanceWeek = null;
// Глобальная переменная экземпляра Chart.js для месячного графика
let salesChartInstanceMonth = null;

/**
 * Рендерит еженедельный график продаж (бар-график)
 */
async function renderWeeklySalesChart() {
    const ctx = document.getElementById('sales-chart-week');
    
    if (!ctx) {
        console.error('Canvas #sales-chart не найден');
        return;
    }

    try {
        // Получаем apiRequest из глобальной области видимости
        const apiRequest = window.apiRequest;
        
        // Запрос данных о продажах по неделям
        const response = await apiRequest('/api/v1/stats/weekly-sales', 'GET');
        
        // Если нет данных — показываем пустой график или заглушку
        if (!response || !Array.isArray(response) || response.length === 0) {
            ctx.innerHTML = '';
            return;
        }
        
        // Подготовка массивов для Chart.js
        const labels = response.map((item, index) => `Неделя ${index + 1}`);
        const data = response.map(item => item.total_amount || 0);

        // Если график уже существует — уничтожаем его перед созданием нового
        if (salesChartInstanceWeek) {
            salesChartInstanceWeek.destroy();
        }

        // Получаем Chart.js из глобальной области видимости
        const Chart = window.Chart;
        
        // Инициализация нового бар-графика для недель
        salesChartInstanceWeek = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Продажи (₽)',
                    data: data,
                    backgroundColor: 'rgba(54, 162, 235, 0.6)',
                    borderColor: 'rgba(54, 162, 235, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return value.toLocaleString('ru-RU') + ' ₽';
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Ошибка загрузки недельного графика продаж:', error);
        
        // Показываем заглушку при ошибке в parentElement (так как ctx это canvas)
        if (ctx.parentElement) {
            ctx.parentElement.innerHTML = '<p class="text-center text-danger mt-3">Не удалось загрузить данные графика</p>';
        } else {
            console.error('Canvas не имеет parentElement');
        }
    }
}

/**
 * Рендерит ежедневный график продаж (бар-график)
 */
async function renderDailySalesChart() {
    const ctx = document.getElementById('sales-chart-day');
    
    if (!ctx) {
        console.error('Canvas #sales-chart-day не найден');
        return;
    }

    try {
        // Получаем apiRequest из глобальной области видимости
        const apiRequest = window.apiRequest;
        
        // Запрос данных о продажах по дням
        const response = await apiRequest('/api/v1/stats/daily-sales', 'GET');
        
        // Если нет данных — показываем пустой график или заглушку
        if (!response || !Array.isArray(response) || response.length === 0) {
            ctx.innerHTML = '';
            return;
        }
        
        // Подготовка массивов для Chart.js
        const labels = response.map(item => item.day);
        const data = response.map(item => item.total_amount || 0);

        // Если график уже существует — уничтожаем его перед созданием нового
        if (salesChartInstanceDay) {
            salesChartInstanceDay.destroy();
        }

        // Получаем Chart.js из глобальной области видимости
        const Chart = window.Chart;
        
        // Инициализация нового бар-графика для дней
        salesChartInstanceDay = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Продажи (₽)',
                    data: data,
                    backgroundColor: 'rgba(255, 99, 132, 0.6)',
                    borderColor: 'rgba(255, 99, 132, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return value.toLocaleString('ru-RU') + ' ₽';
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Ошибка загрузки ежедневного графика продаж:', error);
        
        // Показываем заглушку при ошибке в parentElement (так как ctx это canvas)
        if (ctx.parentElement) {
            ctx.parentElement.innerHTML = '<p class="text-center text-danger mt-3">Не удалось загрузить данные графика</p>';
        } else {
            console.error('Canvas не имеет parentElement');
        }
    }
}

/**
 * Рендерит месячный график продаж (бар-график)
 */
async function renderMonthlySalesChart() {
    const ctx = document.getElementById('sales-chart-month');
    
    if (!ctx) {
        console.error('Canvas #sales-chart-month не найден');
        return;
    }

    try {
        // Получаем apiRequest из глобальной области видимости
        const apiRequest = window.apiRequest;
        
        // Запрос данных о продажах по месяцам
        const response = await apiRequest('/api/v1/stats/monthly-sales', 'GET');
        
        // Если нет данных — показываем пустой график или заглушку
        if (!response || !Array.isArray(response) || response.length === 0) {
            ctx.innerHTML = '';
            return;
        }
        
        // Подготовка массивов для Chart.js
        const labels = response.map(item => item.month);
        const data = response.map(item => item.total_amount || 0);

        // Если график уже существует — уничтожаем его перед созданием нового
        if (salesChartInstanceMonth) {
            salesChartInstanceMonth.destroy();
        }

        // Получаем Chart.js из глобальной области видимости
        const Chart = window.Chart;
        
        // Инициализация нового бар-графика для месяцев
        salesChartInstanceMonth = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Продажи (₽)',
                    data: data,
                    backgroundColor: 'rgba(75, 192, 192, 0.6)',
                    borderColor: 'rgba(75, 192, 192, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return value.toLocaleString('ru-RU') + ' ₽';
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Ошибка загрузки месячного графика продаж:', error);
        
        // Показываем заглушку при ошибке в parentElement (так как ctx это canvas)
        if (ctx.parentElement) {
            ctx.parentElement.innerHTML = '<p class="text-center text-danger mt-3">Не удалось загрузить данные графика</p>';
        } else {
            console.error('Canvas не имеет parentElement');
        }
    }
}

// Инициализация графиков при загрузке страницы
document.addEventListener('DOMContentLoaded', async function() {
    // Если canvas для любого графика уже существует (возможно, страница была перезагружена)
    if (!document.getElementById('sales-chart-day') &&
        !document.getElementById('sales-chart-week') &&
        !document.getElementById('sales-chart-month')) {
        return;
    }

    // Рендерим графики сразу при загрузке
    await renderDailySalesChart();
    await renderMonthlySalesChart();
    await renderWeeklySalesChart();
});
