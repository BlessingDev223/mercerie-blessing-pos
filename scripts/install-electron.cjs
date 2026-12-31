const fs = require('fs');
const path = require('path');

const installer = path.join(__dirname, '..', 'node_modules', 'electron', 'install.js');
if (fs.existsSync(installer)) {
  require(installer);
}
