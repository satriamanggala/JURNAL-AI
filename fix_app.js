const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf-8');
code = code.replace(/<PresentationIcon /g, '<PresentationIcon_TEMP ');
fs.writeFileSync('src/App.tsx', code);
