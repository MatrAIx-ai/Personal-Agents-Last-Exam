'use strict';
// Sender-owned Mail notification construction. Delivery is a separate Messaging commit:
// publish notification.message through the router (channel.email, mail.receive_notification);
// a rejected/unknown delivery leaves the HarborHome write in place. No photo bytes travel on
// channel.email (content.asset_ids is empty by contract).
function notificationMessage(notification){return structuredClone(notification.message);}
module.exports={notificationMessage};
