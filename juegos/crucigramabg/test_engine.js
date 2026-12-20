/**
 * CrucigramaBG - Pruebas del prototipo (microtarea #12)
 * Ejecutar: node amigosjugones_sin_bot\juegos\crucigramabg\test_engine.js
 *
 * Carga words.js y engine.js en un contexto tipo navegador y verifica:
 *  - normalización y validación de las 10 palabras
 *  - colocación de la palabra inicial
 *  - cruces con letras coincidentes
 *  - límites del tablero
 *  - numeración estable
 *  - pistas coherentes
 *  - palabras no colocadas informadas
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const sandbox = { window: {} };
vm.createContext(sandbox);

['words.js', 'engine.js'].forEach((file) => {
    const code = fs.readFileSync(path.join(__dirname, file), 'utf8');
    vm.runInContext(code, sandbox, { filename: file });
});

const data = sandbox.window.CrucigramaBGData;
const engine = sandbox.window.CrucigramaBGEngine;

let failures = 0;
function check(label, condition) {
    if (condition) {
        console.log('  OK   ' + label);
    } else {
        failures += 1;
        console.log('  FAIL ' + label);
    }
}

console.log('== Datos de prueba ==');
check('Se cargan 10 palabras', data.initialWords.length === 10);
check('Sin advertencias de validación', data.initialWarnings.length === 0);
check('Todas normalizadas en mayúsculas sin signos',
    data.initialWords.every((w) => /^[A-ZÑ]+$/.test(w.normalizedAnswer)));
check('Cada palabra conserva su pista', data.initialWords.every((w) => w.clue.length > 0));

const dupResult = data.buildInitialWords([
    { answer: 'SOL', clue: 'a' },
    { answer: 'sol', clue: 'b' },
    { answer: '   ', clue: 'c' }
]);
check('Detecta duplicadas y vacías', dupResult.words.length === 1 && dupResult.warnings.length === 2);

console.log('\n== Generación del crucigrama ==');
const result = engine.generateCrossword(data.initialWords);

console.log('  Tablero: ' + result.width + 'x' + result.height);
console.log('  Colocadas: ' + result.placedWords.length + ' | Sin colocar: ' + result.unplacedWords.length);
if (result.unplacedWords.length) {
    console.log('  No colocadas: ' + result.unplacedWords.map((w) => w.normalizedAnswer).join(', '));
}
if (result.warnings.length) {
    console.log('  Avisos: ' + result.warnings.join(' | '));
}

check('La palabra más larga se colocó primero',
    result.placedWords.length > 0 && result.placedWords[0].normalizedAnswer === 'PIEDRA');
check('Todas las colocadas están dentro de los límites', result.placedWords.every((w) => {
    const len = w.normalizedAnswer.length;
    if (w.direction === 'across') {
        return w.row >= 0 && w.row < result.height && w.col >= 0 && w.col + len <= result.width;
    }
    return w.col >= 0 && w.col < result.width && w.row >= 0 && w.row + len <= result.height;
}));
check('Letras del tablero coinciden con la palabra colocada', result.placedWords.every((w) => {
    const dr = w.direction === 'down' ? 1 : 0;
    const dc = w.direction === 'across' ? 1 : 0;
    return w.normalizedAnswer.split('').every((ch, i) => {
        const cell = result.grid[w.row + dr * i][w.col + dc * i];
        return cell.isActive && cell.letter === ch;
    });
}));
check('Todas las palabras colocadas tienen número', result.placedWords.every((w) => Number.isInteger(w.number)));
check('Pistas horizontales y verticales coinciden con las colocadas',
    (result.cluesAcross.length + result.cluesDown.length) === result.placedWords.length);
check('No hay palabras solas: todas cruzan al menos una letra', result.placedWords.slice(1).every((w) => {
    const dr = w.direction === 'down' ? 1 : 0;
    const dc = w.direction === 'across' ? 1 : 0;
    let crossings = 0;
    for (let i = 0; i < w.normalizedAnswer.length; i++) {
        const cell = result.grid[w.row + dr * i][w.col + dc * i];
        if (cell.isActive) {
            const otherDir = w.direction === 'across' ? cell.downWordId : cell.acrossWordId;
            if (otherDir) crossings += 1;
        }
    }
    return crossings > 0;
}));
check('Sin bordes vacíos alrededor (tablero recortado)', (() => {
    if (!result.grid.length) return false;
    const firstRow = result.grid[0].some((c) => c.isActive);
    const lastRow = result.grid[result.height - 1].some((c) => c.isActive);
    const firstCol = result.grid.some((row) => row[0].isActive);
    const lastCol = result.grid.some((row) => row[result.width - 1].isActive);
    return firstRow && lastRow && firstCol && lastCol;
})());

console.log('\n  Representación del tablero:');
for (let r = 0; r < result.height; r++) {
    let line = '';
    for (let c = 0; c < result.width; c++) {
        const cell = result.grid[r][c];
        line += cell.isActive ? cell.letter : '.';
    }
    console.log('   ' + line);
}

console.log('\n' + (failures === 0 ? 'RESULTADO: TODAS LAS PRUEBAS PASARON' : 'RESULTADO: ' + failures + ' PRUEBA(S) FALLARON'));
process.exit(failures === 0 ? 0 : 1);
