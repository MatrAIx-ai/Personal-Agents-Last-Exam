'use strict';
// Organization event logs. Types use Bitwarden's numeric codes and the English
// wording of the Event logs page (Admin Console inventory, section 12). Only
// organizations whose plan has event logs record anything, as the server does.
const {nextId} = require('./ids.cjs');
const {PLANS, myMember, confirmedIn} = require('./plans.cjs');

const TYPES = {
  1000:['User_LoggedIn', 'Logged in'], 1001:['User_ChangedPassword', 'Changed account password'],
  1002:['User_Updated2fa', 'Two-step login saved'], 1003:['User_Disabled2fa', 'Two-step login turned off'],
  1004:['User_Recovered2fa', 'Recovered account from two-step login.'], 1005:['User_FailedLogIn', 'Login attempt failed with incorrect password.'],
  1006:['User_FailedLogIn2fa', 'Login attempt failed with incorrect two-step login.'], 1007:['User_ClientExportedVault', 'Vault exported'],
  1100:['Cipher_Created', 'Created item $ID$.'], 1101:['Cipher_Updated', 'Edited item $ID$.'],
  1102:['Cipher_Deleted', 'Item $ID$ permanently deleted'], 1103:['Cipher_AttachmentCreated', 'Created attachment for item $ID$.'],
  1104:['Cipher_AttachmentDeleted', 'Deleted attachment for item $ID$.'], 1105:['Cipher_Shared', 'Moved item $ID$ to $ORGNAME$ vault.'],
  1106:['Cipher_UpdatedCollections', 'Edited shared folders for item $ID$.'], 1107:['Cipher_ClientViewed', 'Viewed item $ID$.'],
  1108:['Cipher_ClientToggledPasswordVisible', 'Viewed password for item $ID$.'],
  1109:['Cipher_ClientToggledHiddenFieldVisible', 'Viewed hidden field for item $ID$.'],
  1110:['Cipher_ClientToggledCardCodeVisible', 'Viewed security code for item $ID$.'],
  1111:['Cipher_ClientCopiedPassword', 'Copied password for item $ID$.'], 1112:['Cipher_ClientCopiedHiddenField', 'Copied hidden field for item $ID$.'],
  1113:['Cipher_ClientCopiedCardCode', 'Copied security code for item $ID$.'], 1114:['Cipher_ClientAutofilled', 'Auto-filled item $ID$.'],
  1115:['Cipher_SoftDeleted', 'Sent item $ID$ to trash.'], 1116:['Cipher_Restored', 'Item $ID$ restored'],
  1117:['Cipher_ClientToggledCardNumberVisible', 'Viewed Card Number for item $ID$.'],
  // The web vault has no wording for 1118, so its Event logs page shows an empty description.
  1118:['Cipher_ClientToggledTOTPSeedVisible', ''],
  1300:['Collection_Created', 'Created shared folder $ID$.'], 1301:['Collection_Updated', 'Edited shared folder $ID$.'],
  1302:['Collection_Deleted', 'Deleted shared folder $ID$.'],
  1400:['Group_Created', 'Created group $ID$.'], 1401:['Group_Updated', 'Edited group $ID$.'], 1402:['Group_Deleted', 'Deleted group $ID$.'],
  1500:['OrganizationUser_Invited', 'Invited user $ID$.'], 1501:['OrganizationUser_Confirmed', 'Confirmed user $ID$.'],
  1502:['OrganizationUser_Updated', 'Edited user $ID$.'], 1503:['OrganizationUser_Removed', 'Removed user $ID$.'],
  1504:['OrganizationUser_UpdatedGroups', 'Edited groups for user $ID$.'],
  1511:['OrganizationUser_Revoked', 'Revoked $ORGNAME$ vault access for $ID$.'],
  1512:['OrganizationUser_Restored', 'Restored $ORGNAME$ vault access for $ID$.'],
  1516:['OrganizationUser_Left', 'User $ID$ left $ORGNAME$ vault'],
  1520:['OrganizationUser_Revoked_TwoFactorNonCompliance', 'Revoked $ORGNAME$ vault access for $ID$ for non-compliance with the two-factor login policy.'],
  1521:['OrganizationUser_Revoked_SingleOrganizationNonCompliance', 'Revoked $ORGNAME$ vault access for $ID$ for non-compliance with the single organization membership policy.'],
  1528:['OrganizationUser_Reinvited', 'Resent invite to user $ID$.'],
  1600:['Organization_Updated', 'Edited $ORGNAME$ vault settings.'], 1601:['Organization_PurgedVault', 'Purged $ORGNAME$ vault.'],
  1602:['Organization_ClientExportedVault', 'Exported $ORGNAME$ vault.'],
  1610:['Organization_CollectionManagement_LimitCollectionCreationEnabled', 'Turned on Restrict shared folder creation setting $ID$.'],
  1611:['Organization_CollectionManagement_LimitCollectionCreationDisabled', 'Turned off Restrict shared folder creation setting $ID$.'],
  1612:['Organization_CollectionManagement_LimitCollectionDeletionEnabled', 'Turned on Restrict shared folder deletion setting $ID$.'],
  1613:['Organization_CollectionManagement_LimitCollectionDeletionDisabled', 'Turned off Restrict shared folder deletion setting $ID$.'],
  1614:['Organization_CollectionManagement_LimitItemDeletionEnabled', 'Turned on Restrict item deletion setting $ID$.'],
  1615:['Organization_CollectionManagement_LimitItemDeletionDisabled', 'Turned off Restrict item deletion setting $ID$.'],
  1616:['Organization_CollectionManagement_AllowAdminAccessToAllCollectionItemsEnabled', 'Turned on Allow owners and admins to manage all shared folders and items setting $ID$.'],
  1617:['Organization_CollectionManagement_AllowAdminAccessToAllCollectionItemsDisabled', 'Turned off Allow owners and admins to manage all shared folders and items setting $ID$.'],
  1700:['Policy_Updated', 'Modified policy $ID$.'],
  2500:['Send_Created_Text', 'Created text Send$SENDID$'], 2502:['Send_Created_Text_WithPasswordProtection', 'Created text Send$SENDID$ with password'],
  2503:['Send_Created_File', 'Created file Send$SENDID$'], 2505:['Send_Created_File_WithPasswordProtection', 'Created file Send$SENDID$ with password'],
  2506:['Send_Updated_Text', 'Edited text Send$SENDID$'], 2507:['Send_Updated_File', 'Edited file Send$SENDID$'],
  2508:['Send_Deleted_Text', 'Deleted text Send$SENDID$'], 2509:['Send_Deleted_File', 'Deleted file Send$SENDID$'],
  2510:['Send_Accessed_Text', 'Accessed text Send$SENDID$ created by $ID$'], 2511:['Send_Accessed_File', 'Accessed file Send$SENDID$ created by $ID$']
};
// The field that fills $ID$ for each range of types, as the web vault's event service picks it.
function subjectOf(type) {
  if (type >= 2510 || (type >= 1500 && type < 1600)) return 'member_id';
  if (type >= 1700 && type < 1800) return 'policy_type';
  if (type >= 1400 && type < 1500) return 'group_id';
  if (type >= 1300 && type < 1400) return 'collection_id';
  if (type >= 1609 && type <= 1617) return 'organization';
  return 'item_id';
}

