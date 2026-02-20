const QRCode = require('qrcode');

/**
 * Generate QR code for equipment
 * @param {string} equipmentId - The unique equipment ID
 * @param {string} baseUrl - The base URL of the application
 * @returns {Promise<string>} - QR code data URL
 */
async function generateEquipmentQRCode(equipmentId, baseUrl) {
    try {
        const url = `${baseUrl}/equipment-details.html?id=${equipmentId}`;
        const qrCodeDataUrl = await QRCode.toDataURL(url, {
            errorCorrectionLevel: 'M',
            type: 'image/png',
            width: 300,
            margin: 1
        });
        return qrCodeDataUrl;
    } catch (error) {
        console.error('Error generating equipment QR code:', error);
        throw error;
    }
}

/**
 * Generate QR code for area
 * @param {string} areaId - The unique area ID
 * @param {string} baseUrl - The base URL of the application
 * @returns {Promise<string>} - QR code data URL
 */
async function generateAreaQRCode(areaId, baseUrl) {
    try {
        const url = `${baseUrl}/area-maintenance.html?area=${encodeURIComponent(areaId)}`;
        const qrCodeDataUrl = await QRCode.toDataURL(url, {
            errorCorrectionLevel: 'M',
            type: 'image/png',
            width: 300,
            margin: 1
        });
        return qrCodeDataUrl;
    } catch (error) {
        console.error('Error generating area QR code:', error);
        throw error;
    }
}

/**
 * Generate QR code as buffer for download
 * @param {string} url - The URL to encode
 * @returns {Promise<Buffer>} - QR code buffer
 */
async function generateQRCodeBuffer(url) {
    try {
        const buffer = await QRCode.toBuffer(url, {
            errorCorrectionLevel: 'M',
            type: 'png',
            width: 600,
            margin: 2
        });
        return buffer;
    } catch (error) {
        console.error('Error generating QR code buffer:', error);
        throw error;
    }
}

module.exports = {
    generateEquipmentQRCode,
    generateAreaQRCode,
    generateQRCodeBuffer
};
