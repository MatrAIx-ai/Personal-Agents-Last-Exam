'use strict';
// Rental fleet types: [code, name, photo id, Commons query, 4-hour, day, week, late fee per hour, deposit (cents), specs, unit numbers by store]
module.exports=[
['SND','Drum floor sander','floorsander','floor sanding machine',4500,7200,28800,1800,15000,{'Drum width':'8 in','Power':'120 V','Weight':'115 lb'},{'S-01':['01'],'S-03':['02','03'],'S-07':['07'],'S-09':['09']}],
['OFS','Orbital floor sander','orbitalsander','floor polishing machine orbital',3900,5900,23600,1500,10000,{'Pad':'12 x 18 in','Power':'120 V','Weight':'97 lb'},{'S-01':['01'],'S-03':['03'],'S-07':['07'],'S-09':['09']}],
['TIL','Rear-tine tiller','tiller','rotary tiller garden cultivator',6400,8900,35600,2200,15000,{'Tilling width':'20 in','Engine':'208 cc','Weight':'205 lb'},{'S-01':['01'],'S-03':['05'],'S-07':['07','08'],'S-09':['09']}],
['TRK','Pickup truck, 8 ft bed','truck','pickup truck',5900,12900,77400,2900,10000,{'Bed':'8 ft','Payload':'3,000 lb','Included miles':'Unlimited'},{'S-01':['01'],'S-03':['03','04'],'S-07':['07'],'S-09':['09']}],
['VAN','Cargo van','van','cargo van white',6900,13900,83400,2900,10000,{'Cargo space':'245 cu ft','Payload':'3,880 lb'},{'S-03':['03'],'S-07':['07']}],
['CPT','Carpet cleaner, upright','carpetcleaner','carpet cleaning machine',2900,3900,15600,1000,5000,{'Tank':'2.5 gal','Weight':'35 lb'},{'S-01':['01'],'S-03':['03'],'S-07':['07'],'S-09':['09']}],
['PWS','Pressure washer, 3,000 psi','pressurewasher','pressure washer',5400,7700,30800,1900,10000,{'Pressure':'3,000 psi','Flow':'2.8 gpm'},{'S-03':['03'],'S-09':['09']}],
['AER','Lawn aerator','aerator','lawn aerator',6300,9000,36000,2200,15000,{'Coring width':'19 in','Weight':'240 lb'},{'S-01':['01'],'S-07':['07']}],
['HMR','Demolition hammer, 35 lb','demohammer','jackhammer demolition hammer electric',4900,7000,28000,1700,15000,{'Impact':'46 ft-lb','Power':'120 V'},{'S-01':['01'],'S-03':['03'],'S-07':['07']}],
['TSW','Wet tile saw, 10 in','tilesaw','tile saw wet',4200,6000,24000,1500,10000,{'Blade':'10 in','Cut length':'24 in'},{'S-03':['03'],'S-07':['07'],'S-09':['09']}],
['LDR','Extension ladder, 28 ft','extladder','extension ladder',2600,3700,14800,900,5000,{'Height':'28 ft','Load rating':'300 lb'},{'S-01':['01'],'S-03':['03'],'S-09':['09']}],
['GEN','Portable generator, 6,500 W','generator','portable generator',5900,8400,33600,2100,20000,{'Output':'6,500 W','Fuel':'Gasoline'},{'S-03':['03'],'S-07':['07'],'S-09':['09']}]
];
