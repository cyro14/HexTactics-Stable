import fs from 'fs';
let data = fs.readFileSync('js/data.js', 'utf8');
const leaderSpriteMap = {
  'Arquimago': "img/sprites/Novos 8bits/leaders/archemage.png",
  'Chefe Orc': "img/sprites/Novos 8bits/leaders/orc.png",
  'Necromante': "img/sprites/Novos 8bits/leaders/necromante.png",
  'Piromante': "img/sprites/Novos 8bits/leaders/feiticeira-fogo.png",
  'Lord Vampiro': "img/sprites/Novos 8bits/leaders/vampire.png",
  'Centauro Espectral': "img/sprites/Novos 8bits/leaders/mystic-centaur.png",
  'Anubis': "img/sprites/Novos 8bits/leaders/anubis.png",
  'Sereia': "img/sprites/Novos 8bits/leaders/siren.png",
  'Bruxa': "img/sprites/Novos 8bits/leaders/witch.png",
  'Matriarca Harpia': "img/sprites/Novos 8bits/leaders/harpia.png",
  'Xamã da Tempestade': "img/sprites/Novos 8bits/leaders/feiticeira-tempestade.png",
  'Gárgula Anciã': "img/sprites/Novos 8bits/leaders/gargula.png",
  'Golem de Gelo': "img/sprites/Novos 8bits/boss/ice-golem.png",
  'Porco-Espinho Elétrico': "img/sprites/Novos 8bits/units/eletric-hedgehog.png",
  'Doutor da Praga': "img/sprites/Novos 8bits/leaders/plague-doctor.png",
  'Cthullu': "img/sprites/Novos 8bits/leaders/cthulhu.png",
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
total += applySpriteReplacements(leaderSpriteMap);
fs.writeFileSync('js/data.js', data);
console.log(`\nLEADERS atualizados: ${total}`);