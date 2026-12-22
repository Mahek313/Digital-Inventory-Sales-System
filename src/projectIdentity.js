const path = require('node:path');
const { createHash } = require('node:crypto');
const projectId = createHash('sha256').update(path.resolve(__dirname, '..').toLowerCase()).digest('hex').slice(0, 24);
module.exports = { projectId };
if (require.main === module) console.log(projectId);
