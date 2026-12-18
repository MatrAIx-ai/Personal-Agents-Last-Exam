'use strict';
const common=require('./src/common.cjs');
module.exports={...require('./src/model.cjs'),...require('./src/operations.cjs'),...require('./src/events.cjs'),
 notificationMessage:n=>structuredClone(n.message),
 // Infra publisher drain path for the notification outbox (see common.cjs).
 pendingNotifications:common.pendingNotifications,
 recordDelivery:common.recordDelivery,
 publishNotifications:common.publishNotifications};
