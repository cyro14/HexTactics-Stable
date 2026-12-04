import fs from 'fs';
let data = fs.readFileSync('js/data.js', 'utf8');

// Unidades com evolução (têm sprites -2 e/ou -3 na pasta Novos 8bits)
// Nome da unidade → nível de evolução máximo (2 ou 3)
const evolutionMap = {
  // LAND - têm -2 e/ou -3
  'Leão Selvagem': 3,
  'Morcego': 2,
  'Urso': 2,
  'Macaco': 3,
  'Escorpião': 2,
  'Lagarto Escarlate': 2,
  'Zumbi Ancião': 2,
  'Cobra': 2,
  // WATER - têm -2
  'Tubarão': 2,
  'Sapo': 2,
  // SNOW - têm -2 e -3
  'Pinguim': 3,
  'Yeti Atirador': 2,
  // BOSSES - têm -2 e/ou -3
  'Centopeia Metálica': 3,
  'Wendigo': 2,
  'Dark Dragon': 3,
  'Grifo': 2,
  'Leviatã Umbral': 3,
  'Manticore': 2,
  'Verme de Areia': 2,
  'Yeti': 2,
  // ELITES - têm -2
  'Cérbero': 2,
  'Mamute Colossal': 2,
  'Lobisomem': 2,
  'Cuca': 2,
  'Tuiuiú Guardião': 2,
  'Grifo': 2,
  'Banshee': 2,
  'Minotauro da Tormenta': 2,
  'Cavaleiro Sem Cabeça': 2,
  // LEADERS - têm -2
  'Chefe Orc': 2,
  'Necromante': 2,
  'Bruxa': 2,
  'Matriarca Harpia': 2,
  'Gárgula Anciã': 2,
  'Doutor da Praga': 2,
  'Vampire': 2,
  'Witch': 2,
};

function addEvolutionToUnit(name, evoLevel) {
  // Procurar por name: 'Nome' no contexto da unidade
  const regex = new RegExp(
    `name: '${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`,
    's'
  );
  const match = data.match(regex);
  if (!match) {
    console.log(`✗ ${name} - não encontrado`);
    return false;
  }
  
  const matchText = match[0];
  // Verificar se já tem evolutionLevel
  const startIdx = data.indexOf(matchText);
  const endOfLine = data.indexOf('\n', startIdx);
  const lineContent = data.substring(startIdx, endOfLine);
  
  if (lineContent.includes('evolutionLevel')) {
    console.log(`- ${name} - já tem evolutionLevel`);
    return false;
  }
  
  // Inserir evolutionLevel depois da linha name
  const newLine = lineContent.replace(/,?\s*$/, `, evolutionLevel: ${evoLevel}`);
  data = data.replace(lineContent, newLine);
  console.log(`✓ ${name} → evolutionLevel: ${evoLevel}`);
  return true;
}

let total = 0;
for (const [name, level] of Object.entries(evolutionMap)) {
  if (addEvolutionToUnit(name, level)) total++;
}

fs.writeFileSync('js/data.js', data);
console.log(`\nTotal de unidades com evolutionLevel: ${total}`);