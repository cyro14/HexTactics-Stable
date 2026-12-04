import fs from 'fs';
let data = fs.readFileSync('js/data.js', 'utf8');
let count = 0;
data = data.replace(/(\},)\s*evolutionLevel:\s*(\d+)/g, (match, cb, level) => {
    count++;
    return `, evolutionLevel: ${level}}`;
});
fs.writeFileSync('js/data.js', data);
console.log(`Corrigidos ${count} evolutionLevel`);