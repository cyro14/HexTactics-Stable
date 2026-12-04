import fs from 'fs';
let data = fs.readFileSync('js/data.js', 'utf8');
const bossSpriteMap = {
  'Rei Leão': "img/sprites/Novos 8bits/units/lion.png",
  'Centopeia Metálica': "img/sprites/Novos 8bits/boss/centopeia-metalica-3.png",
  'Árvore Umbralina': "img/sprites/Novos 8bits/units/trent.png",
  'Wendigo': "img/sprites/Novos 8bits/boss/wendigo.png",
  'Arcanjo Caído': "img/sprites/Novos 8bits/leaders/angel.png",
  'Leviatã Umbral': "img/sprites/Novos 8bits/boss/leviatan-3.png",
};
const eliteSpriteMap = {
  'Ifrit': "img/sprites/Novos 8bits/boss/ifrit.png",
  'Mula sem Cabeça': "img/sprites/Novos 8bits/units/headless-mula.png",
  'Boitatá': "img/sprites/Novos 8bits/boss/boitata.png",
  'Cérbero': "img/sprites/Novos 8bits/boss/cerberus.png",
  'Mamute Colossal': "img/sprites/Novos 8bits/units/mamute.png",
  'Urso de Guerra': "img/sprites/Novos 8bits/boss/urso-polar-guerra.png",
  'Yeti': "img/sprites/Novos 8bits/boss/yeti.png",
  'Lobisomem': "img/sprites/Novos 8bits/boss/werebear.png",
  'Cuca': "img/sprites/Novos 8bits/boss/cuca.png",
  'Tuiuiú Guardião': "img/sprites/Novos 8bits/units/tuiuiu.png",
  'Grifo': "img/sprites/Novos 8bits/boss/grifo.png",
  'Banshee': "img/sprites/Novos 8bits/units/banshe.png",
  'Verme de Areia': "img/sprites/Novos 8bits/boss/sand-worm.png",
  'Pégaso': "img/sprites/Novos 8bits/units/pegaso.png",
  'Minotauro da Tormenta': "img/sprites/Novos 8bits/boss/minotauro.png",
  'Plessiossauro': "img/sprites/Novos 8bits/boss/plessio.png",
  'Cavaleiro Sem Cabeça': "img/sprites/Novos 8bits/units/headless-mula.png",
};
function applySpriteReplacements(spriteMap) {
  let count = 0;
  for (const [name, newSprite] of Object.entries(spriteMap)) {
    const regex = new RegExp(
      `name: '${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'.*?sprite: '[^']*'`,
      's'
    );
    const match = data.match(regex);
    if (match) {
      const replaced = match[0].replace(/sprite: '[^']*'/, `sprite: '${newSprite}'`);
      data = data.replace(match[0], replaced);
      count++;
      console.log(`✓ ${name} → ${newSprite}`);
    } else {
      console.log(`✗ ${name} - não encontrado`);
    }
  }
  return count;
}
let total = 0;
total += applySpriteReplacements(bossSpriteMap);
total += applySpriteReplacements(eliteSpriteMap);
fs.writeFileSync('js/data.js', data);
console.log(`\nBOSSES+ELITES atualizados: ${total}`);