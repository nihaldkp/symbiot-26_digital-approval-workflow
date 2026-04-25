const Notification = require('../models/Notification');

async function createNotification(recipientId, message, type = 'info', documentId = null) {
  try {
    await Notification.create({
      recipient: recipientId,
      message,
      type,
      documentId
    });
  } catch (err) {
    console.error('Notification creation failed:', err.message);
  }
}

module.exports = { createNotification };
