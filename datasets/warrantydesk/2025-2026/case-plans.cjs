'use strict';

// Haixiang Tang. Original account facts. All dates and device identities are fictional.
const profiles = {
  eli: {
    purchases: [
      ['eli-purchase-work','2025-01-01T08:36:42Z','HD7RQ6V3MX2','Harbor Quay 6 Pro',52900],
      ['eli-tablet-invoice','2025-04-19T17:07:39Z','HD6NX9AGT7Q','Harbor Slate 10',28950],
      ['eli-personal-invoice','2026-04-12T11:41:06Z','HD4UP8VKF2C','Harbor Quay Mini',37500]
    ],
    billing: {plan:'Harbor Protect Plus',card:'0643',day:6,hour:8,cents:1249,change:'2026-03',newCents:1399,device:'HD7RQ6V3MX2'},
    billingEvents: [
      ['2025-06-23T12:42:03Z','coverage-certificate','Certificate issued for Harbor Protect Plus. The service desk can look it up using card ending 0643.'],
      ['2025-12-17T14:19:17Z','billing-reminder','Your card ending 0643 expires next month. Update your payment details before the January renewal.'],
      ['2026-02-20T11:43:05Z','plan-notice','Harbor Protect Plus will renew at $13.99 beginning March 6.'],
      ['2026-06-15T15:22:07Z','coverage-certificate-copy','A replacement copy of your coverage certificate is ready. The device registration has not changed.'],
      ['2026-12-31T09:52:19Z','coverage-renewal','Harbor Protect Plus continues through Jan 6, 2027. Next payment $13.99 on card ending 0643.']
    ],
    cases: [
      {id:'eli-case-1',old:'HD7RQ6V3MX2',replacement:'HD27NBXH9S5',model:'Harbor Quay 6 Pro',fault:'USB port failed the power test',hold:24800,
       open:'2025-01-06T18:39:28Z',accept:'2025-01-07T07:58:54Z',ship:'2025-01-08T16:21:05Z',deliver:'2025-01-09T08:42:13Z',
       due:'2025-01-16T17:00:00Z',withdrawDue:'2025-01-24T20:00:00Z',
       slots:[['2025-01-13T09:00:00Z','2025-01-13T12:00:00Z',2],['2025-01-15T13:00:00Z','2025-01-15T16:30:00Z',3]],
       pickups:[['2025-01-10T13:14:11Z',0],['2025-01-13T14:12:38Z',1,'2025-01-15T14:39:05Z']],
       receive:'2025-01-18T16:21:30Z',release:'2025-01-20T11:47:02Z',close:'2025-01-20T16:33:44Z',
       checks:[
        ['independent_bank_login','replacement','2025-01-09T10:22:04Z','2025-01-09T14:24:19Z','success'],
        ['independent_work_login','replacement','2025-01-09T15:28:40Z','2025-01-09T17:54:12Z','old-device'],
        ['work_enrollment','replacement','2025-01-10T08:44:25Z','2025-01-10T12:12:30Z','refused'],
        ['work_enrollment','replacement','2025-01-11T09:36:10Z','2025-01-11T13:32:51Z','success'],
        ['independent_work_login','replacement','2025-01-11T14:09:37Z','2025-01-11T15:21:11Z','success'],
        ['erasure','old','2025-01-12T11:13:58Z','2025-01-12T16:48:43Z','success']
       ]},
      {id:'eli-case-2',old:'HD6NX9AGT7Q',replacement:'HD95VW4N6Q8',model:'Harbor Slate 10',fault:'display flickers when charging',hold:13750,
       open:'2025-10-06T13:51:44Z',accept:'2025-10-08T07:44:06Z',withdraw:'2025-10-08T18:17:52Z',
       due:'2025-10-24T15:00:00Z',withdrawDue:'2025-10-29T17:00:00Z',
       release:'2025-10-10T14:29:17Z',close:'2025-10-11T08:36:57Z'},
      {id:'eli-cosmetic-quote',old:'HD27NBXH9S5',eligible:false,fault:'frame mark only; ports, battery and touchscreen passed',
       open:'2026-02-19T11:13:29Z'},
      {id:'eli-case-3',old:'HD4UP8VKF2C',replacement:'HD6LQB4M25D',model:'Harbor Quay Mini',fault:'rear camera did not focus in diagnostics',hold:32900,
       open:'2026-08-05T17:58:00Z',accept:'2026-08-06T10:37:22Z',ship:'2026-08-07T19:10:16Z',
       withdraw:'2026-08-08T08:23:41Z',deliver:'2026-08-09T14:52:15Z',
       due:'2026-08-25T18:00:00Z',withdrawDue:'2026-08-22T18:00:00Z',
       slots:[['2026-08-13T10:00:00Z','2026-08-13T13:00:00Z',3],['2026-08-17T14:00:00Z','2026-08-17T18:00:00Z',1]],
       pickups:[['2026-08-10T15:41:19Z',0,'2026-08-13T11:28:44Z']],
       checks:[['erasure','replacement','2026-08-11T15:48:06Z','2026-08-12T09:33:27Z','success']],
       receive:'2026-08-15T14:57:07Z',release:'2026-08-17T16:36:33Z',close:'2026-08-19T08:14:16Z'}
    ]
  },
  maya: {
    purchases: [
      ['maya-purchase-work','2025-01-01T14:23:18Z','HD8KM42VNZ4','Harbor Quay SE',41699],
      ['maya-tablet-invoice','2025-04-21T19:45:32Z','HD2T6ZW9KA5','Harbor Slate Air',53800],
      ['maya-personal-invoice','2026-04-22T08:17:55Z','HD7AF8NTD40','Harbor Quay 7',64875],
      ['maya-reader-invoice','2026-07-24T16:09:17Z','HD6C3LWT002','Harbor Paper 8',19400]
    ],
    billing: {plan:'Harbor Complete',card:'7118',day:14,hour:11,cents:1075,change:'2026-10',newCents:1199,device:'HD8KM42VNZ4',transfer:['2026-05','HD7AF8NTD40']},
    billingEvents: [
      ['2025-05-13T16:55:01Z','billing-declined','The bank did not approve the renewal charge on card ending 7118. Another attempt is scheduled for May 14.'],
      ['2025-05-14T11:23:48Z','billing-retry','Payment retried and approved. Harbor Complete coverage continued without interruption.'],
      ['2026-02-23T15:26:42Z','coverage-certificate','Your certificate now shows the updated service address. Card ending 7118 is unchanged.'],
      ['2026-09-30T08:40:13Z','plan-change','Harbor Complete will renew at $11.99 on Oct 14.'],
      ['2026-12-31T17:44:10Z','coverage-renewal','Harbor Complete is paid through Jan 14, 2027. Your replacement case is still in transit.']
    ],
    cases: [
      {id:'maya-case-1',old:'HD8KM42VNZ4',replacement:'HD7P5ZDQ33E',model:'Harbor Quay SE',fault:'speaker cuts out on long calls',hold:18500,
       open:'2025-01-16T16:10:25Z',accept:'2025-01-17T11:29:12Z',withdraw:'2025-01-20T09:18:53Z',
       due:'2025-02-07T19:00:00Z',withdrawDue:'2025-02-10T19:00:00Z',
       slots:[['2025-01-27T09:00:00Z','2025-01-27T12:30:00Z',2]],
       release:'2025-01-21T15:12:09Z',close:'2025-01-22T09:17:06Z'},
      {id:'maya-case-2',old:'HD2T6ZW9KA5',replacement:'HD3XCHN8SA1',model:'Harbor Slate Air',fault:'touchscreen controls drop taps along the top edge',hold:28600,
       open:'2025-11-06T13:49:08Z',accept:'2025-11-07T08:26:43Z',ship:'2025-11-09T17:38:22Z',
       withdraw:'2025-11-10T07:12:44Z',deliver:'2025-11-11T07:59:19Z',
       due:'2025-11-26T18:00:00Z',withdrawDue:'2025-11-21T18:00:00Z',
       slots:[['2025-11-17T08:30:00Z','2025-11-17T12:30:00Z',4]],
       pickups:[['2025-11-12T14:11:09Z',0,'2025-11-17T10:08:51Z']],
       checks:[['erasure','replacement','2025-11-14T09:04:13Z','2025-11-15T11:42:51Z','success']],
       receive:'2025-11-19T16:08:33Z',release:'2025-11-20T14:54:05Z',close:'2025-11-24T08:08:39Z'},
      {id:'maya-reader-assessment',old:'HD6C3LWT002',eligible:false,fault:'dark spot in the case finish; panel test passed',open:'2026-08-04T19:02:56Z'},
      {id:'maya-case-3',old:'HD7AF8NTD40',replacement:'HD29RDGD6B5',model:'Harbor Quay 7',fault:'intermittent power loss during diagnostics',hold:31550,
       open:'2026-09-07T16:22:17Z',accept:'2026-09-08T12:50:01Z',ship:'2026-09-09T10:11:38Z',deliver:'2026-09-10T16:23:49Z',
       due:'2026-09-29T20:00:00Z',withdrawDue:'2026-10-02T20:00:00Z',
       slots:[['2026-09-15T12:00:00Z','2026-09-15T15:00:00Z',2],['2026-09-17T09:30:00Z','2026-09-17T12:30:00Z',1]],
       pickups:[['2026-09-12T17:37:51Z',0,'2026-09-15T13:50:42Z']],
       checks:[
        ['independent_bank_login','replacement','2026-09-11T11:47:04Z','2026-09-11T14:17:59Z','success'],
        ['erasure','old','2026-09-12T18:08:17Z','2026-09-14T15:43:55Z','success']
       ],
       receive:'2026-09-17T15:58:03Z',release:'2026-09-19T16:04:54Z',close:'2026-09-20T11:23:06Z'},
      {id:'maya-year-end-work',old:'HD8KM42VNZ4',replacement:'HD5NW7LKB88',model:'Harbor Quay SE',fault:'the speaker issue recurred',hold:27300,
       open:'2026-12-27T13:11:42Z',accept:'2026-12-28T17:26:18Z',ship:'2026-12-30T10:08:37Z',
       due:'2027-01-19T18:00:00Z',withdrawDue:'2027-01-22T18:00:00Z',
       slots:[['2027-01-12T10:30:00Z','2027-01-12T14:30:00Z',2]]}
    ]
  },
  ren: {
    purchases: [
      ['ren-purchase-work','2025-01-01T09:11:16Z','HD4D9YR85QK','Harbor Quay Work',67550],
      ['ren-tablet-invoice','2025-04-29T09:35:22Z','HD8G6SQNR76','Harbor Slate 12',62700],
      ['ren-personal-invoice','2026-05-01T12:57:33Z','HD3P5TCVZ87','Harbor Quay Go',31200]
    ],
    billing: {plan:'Harbor Essentials',card:'2087',day:20,hour:9,cents:720,change:'2026-07',newCents:825,device:'HD4D9YR85QK',transfer:['2025-05','HD8G6SQNR76']},
    billingEvents: [
      ['2025-03-20T08:17:03Z','coverage-certificate','Harbor Essentials certificate. The plan renews monthly on card ending 2087.'],
      ['2025-08-02T14:46:33Z','plan-review','The finish on your case is outside the repair plan. The active Essentials term is unchanged.'],
      ['2026-01-09T10:25:40Z','coverage-transfer','Harbor Essentials transferred to the Slate replacement after the original was received on Dec 21.'],
      ['2026-06-29T18:22:10Z','plan-notice','Your new monthly Harbor Essentials amount will be $8.25 from Jul 20.'],
      ['2026-12-31T20:35:33Z','coverage-term','Harbor Essentials is current through Jan 20, 2027. No renewal step is required today.']
    ],
    cases: [
      {id:'ren-case-1',old:'HD4D9YR85QK',replacement:'HD4EZN8H8WM',model:'Harbor Quay Work',fault:'display went blank after standby',hold:35600,
       open:'2025-01-12T08:42:47Z',accept:'2025-01-12T16:11:20Z',ship:'2025-01-13T15:32:59Z',
       withdraw:'2025-01-13T20:43:07Z',deliver:'2025-01-14T13:35:02Z',
       due:'2025-02-01T18:00:00Z',withdrawDue:'2025-01-19T17:30:00Z',
       slots:[['2025-01-18T10:00:00Z','2025-01-18T15:00:00Z',5]],
       pickups:[['2025-01-15T10:16:08Z',0,'2025-01-18T12:19:17Z']],
       checks:[['erasure','replacement','2025-01-16T17:05:01Z','2025-01-17T10:37:28Z','success']],
       receive:'2025-01-20T10:17:47Z',release:'2025-01-22T09:37:24Z',close:'2025-01-23T08:41:19Z'},
      {id:'ren-case-2',old:'HD8G6SQNR76',replacement:'HD1NZ6L4CX2',model:'Harbor Slate 12',fault:'battery shuts down while the gauge is above ten percent',hold:22100,
       open:'2025-12-08T14:18:42Z',accept:'2025-12-09T09:31:27Z',ship:'2025-12-11T07:20:09Z',deliver:'2025-12-13T16:46:55Z',
       due:'2025-12-26T18:00:00Z',withdrawDue:'2025-12-30T18:00:00Z',
       slots:[['2025-12-17T11:30:00Z','2025-12-17T15:30:00Z',2],['2025-12-19T13:30:00Z','2025-12-19T16:30:00Z',4]],
       pickups:[['2025-12-14T12:36:12Z',0],['2025-12-18T10:29:15Z',1,'2025-12-19T14:35:21Z']],
       checks:[['erasure','old','2025-12-15T12:35:45Z','2025-12-16T17:18:55Z','success']],
       receive:'2025-12-21T17:15:39Z',release:'2025-12-22T13:03:04Z',close:'2025-12-24T10:17:53Z'},
      {id:'ren-case-3',old:'HD3P5TCVZ87',replacement:'HD8KJ2DL778',model:'Harbor Quay Go',fault:'charging cable has an intermittent connection',hold:9800,
       open:'2026-10-09T18:07:29Z',accept:'2026-10-11T07:42:13Z',withdraw:'2026-10-12T16:18:39Z',
       due:'2026-10-29T19:00:00Z',withdrawDue:'2026-11-01T19:00:00Z',
       release:'2026-10-14T17:05:26Z',close:'2026-10-16T11:12:14Z'},
      {id:'ren-year-end-tablet',old:'HD1NZ6L4CX2',replacement:'HD9QF2A8V5W',model:'Harbor Slate 12',fault:'power button fails to wake the screen',hold:19500,
       open:'2026-12-28T14:07:19Z',due:'2027-01-21T18:00:00Z',withdrawDue:'2027-01-28T18:00:00Z',
       slots:[['2027-01-13T13:30:00Z','2027-01-13T17:30:00Z',3]]}
    ]
  }
};
module.exports = profiles;
