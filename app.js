/* ============================================
   SalesPulse — Live Dashboard Logic
   Fetches Google Sheets data and renders charts
   Auto refreshes every 30 seconds
   ============================================ */

const SHEET_ID = '1kdK-CLl5gZa0iUtTprHstVuSVtm_ncGbb454bkyM0wk';
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv`;
const REFRESH_INTERVAL = 30_000; // 30 seconds

let allData = [];
let refreshTimer = null;

// ============ Init ============
document.addEventListener('DOMContentLoaded', () => {
    fetchData();
    startAutoRefresh();

    document.getElementById('refreshBtn').addEventListener('click', () => {
        const btn = document.getElementById('refreshBtn');
        btn.classList.add('spinning');
        fetchData().finally(() => setTimeout(() => btn.classList.remove('spinning'), 800));
    });

    document.getElementById('searchInput').addEventListener('input', renderTable);
    document.getElementById('categoryFilter').addEventListener('change', renderTable);
});

// ============ Auto Refresh ============
function startAutoRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(fetchData, REFRESH_INTERVAL);
}

// ============ Fetch Data ============
async function fetchData() {
    try {
        const response = await fetch(SHEET_URL + '&_t=' + Date.now());
        const csvText = await response.text();
        const parsed = parseCSV(csvText);

        if (parsed.length > 0) {
            allData = parsed;
            updateDashboard();
            updateStatus(true);
        }
    } catch (error) {
        console.error('Error fetching data:', error);
        updateStatus(false);
    }
}

// ============ CSV Parser ============
function parseCSV(csv) {
    const lines = csv.split('\n');
    const headers = parseCSVLine(lines[0]);
    const data = [];

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const values = parseCSVLine(line);
        if (values.length < 7) continue;

        data.push({
            date: values[0] || '',
            product: values[1] || '',
            category: (values[2] || '').toLowerCase().trim(),
            quantity: parseInt(values[3]) || 0,
            price: parseFloat(values[4]) || 0,
            total: parseFloat(values[5]) || 0,
            customer: values[6] || '',
            mobile: values[7] || '',
            dob: values[8] || ''
        });
    }

    return data;
}

function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current.trim());
    return result;
}

// ============ Update Status ============
function updateStatus(success) {
    const indicator = document.getElementById('liveIndicator');
    const updated = document.getElementById('lastUpdated');

    if (success) {
        indicator.classList.remove('error');
        const now = new Date();
        const time = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        updated.querySelector('span').textContent = `Updated ${time}`;
    } else {
        indicator.classList.add('error');
        updated.querySelector('span').textContent = 'Connection error';
    }
}

// ============ Update Dashboard ============
function updateDashboard() {
    updateKPIs();
    renderDonutChart();
    renderBarChart();
    renderTopProducts();
    renderTable();
}

// ============ KPIs ============
function updateKPIs() {
    const totalRevenue = allData.reduce((sum, d) => sum + d.total, 0);
    const totalOrders = allData.length;
    const totalUnits = allData.reduce((sum, d) => sum + d.quantity, 0);
    const uniqueCustomers = new Set(allData.map(d => d.customer.toLowerCase().trim())).size;

    animateValue('totalRevenue', formatCurrency(totalRevenue));
    animateValue('totalOrders', totalOrders.toLocaleString('en-IN'));
    animateValue('totalUnits', totalUnits.toLocaleString('en-IN'));
    animateValue('totalCustomers', uniqueCustomers.toLocaleString('en-IN'));

    // Sub labels
    document.getElementById('revenueSub').textContent = `From ${totalOrders} transactions`;
    document.getElementById('ordersSub').textContent = `${allData.filter(d => d.category === 'phones').length} phones sold`;
    document.getElementById('unitsSub').textContent = `Across ${new Set(allData.map(d => d.product)).size} products`;
    document.getElementById('customersSub').textContent = `Unique buyers`;
}

function animateValue(id, newValue) {
    const el = document.getElementById(id);
    if (el.textContent !== newValue) {
        el.textContent = newValue;
        el.classList.add('updated');
        setTimeout(() => el.classList.remove('updated'), 600);
    }
}

function formatCurrency(amount) {
    if (amount >= 10000000) return '₹' + (amount / 10000000).toFixed(2) + ' Cr';
    if (amount >= 100000) return '₹' + (amount / 100000).toFixed(2) + ' L';
    if (amount >= 1000) return '₹' + (amount / 1000).toFixed(1) + 'K';
    return '₹' + amount.toLocaleString('en-IN');
}

function formatCurrencyFull(amount) {
    return '₹' + amount.toLocaleString('en-IN');
}

// ============ Donut Chart (SVG) ============
function renderDonutChart() {
    const container = document.getElementById('donutChart');
    const legendContainer = document.getElementById('donutLegend');

    const categoryMap = {};
    allData.forEach(d => {
        if (!categoryMap[d.category]) categoryMap[d.category] = 0;
        categoryMap[d.category] += d.total;
    });

    const categories = Object.entries(categoryMap).sort((a, b) => b[1] - a[1]);
    const total = categories.reduce((sum, [, v]) => sum + v, 0);

    const colors = {
        phones: '#6366f1',
        accessories: '#a855f7',
        service: '#22d3ee'
    };

    const defaultColors = ['#6366f1', '#a855f7', '#22d3ee', '#34d399', '#f59e0b', '#f43f5e'];

    const size = 160;
    const cx = size / 2, cy = size / 2;
    const radius = 55;
    const innerRadius = 35;

    let paths = '';
    let startAngle = -90;

    categories.forEach(([cat, value], i) => {
        const percentage = value / total;
        const angle = percentage * 360;
        const endAngle = startAngle + angle;
        const color = colors[cat] || defaultColors[i % defaultColors.length];

        const startRad = (startAngle * Math.PI) / 180;
        const endRad = (endAngle * Math.PI) / 180;

        const x1Out = cx + radius * Math.cos(startRad);
        const y1Out = cy + radius * Math.sin(startRad);
        const x2Out = cx + radius * Math.cos(endRad);
        const y2Out = cy + radius * Math.sin(endRad);

        const x1In = cx + innerRadius * Math.cos(endRad);
        const y1In = cy + innerRadius * Math.sin(endRad);
        const x2In = cx + innerRadius * Math.cos(startRad);
        const y2In = cy + innerRadius * Math.sin(startRad);

        const largeArc = angle > 180 ? 1 : 0;

        const d = [
            `M ${x1Out} ${y1Out}`,
            `A ${radius} ${radius} 0 ${largeArc} 1 ${x2Out} ${y2Out}`,
            `L ${x1In} ${y1In}`,
            `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x2In} ${y2In}`,
            'Z'
        ].join(' ');

        paths += `<path d="${d}" fill="${color}" opacity="0.85" style="transition:all 0.3s">
            <title>${cat}: ${formatCurrencyFull(value)} (${(percentage * 100).toFixed(1)}%)</title>
        </path>`;

        startAngle = endAngle;
    });

    container.innerHTML = `
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
            ${paths}
            <text x="${cx}" y="${cy - 6}" text-anchor="middle" fill="#f0f0ff" font-size="14" font-weight="800" font-family="Inter">
                ${formatCurrency(total)}
            </text>
            <text x="${cx}" y="${cy + 10}" text-anchor="middle" fill="#5a5a7a" font-size="8" font-weight="600" font-family="Inter">
                TOTAL
            </text>
        </svg>
    `;

    // Legend
    legendContainer.innerHTML = categories.map(([cat, value], i) => {
        const color = colors[cat] || defaultColors[i % defaultColors.length];
        const pct = ((value / total) * 100).toFixed(1);
        const emoji = cat === 'phones' ? '📱' : cat === 'accessories' ? '🎧' : '🔧';
        return `
            <div class="legend-item">
                <div class="legend-left">
                    <div class="legend-dot" style="background:${color}"></div>
                    <span class="legend-name">${emoji} ${cat}</span>
                </div>
                <span class="legend-value">${pct}%</span>
            </div>
        `;
    }).join('');
}

// ============ Bar Chart ============
function renderBarChart() {
    const container = document.getElementById('barChart');

    const dailyMap = {};
    allData.forEach(d => {
        if (!dailyMap[d.date]) dailyMap[d.date] = 0;
        dailyMap[d.date] += d.total;
    });

    const entries = Object.entries(dailyMap).sort((a, b) => {
        return new Date(a[0]) - new Date(b[0]);
    });

    if (entries.length === 0) {
        container.innerHTML = '<div class="no-data"><p>No data available</p></div>';
        return;
    }

    const maxVal = Math.max(...entries.map(([, v]) => v));

    container.innerHTML = entries.map(([date, value]) => {
        const heightPct = Math.max((value / maxVal) * 100, 2);
        const shortDate = formatShortDate(date);
        return `
            <div class="bar-group">
                <div class="bar-wrapper">
                    <div class="bar" style="height:${heightPct}%" data-value="${formatCurrency(value)}"></div>
                </div>
                <span class="bar-label">${shortDate}</span>
            </div>
        `;
    }).join('');
}

function formatShortDate(dateStr) {
    try {
        const parts = dateStr.split('/');
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return months[parseInt(parts[0]) - 1] + ' ' + parseInt(parts[1]);
    } catch {
        return dateStr;
    }
}

// ============ Top Products ============
function renderTopProducts() {
    const container = document.getElementById('topProducts');

    const productMap = {};
    allData.forEach(d => {
        if (!productMap[d.product]) {
            productMap[d.product] = { total: 0, category: d.category };
        }
        productMap[d.product].total += d.total;
    });

    const sorted = Object.entries(productMap)
        .sort((a, b) => b[1].total - a[1].total)
        .slice(0, 5);

    container.innerHTML = sorted.map(([name, data], i) => {
        const rankClass = i < 3 ? `rank-${i + 1}` : 'rank-other';
        return `
            <div class="product-item">
                <div class="product-rank ${rankClass}">${i + 1}</div>
                <div class="product-info">
                    <div class="product-name" title="${name}">${name}</div>
                    <div class="product-category">${data.category}</div>
                </div>
                <div class="product-amount">${formatCurrency(data.total)}</div>
            </div>
        `;
    }).join('');
}

// ============ Table ============
function renderTable() {
    const tbody = document.getElementById('tableBody');
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const categoryFilter = document.getElementById('categoryFilter').value;

    let filtered = [...allData];

    if (categoryFilter !== 'all') {
        filtered = filtered.filter(d => d.category === categoryFilter);
    }

    if (searchTerm) {
        filtered = filtered.filter(d =>
            d.product.toLowerCase().includes(searchTerm) ||
            d.customer.toLowerCase().includes(searchTerm) ||
            d.category.toLowerCase().includes(searchTerm) ||
            d.date.includes(searchTerm)
        );
    }

    // Sort by date descending
    filtered.sort((a, b) => {
        const da = parseDate(a.date);
        const db = parseDate(b.date);
        return db - da;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align:center;padding:40px 20px;color:var(--text-muted);">
                    No matching transactions found
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map((d, i) => {
        const emoji = d.category === 'phones' ? '📱' : d.category === 'accessories' ? '🎧' : '🔧';
        return `
            <tr style="animation-delay:${i * 0.03}s">
                <td>${d.date}</td>
                <td class="td-customer">${d.product}</td>
                <td><span class="category-badge ${d.category}">${emoji} ${d.category}</span></td>
                <td>${d.quantity}</td>
                <td>${formatCurrencyFull(d.price)}</td>
                <td class="td-amount">${formatCurrencyFull(d.total)}</td>
                <td class="td-customer">${d.customer}</td>
                <td>${d.mobile}</td>
            </tr>
        `;
    }).join('');
}

function parseDate(dateStr) {
    try {
        const parts = dateStr.split('/');
        return new Date(parts[2], parts[0] - 1, parts[1]);
    } catch {
        return new Date(0);
    }
}
