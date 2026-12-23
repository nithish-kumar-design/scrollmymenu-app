// Step 3 of the build: give the store app the menu page that was just built, so the two never drift apart.
const fs = require('fs');
const path = require('path');
const from = path.join(__dirname, '..', '3_Latest_Build_Ready_To_Publish', 'index.html');
const to = path.join(__dirname, '..', '5_Owner_Web_App', 'public', 'diner-template.html');
fs.copyFileSync(from, to);
console.log('copied to the store app. Restart it to see the change.');
