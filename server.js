require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const cors = require('cors');

// Import routes
const equipmentRoutes = require('./routes/equipment');
const maintenanceRoutes = require('./routes/maintenance');
const issuesRoutes = require('./routes/issues');
const equipmentIssuesRoutes = require('./routes/equipmentIssues');
const areasRoutes = require('./routes/areas');
const reportsRoutes = require('./routes/reports');
const notificationsRoutes = require('./routes/notifications');
const seedRoutes = require('./routes/seed');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/central_kitchen_maintenance';

// Connect to MongoDB
mongoose.connect(MONGODB_URI)
    .then(() => console.log('MongoDB connected successfully'))
    .catch(err => console.error('MongoDB connection error:', err));

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(__dirname));
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));

// Root route
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// API Routes
app.use('/api/equipment', equipmentRoutes);
app.use('/api/equipment-issues', equipmentIssuesRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/records', maintenanceRoutes); // Legacy support
app.use('/api/issues', issuesRoutes);
app.use('/api/areas', areasRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/seed', seedRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        timestamp: new Date().toISOString(),
        database: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({ 
        message: err.message || 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? err : {}
    });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Central Kitchen Maintenance Dashboard running on http://localhost:${PORT}`);
    console.log(`Network access: http://192.168.130.115:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`Database: ${MONGODB_URI}`);
});
