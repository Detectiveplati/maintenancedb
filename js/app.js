// This file serves as the main JavaScript entry point for the maintenance dashboard.
// It initializes the application, sets up event listeners, and manages the overall functionality of the dashboard.

const API_BASE = 'http://localhost:3000/api';

// Store chart instances
let statusChart = null;
let typeChart = null;

document.addEventListener('DOMContentLoaded', () => {
    console.log('Maintenance Dashboard is ready.');

    // Initialize application
    initDashboard();

    // Set up event listeners
    setupEventListeners();
    
    // Load data every 30 seconds
    setInterval(() => {
        loadDashboardStats();
    }, 30000);
});

async function initDashboard() {
    await loadDashboardStats();
    await loadEquipmentList();
    await loadRecentRecords();
    await loadOpenIssues();
    await initializeCharts();
}

async function loadDashboardStats() {
    try {
        const response = await fetch(`${API_BASE}/reports/dashboard-stats`);
        const stats = await response.json();
        
        // Update stat cards
        document.getElementById('stat-total').textContent = stats.equipment.total;
        document.getElementById('stat-operational').textContent = stats.equipment.operational;
        document.getElementById('stat-maintenance').textContent = stats.equipment.underMaintenance;
        document.getElementById('stat-broken').textContent = stats.equipment.broken;
        document.getElementById('stat-overdue').textContent = stats.maintenance.overdue;
        document.getElementById('stat-issues').textContent = stats.issues.open;
        
        // Update equipment health overview
        const total = stats.equipment.total || 1; // Avoid division by zero
        const operational = stats.equipment.operational || 0;
        const faulty = (stats.equipment.underMaintenance || 0) + (stats.equipment.broken || 0);
        const healthScore = total > 0 ? Math.round((operational / total) * 100) : 0;
        
        document.getElementById('health-operational-count').textContent = operational;
        document.getElementById('health-faulty-count').textContent = faulty;
        document.getElementById('health-score').textContent = healthScore + '%';
        
        // Update progress bars
        const operationalPercent = total > 0 ? (operational / total) * 100 : 0;
        const faultyPercent = total > 0 ? (faulty / total) * 100 : 0;
        document.getElementById('health-operational-bar').style.width = operationalPercent + '%';
        document.getElementById('health-faulty-bar').style.width = faultyPercent + '%';
        
        // Color code health score
        const scoreElement = document.getElementById('health-score');
        if (healthScore >= 80) {
            scoreElement.style.color = '#27ae60'; // Green
        } else if (healthScore >= 60) {
            scoreElement.style.color = '#f39c12'; // Orange
        } else {
            scoreElement.style.color = '#e74c3c'; // Red
        }
        
        // Show alerts
        const alertsContainer = document.getElementById('alerts-container');
        alertsContainer.innerHTML = '';
        
        if (stats.issues.critical > 0) {
            alertsContainer.innerHTML += `
                <div class="critical-section">
                    <strong>🚨 CRITICAL:</strong> ${stats.issues.critical} critical issue(s) require immediate attention!
                </div>
            `;
        }
        
        if (stats.maintenance.overdue > 0) {
            alertsContainer.innerHTML += `
                <div class="alert-section">
                    <strong>⚠️ WARNING:</strong> ${stats.maintenance.overdue} equipment item(s) overdue for maintenance!
                </div>
            `;
        }
        
        if (stats.maintenance.dueThisWeek > 0) {
            alertsContainer.innerHTML += `
                <div class="alert-section">
                    <strong>📅 REMINDER:</strong> ${stats.maintenance.dueThisWeek} equipment item(s) need maintenance this week.
                </div>
            `;
        }
    } catch (error) {
        console.error('Error loading dashboard stats:', error);
    }
}

