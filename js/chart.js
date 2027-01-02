// Глобальная переменная экземпляра Chart.js для ежедневного графика
let salesChartInstanceDay = null;
// Глобальная переменная экземпляра Chart.js для недельного графика
let salesChartInstanceWeek = null;
// Глобальная переменная экземпляра Chart.js для месячного графика
let salesChartInstanceMonth = null;

/**
 * Получает ISO-ключ недели (YYYY-Www) для даты, как это делает бэкенд
 */
function getISOWeekKey(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const dayNum = d.getDay() || 7; // Понедельник=1 ... Воскресенье=7
    d.setDate(d.getDate() + 4 - dayNum); // Переходим к четвергу этой недели
    const yearStart = new Date(d.getFullYear(), 0, 1);
    const daysSinceJan1 = Math.round((d - yearStart) / (1000 * 60 * 60 * 24));
    const week = Math.floor((daysSinceJan1 + dayNum - 1) / 7) + 1;
    return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

/**
 * Получает первый день (понедельник) недели для даты
 */
function getWeekStart(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const dayNum = d.getDay() || 7; // Понедельник=1 ... Воскресенье=7
    d.setDate(d.getDate() - (dayNum - 1));
    return d;
}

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
        
        // Подготовка массивов для Chart.js: последние 10 недель с нулями на пустые недели
        const byWeek = {};
        response.forEach(item => {
            byWeek[item.week] = item.total_amount || 0;
        });

        const labels = [];
        const data = [];
        const today = new Date();
        for (let i = 9; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i * 7);
            const weekKey = getISOWeekKey(d);
            const weekStart = getWeekStart(d);
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekEnd.getDate() + 6);
            const fmt = (date) => date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
            labels.push(`${fmt(weekStart)}–${fmt(weekEnd)}`);
            data.push(byWeek[weekKey] || 0);
        }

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
                    label: 'Сумма завершенных заказов',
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
        
        // Подготовка массивов для Chart.js: последние 10 дней с нулями на пустые дни
        const byDay = {};
        response.forEach(item => {
            byDay[item.day] = item.total_amount || 0;
        });

        const labels = [];
        const data = [];
        const today = new Date();
        for (let i = 9; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const dayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            labels.push(dayStr);
            data.push(byDay[dayStr] || 0);
        }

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
                    label: 'Сумма завершенных заказов',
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
        
        // Подготовка массивов для Chart.js: последние 10 месяцев с нулями на пустые месяцы
        const byMonth = {};
        response.forEach(item => {
            byMonth[item.month] = item.total_amount || 0;
        });

        const labels = [];
        const data = [];
        const today = new Date();
        for (let i = 9; i >= 0; i--) {
            const d = new Date(today);
            d.setMonth(d.getMonth() - i);
            const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            labels.push(d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }));
            data.push(byMonth[monthKey] || 0);
        }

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
                    label: 'Сумма завершенных заказов',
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

/**
 * Рендерит KPI-карточки с данными из /api/v1/stats/kpi
 */
async function renderKpiCards() {
    try {
        // Получаем apiRequest из глобальной области видимости
        const apiRequest = window.apiRequest;

        const response = await apiRequest('/api/v1/stats/kpi', 'GET');
        if (!response) {
            return;
        }

        // Выручка
        const revenueEl = document.getElementById('kpi-revenue');
        if (revenueEl && response.total_revenue != null) {
            revenueEl.textContent = response.total_revenue.toLocaleString('ru-RU') + ' ₽';
        }

        // Дельта выручки (бейдж)
        const deltaEl = document.getElementById('kpi-revenue-delta');
        if (deltaEl && response.revenue_growth_pct != null) {
            deltaEl.classList.remove('d-none', 'text-success', 'text-danger');
            if (response.revenue_growth_pct >= 0) {
                deltaEl.classList.add('text-success');
                deltaEl.textContent = `+${response.revenue_growth_pct}% к прошлому`;
            } else {
                deltaEl.classList.add('text-danger');
                deltaEl.textContent = `${response.revenue_growth_pct}% к прошлому`;
            }
        }

        // Закрытые заказы
        const ordersEl = document.getElementById('kpi-orders');
        if (ordersEl && response.closed_orders_count != null) {
            ordersEl.textContent = response.closed_orders_count;
        }

        // Средний чек
        const avgCheckEl = document.getElementById('kpi-avg-check');
        if (avgCheckEl && response.avg_check != null) {
            avgCheckEl.textContent = response.avg_check.toLocaleString('ru-RU') + ' ₽';
        }

        // Конверсия воронки
        const conversionEl = document.getElementById('kpi-conversion');
        if (conversionEl && response.funnel_conversion_pct != null) {
            conversionEl.textContent = response.funnel_conversion_pct + '%';
        }

        // Новые клиенты
        const clientsEl = document.getElementById('kpi-clients');
        if (clientsEl && response.new_clients_count != null) {
            clientsEl.textContent = response.new_clients_count;
        }
    } catch (error) {
        console.error('Ошибка загрузки KPI карточек:', error);

        // Показываем заглушку при ошибке, как для графиков
        ['kpi-revenue', 'kpi-orders', 'kpi-avg-check', 'kpi-conversion', 'kpi-clients']
            .forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.textContent = 'Не удалось загрузить данные';
                }
            });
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

    // Рендерим KPI карточки и графики сразу при загрузке
    await renderKpiCards();
    await renderDailySalesChart();
    await renderMonthlySalesChart();
    await renderWeeklySalesChart();
});
