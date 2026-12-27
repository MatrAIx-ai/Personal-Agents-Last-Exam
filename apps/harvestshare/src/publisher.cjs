'use strict';
// Sender-owned Mail notification construction. Delivery is a separate Messaging
// commit: publish notification.message through the router (channel.email,
// mail.receive_notification). A rejected, denied or unknown delivery leaves the
// HarvestShare business write in place and the notice pending for retry; the
// business transition is never re-applied to resend.
function notificationMessage(notification){return structuredClone(notification.message);}
module.exports={notificationMessage};
