const express = require('express');
const router = express.Router();
const Equipment = require('../models/Equipment');
const MaintenanceRecord = require('../models/MaintenanceRecord');
const { generateEquipmentQRCode, generateQRCodeBuffer } = require('../services/qr-service');
const { isMaintenanceOverdue, isMaintenanceDueWithin } = require('../services/maintenance-calculator');

// Get all equipment with optional filters
router.get('/', async (req, res) => {
    try {
        const { type, status, location, search } = req.query;
        let query = {};
        
        if (type) query.type = type;
        if (status) query.status = status;
        if (location) query.location = location;
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { equipmentId: { $regex: search, $options: 'i' } }
            ];
        }
        
        const equipment = await Equipment.find(query).sort({ createdAt: -1 });
        res.json(equipment);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get dashboard statistics
router.get('/stats', async (req, res) => {
    try {
        const totalCount = await Equipment.countDocuments();
        const operationalCount = await Equipment.countDocuments({ status: 'operational' });
        const maintenanceCount = await Equipment.countDocuments({ status: 'maintenance' });
        const brokenCount = await Equipment.countDocuments({ status: 'broken' });
        const offlineCount = await Equipment.countDocuments({ status: 'offline' });
        
        // Get equipment with next service dates
        const equipmentWithDates = await Equipment.find({ nextServiceDate: { $ne: null } });
        
        // Count overdue and due within 7 days
        let overdueCount = 0;
        let dueThisWeekCount = 0;
        
        equipmentWithDates.forEach(eq => {
            if (isMaintenanceOverdue(eq.nextServiceDate)) {
                overdueCount++;
            } else if (isMaintenanceDueWithin(eq.nextServiceDate, 7)) {
                dueThisWeekCount++;
            }
        });
        
        res.json({
            totalCount,
            operationalCount,
            maintenanceCount,
            brokenCount,
            offlineCount,
            overdueCount,
            dueThisWeekCount
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get equipment due for maintenance
router.get('/due-maintenance', async (req, res) => {
    try {
        const { days = 30 } = req.query;
        const equipment = await Equipment.find({ nextServiceDate: { $ne: null } });
        
        const dueEquipment = equipment.filter(eq => {
            return isMaintenanceDueWithin(eq.nextServiceDate, parseInt(days));
        });
        
        res.json(dueEquipment);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get overdue equipment
router.get('/overdue', async (req, res) => {
    try {
        const equipment = await Equipment.find({ nextServiceDate: { $ne: null } });
        
        const overdueEquipment = equipment.filter(eq => {
            return isMaintenanceOverdue(eq.nextServiceDate);
        });
        
        // Sort by most overdue first
        overdueEquipment.sort((a, b) => {
            return new Date(a.nextServiceDate) - new Date(b.nextServiceDate);
        });
        
        res.json(overdueEquipment);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get single equipment by ID
router.get('/:id', async (req, res) => {
    try {
        const equipment = await Equipment.findById(req.params.id);
        if (!equipment) {
            return res.status(404).json({ message: 'Equipment not found' });
        }
        res.json(equipment);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get equipment by equipmentId (for QR code scanning)
router.get('/qr/:equipmentId', async (req, res) => {
    try {
        const equipment = await Equipment.findOne({ equipmentId: req.params.equipmentId });
        if (!equipment) {
            return res.status(404).json({ message: 'Equipment not found' });
        }
        res.json(equipment);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Create new equipment
router.post('/', async (req, res) => {
    const equipment = new Equipment({
        name: req.body.name,
        type: req.body.type,
        brand: req.body.brand,
        modelNumber: req.body.modelNumber,
        serialNumber: req.body.serialNumber,
        location: req.body.location,
        status: req.body.status || 'operational',
        purchaseDate: req.body.purchaseDate,
        warrantyExpiry: req.body.warrantyExpiry,
        installationDate: req.body.installationDate,
        expectedLifespan: req.body.expectedLifespan,
        maintenanceFrequency: req.body.maintenanceFrequency || 90,
        lastServiceDate: req.body.lastServiceDate,
        operatingInstructions: req.body.operatingInstructions,
        safetyNotes: req.body.safetyNotes,
        purchaseCost: req.body.purchaseCost,
        supplierContact: req.body.supplierContact,
        assignedTechnician: req.body.assignedTechnician
    });

    try {
        const newEquipment = await equipment.save();
        
        // Generate QR code
        const baseUrl = process.env.QR_BASE_URL || `${req.protocol}://${req.get('host')}`;
        const qrCode = await generateEquipmentQRCode(newEquipment.equipmentId, baseUrl);
        newEquipment.qrCode = qrCode;
        await newEquipment.save();
        
        res.status(201).json(newEquipment);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Update equipment
router.put('/:id', async (req, res) => {
    try {
        const equipment = await Equipment.findById(req.params.id);
        if (!equipment) {
            return res.status(404).json({ message: 'Equipment not found' });
        }

        // Update fields
        const fieldsToUpdate = [
            'name', 'type', 'brand', 'modelNumber', 'serialNumber', 'location', 'status',
            'purchaseDate', 'warrantyExpiry', 'installationDate', 'expectedLifespan',
            'maintenanceFrequency', 'lastServiceDate', 'nextServiceDate', 'operatingInstructions',
            'safetyNotes', 'purchaseCost', 'supplierContact', 'assignedTechnician'
        ];
        
        fieldsToUpdate.forEach(field => {
            if (req.body[field] !== undefined) {
                equipment[field] = req.body[field];
            }
        });

        const updatedEquipment = await equipment.save();
        res.json(updatedEquipment);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Generate or regenerate QR code for equipment
router.post('/:id/generate-qr', async (req, res) => {
    try {
        const equipment = await Equipment.findById(req.params.id);
        if (!equipment) {
            return res.status(404).json({ message: 'Equipment not found' });
        }
        
        const baseUrl = process.env.QR_BASE_URL || `${req.protocol}://${req.get('host')}`;
        const qrCode = await generateEquipmentQRCode(equipment.equipmentId, baseUrl);
        equipment.qrCode = qrCode;
        await equipment.save();
        
        res.json({ qrCode: qrCode, equipmentId: equipment.equipmentId });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Download QR code as PNG
router.get('/:id/download-qr', async (req, res) => {
    try {
        const equipment = await Equipment.findById(req.params.id);
        if (!equipment) {
            return res.status(404).json({ message: 'Equipment not found' });
        }
        
        const baseUrl = process.env.QR_BASE_URL || `${req.protocol}://${req.get('host')}`;
        const url = `${baseUrl}/equipment-details.html?id=${equipment.equipmentId}`;
        const buffer = await generateQRCodeBuffer(url);
        
        res.set({
            'Content-Type': 'image/png',
            'Content-Disposition': `attachment; filename="QR_${equipment.equipmentId}_${equipment.name.replace(/\s/g, '_')}.png"`
        });
        
        res.send(buffer);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Delete equipment
router.delete('/:id', async (req, res) => {
    try {
        const equipment = await Equipment.findById(req.params.id);
        if (!equipment) {
            return res.status(404).json({ message: 'Equipment not found' });
        }
        
        // Also delete all maintenance records for this equipment
        await MaintenanceRecord.deleteMany({ equipmentId: req.params.id });
        
        await equipment.deleteOne();
        res.json({ message: 'Equipment and related records deleted' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
