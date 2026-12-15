# libheif-js

This folder holds a third-party library that opens HEIC photos in browsers that cannot open them by themselves. It is not covered by the Hobby Bingo coding standards.

- **Package:** [libheif-js](https://www.npmjs.com/package/libheif-js) 1.23.7, a build of [libheif](https://github.com/strukturag/libheif) for browsers
- **Licence:** LGPL-3.0, in `LICENSE`
- **File:** `libheif.js` is the package's `libheif-wasm/libheif-bundle.mjs`. It has been renamed but not changed, so it can be swapped for another build of the library.
- **SHA-256:** `14edb3c35672a4d535e53ec0335863d83f206fe7ed32ce10fdd73c397ab5fec0`

Only `../heic-reader.js` loads it, and only when a HEIC photo needs it. Do not edit it. Updating it needs maintainer approval, and means replacing both files and the details above.
