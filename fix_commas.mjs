import fs from 'fs';
let data = fs.readFileSync('js/data.js', 'utf8');

// Adicionar vírgula entre objetos quando evolutionLevel fecha o objeto
// Padrão: evolutionLevel: N}\n    { → evolutionLevel: N},\n    {
let count = 0;
data = data.replace(/evolutionLevel:\s*\d+\}\n(\s*{)/g, (match, indent) => {
    count++;
    return `evolutionLevel: N},\n${indent}`.replace('evolutionLevel: N', `evolutionLevel: ${match.match(/\d+/)[0]}`);
});

// Mais simples: substituir evolutionLevel: N}\n{ por evolutionLevel: N},\n{
data = data.replace(/evolutionLevel:\s*(\d+)\}\n(\s*{)/g, (match, level, indent) => {
    count++;
    return `evolutionLevel: ${level}},\n${indent}`;
});

fs.writeFileSync('js/data.js', data);
console.log(`Corrigidas ${count} vírgulas`);