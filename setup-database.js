const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'agent-db.json');

const initialDb = {
  users: {},
  projects: {},
  conversations: {}
};

fs.writeFileSync(dbPath, JSON.stringify(initialDb, null, 2));
console.log('Database created successfully at agent-db.json');
