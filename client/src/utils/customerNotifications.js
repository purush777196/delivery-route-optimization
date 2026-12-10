export const NOTIFICATION_TEMPLATES = {
  en_route: {
    key: 'en_route',
    label: 'Out for Delivery',
    icon: '📦',
    template: `Hi {customerName}, your order is out for delivery! 📦\n\nStop: {stopLabel}\nDriver: {driverName}\nEstimated delivery window: {eta}\n\nTrack your delivery or contact us if you have questions.`,
  },
  arriving_soon: {
    key: 'arriving_soon',
    label: 'Arriving Soon',
    icon: '🚚',
    template: `Hi {customerName}, your driver {driverName} is approaching {stopLabel} and will arrive shortly! 🚚\n\nPlease be available to receive your delivery.`,
  },
  delivered: {
    key: 'delivered',
    label: 'Delivery Completed',
    icon: '✅',
    template: `Hi {customerName}, your delivery to {stopLabel} has been completed! ✅\n\nReceived by: {recipientName}\nDelivered at: {podTimestamp}\n\nThank you for choosing us!`,
  },
  failed: {
    key: 'failed',
    label: 'Delivery Attempt Failed',
    icon: '❌',
    template: `Hi {customerName}, we attempted to deliver your order to {stopLabel} but were unable to complete the delivery. ❌\n\nReason: {failureReason}\n\nPlease contact us to reschedule or arrange pickup. We apologize for the inconvenience.`,
  },
};

function sanitizePhone(phone) {
  if (!phone) return '';
  return phone.replace(/\D/g, '');
}

function interpolateTemplate(template, values) {
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    const value = values[key];
    return value !== undefined && value !== null && value !== '' ? String(value) : `{${key}}`;
  });
}

export function formatCustomerMessage(stop, options = {}) {
  const {
    driverName = 'Our Driver',
    eta = 'Soon',
    templateKey = 'en_route',
    podRecord = null,
  } = options;

  const template = NOTIFICATION_TEMPLATES[templateKey] || NOTIFICATION_TEMPLATES.en_route;
  const customerName = stop.customerName || stop.label || 'Customer';
  const stopLabel = stop.label || 'Your Location';

  const values = {
    customerName,
    stopLabel,
    driverName,
    eta,
    recipientName: podRecord?.recipientName || 'Customer',
    podTimestamp: podRecord?.updatedAt || 'Just now',
    failureReason: podRecord?.failureReason || 'Unknown',
  };

  return interpolateTemplate(template.template, values);
}

export function buildCustomerWhatsAppUrl(phone, message) {
  const cleanPhone = sanitizePhone(phone);
  if (!cleanPhone) return null;
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
}

export function buildCustomerSmsUrl(phone, message) {
  const cleanPhone = sanitizePhone(phone);
  if (!cleanPhone) return null;
  const encodedMessage = encodeURIComponent(message);
  return `sms:${cleanPhone}?body=${encodedMessage}`;
}

export function getRecommendedTemplate(podStatus) {
  switch (podStatus) {
    case 'in_transit':
      return 'en_route';
    case 'delivered':
      return 'delivered';
    case 'failed':
      return 'failed';
    default:
      return 'en_route';
  }
}