// Client names as the Event logs page shows them; the Devices tab uses the other column.
const DEVICES = {
  web_chrome:['Web app - Chrome', 'Web vault - Chrome'], web_firefox:['Web app - Firefox', 'Web vault - Firefox'],
  web_safari:['Web app - Safari', 'Web vault - Safari'], web_edge:['Web app - Edge', 'Web vault - Edge'],
  extension_chrome:['Extension - Chrome', 'Extension - Chrome'], extension_firefox:['Extension - Firefox', 'Extension - Firefox'],
  mobile_ios:['Mobile - iOS', 'Mobile - iOS'], mobile_android:['Mobile - Android', 'Mobile - Android'],
  desktop_windows:['Desktop - Windows', 'Desktop - Windows'], desktop_macos:['Desktop - macOS', 'Desktop - macOS'],
  desktop_linux:['Desktop - Linux', 'Desktop - Linux'], cli_macos:['CLI - macOS', 'CLI - macOS'], cli_linux:['CLI - Linux', 'CLI - Linux']
};
const deviceName = type => DEVICES[type][0];
const clientName = type => DEVICES[type][1];

// Records one event in one organization. `fields` names the acting member and the subject.
function record(data, org, type, fields, at) {
  if (!PLANS[org.plan].events) return null;
  const event = {id:nextId(data, 'event'), type, at, acting_member_id:null, member_id:null, item_id:null, collection_id:null,
    group_id:null, policy_type:null, send_id:null, device_type:null, ip_address:null, ...fields};
  org.events.push(event);
  return event;
}
// Events the account holder causes from this session, which name the session's device.
function recordMine(data, org, type, subject, at) {
  const device = data.account.devices.find(d => d.id === data.session.device_id);
  return record(data, org, type, {acting_member_id:myMember(org).id, device_type:device.type, ip_address:device.ip_address, ...subject}, at);
}
// User events, such as a log in, appear in every organization the account holder is confirmed in.
function recordUser(data, type, at) {
  for (const org of data.organizations) if (confirmedIn(org)) recordMine(data, org, type, {member_id:myMember(org).id}, at);
}
// Item events go to the item's organization; personal items have no event log.
function recordItem(data, item, type, at) {
  if (item.organization_id === null) return null;
  return recordMine(data, data.organizations.find(o => o.id === item.organization_id), type, {item_id:item.id}, at);
}
// The description the Event logs page shows. The web vault cuts $ID$ to the first 8
// characters of a 36-character identifier, which stays unique; the App's IDs are short
// counters such as member-12, where a cut would merge two records, so they are shown whole.
function describe(event, org) {
  const [, text] = TYPES[event.type], field = subjectOf(event.type), subject = field === 'organization' ? org.id : event[field];
  return text.replace('$ID$', String(subject ?? '')).replace('$ORGNAME$', org.name)
    .replace('$SENDID$', event.send_id ? ' ' + event.send_id : '');
}
module.exports = {TYPES, DEVICES, deviceName, clientName, record, recordMine, recordUser, recordItem, describe};
