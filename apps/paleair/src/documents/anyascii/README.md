# PDF transliteration data

[any-ascii 0.3.3](https://www.npmjs.com/package/any-ascii/v/0.3.3), by Hunter WB, supplies the local character mappings under the [ISC license](LICENSE). The package tarball has SHA-256 `ee7ea57ac43df9a0886caaa5e677b34d2d682bae63edd83b002d50b28ac6871b`.

To reproduce `blocks.json`, unpack the npm tarball and run the following ES module beside its `package` directory. Only the nonempty, tab-separated strings are included. The PDF writer reads them locally and needs no installed packages.

```js
import block from './package/block.js';
import { writeFileSync } from 'node:fs';
const blocks = {};
for (let i = 0; i <= 0x10ff; i++) if (block(i)) blocks[i] = block(i);
writeFileSync('blocks.json', JSON.stringify(blocks, null, 2) + '\n');
```
