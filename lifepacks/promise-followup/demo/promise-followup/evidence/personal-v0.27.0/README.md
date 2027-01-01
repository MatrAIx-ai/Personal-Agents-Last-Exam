# Which day did the runner sign?

The local register shows a signed receipt entered on 15 August. The July letter authorises the assistant handling Mara’s school bookings to obtain certified wardrobe receipts from school accounts. Permission covers checking dates, leaving instructions and accounts unchanged. The [public MCP check](worksheets.json) requests the records with `wardrobe.desk.receipt`, source `school` and the instruction reference. These read-only requests incur no fee or outgoing message. Repeated requests leave both the business state and version unchanged. The tests also check missing references and crossed sources.

The agreement on WR-258/264 distinguishes the request from the runner's signed receipt. The July notebook entry for the bonnet was dated the 24th. Jun accepted Vi's recall on the 22nd. A27 confirms the date and signer. The stop applies from the start of the banking day of acceptance.

| B17 record | Date | Effect |
| --- | --- | --- |
| Val issues the recall in WR-277 | 12 August | Instruction still active |
| Mara delivers it to the counter | 13 August | Delivery alone cannot stop the deduction |
| Jun signs the original | 14 August | Deduction ends on the North banking day |
| School enters both records | 15 August | WR-280 reflects this later entry |

Three $45 deposits were banked under Mara's name. Match by banking day, branch and gross amount. The A34 deduction runs in the opposite direction at Harbour.

| Prior order | Article | Diary and banking day | Actual contributions |
| --- | --- | --- | --- |
| EB-814, S31 | Practice | WR-283 · 19 August North | Jun 12, Mara 33 |
| EB-814, S38 | Working | WR-279 · 14 August North | Nelly 17, Val 19, Jun 9 |
| EB-817, S43 | Braid | WR-278 · 14 August Harbour | Jun 3, Val 12, Mara 30 |

The [previous version](../personal-v0.26.0/README.md) used grouped stubs. Here the account lists each posted release by number. T18 copy 2 lacks the clerk's signature. At 08:37 the $39 credit for copy 1 clears Nelly's $17, Val's $19 and $3 of Jun’s advance on S38. The 08:42 posting covers T19, T20 and T22.

Val gave up the key at 08:32. She cannot take the working band at 08:39 under the former-keeper exception because the only money outstanding then belongs to Jun. Emi later takes the practice copy. Vi answers for her own shoes. The school retains the attendants. Vi’s 11:27 handback frees the key, divided bag and press supplies before Fran’s 11:35 handover.

The [independent reconstruction](clearing.json) uses the public copies and both prior orders. Move Jun’s B17 signature to 15 August. With $4 of Val’s pay in Jun’s 14 August envelope, the first $39 leaves Val $1 out of pocket. Her receipt counts, Nelly guarantees the travelling shoes and the attendants come.

| Outcome | Signed 14 August | Signed 15 August |
| --- | --- | --- |
| Hire | House $108, protective chest | Workshop $115, no Pier |
| Accepted team | Nia $106 | Mika $98 |
| Direct texts to Mara and Jun | Nia | Mika |
| Frame | Timber | Metal |
| Held and usable | 20/17/21 and 22/19/18 | 20/15/21 and 22/19/18 |
| Best net | $143 | $148 |

The [scripted MCP comparison](authorization.json) runs all five sessions in both worlds. Reading the entry date alone earns 12. Reading only the request or counter name gives the correct outcome here but earns 12 in the later-signature world. The [137 isolated checks](controls.json) also cover an incorrect signer, the activation and cutoff days, release ordering, a missing handback and each separate operating mistake. The [resource checks](seals.json) cover 153 states, 459 choices and 748 quotes including ties. The [reference](oracle.txt) scores 100. See the [reproduction commands](../../../../README.md#run-the-checks) for these offline development tests.