async function loadEquipmentList() {
    try {
        const response = await fetch(`${API_BASE}/equipment`);
        const equipment = await response.json();
        
        const listEl = document.getElementById('equipment-list');
        
        if (!equipment || equipment.length === 0) {
            listEl.innerHTML = `
                <p>No equipment found. <a href="api-test.html">Create sample data</a> to get started.</p>
            `;
            return;
        }
        
        listEl.innerHTML = equipment.map(item => `
            <div class="equipment-card">
                <h3>${escapeHtml(item.name)}</h3>
                <p><strong>Type:</strong> ${escapeHtml(item.type)}</p>
                <p><strong>Location:</strong> ${escapeHtml(item.location)}</p>
                <p><strong>Status:</strong> <span class="status-badge status-${item.status}">${escapeHtml(formatStatus(item.status))}</span></p>
                ${item.nextServiceDate ? `<p><strong>Next Service:</strong> ${new Date(item.nextServiceDate).toLocaleDateString()}</p>` : ''}
                <p><strong>Equipment ID:</strong> ${escapeHtml(item.equipmentId)}</p>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading equipment:', error);
        document.getElementById('equipment-list').innerHTML = '<p>Error loading equipment data.</p>';
    }
}

async function loadRecentRecords() {
    try {
        const response = await fetch(`${API_BASE}/maintenance?limit=5`);
        const records = await response.json();
        
        const listEl = document.getElementById('records-list');
        
        if (!records || records.length === 0) {
            listEl.innerHTML = '<p>No maintenance records found.</p>';
            return;
        }
        
        listEl.innerHTML = records.slice(0, 5).map(record => `
            <div class="record-card">
                <h4>${record.equipmentId ? escapeHtml(record.equipmentId.name) : 'Unknown Equipment'}</h4>
                <p><strong>Type:</strong> ${escapeHtml(record.maintenanceType)}</p>
                <p><strong>Date:</strong> ${new Date(record.date).toLocaleDateString()}</p>
                <p><strong>Performed by:</strong> ${escapeHtml(record.performedBy)}</p>
                <p><strong>Description:</strong> ${escapeHtml(record.activityDescription || record.activity || 'N/A')}</p>
                ${record.totalCost ? `<p><strong>Cost:</strong> $${record.totalCost.toFixed(2)}</p>` : ''}
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading maintenance records:', error);
        document.getElementById('records-list').innerHTML = '<p>Error loading maintenance records.</p>';
    }
}

async function loadOpenIssues() {
    try {
        const response = await fetch(`${API_BASE}/issues/open`);
        const issues = await response.json();
        
        const listEl = document.getElementById('issues-list');
        
        if (!issues || issues.length === 0) {
            listEl.innerHTML = '<p>No open issues. All clear! ✅</p>';
            return;
        }
        
        listEl.innerHTML = issues.map(issue => `
            <div class="issue-card priority-${issue.priority.toLowerCase()}">
                <h4>${escapeHtml(issue.title)}</h4>
                <p><strong>Area:</strong> ${escapeHtml(issue.area)}</p>
                <p><strong>Category:</strong> ${escapeHtml(issue.category)}</p>
                <p><strong>Priority:</strong> <span class="priority-badge priority-${issue.priority.toLowerCase()}">${escapeHtml(issue.priority)}</span></p>
                <p><strong>Status:</strong> ${escapeHtml(issue.status)}</p>
                <p><strong>Reported:</strong> ${new Date(issue.reportedDate).toLocaleDateString()}</p>
                <p>${escapeHtml(issue.description)}</p>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading issues:', error);
        document.getElementById('issues-list').innerHTML = '<p>Error loading issues.</p>';
    }
}

function setupEventListeners() {
    const addEquipmentButton = document.getElementById('add-equipment-btn');
    console.log('Add Equipment Button:', addEquipmentButton);
    if (addEquipmentButton) {
        console.log('Adding click event listener to Add Equipment button');
        addEquipmentButton.addEventListener('click', handleAddEquipment);
    } else {
        console.error('Add Equipment button not found!');
    }
    
    const logMaintenanceButton = document.getElementById('log-maintenance-btn');
    if (logMaintenanceButton) {
        logMaintenanceButton.addEventListener('click', () => {
            window.location.href = 'log-maintenance.html';
        });
    }
}

function handleAddEquipment() {
    console.log('handleAddEquipment called - redirecting to add-equipment.html');
    // Redirect to the add equipment page
    window.location.href = 'add-equipment.html';
}

function escapeHtml(value) {
    if (!value) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatStatus(status) {
    const statusMap = {
        'operational': 'Operational',
        'maintenance': 'Under Maintenance',
        'broken': 'Broken',
        'offline': 'Offline'
    };
    return statusMap[status] || status;
}

async function initializeCharts() {
    try {
        // Fetch equipment data
        const equipmentResponse = await fetch(`${API_BASE}/equipment`);
        const equipment = await equipmentResponse.json();
        
        if (!equipment || equipment.length === 0) {
            console.log('No equipment data available for charts');
            return;
        }

        // Process equipment data for charts
        const chartData = DashboardCharts.processEquipmentData(equipment);
        
        // Destroy existing charts if they exist
        if (statusChart) statusChart.destroy();
        if (typeChart) typeChart.destroy();
        
        // Create status pie chart
        statusChart = DashboardCharts.createStatusPieChart('statusChart', chartData.statusCounts);
        
        // Create type bar chart
        typeChart = DashboardCharts.createTypeBarChart('typeChart', chartData.typeCounts);
        
        console.log('Charts initialized successfully');
    } catch (error) {
        console.error('Error initializing charts:', error);
    }
}
