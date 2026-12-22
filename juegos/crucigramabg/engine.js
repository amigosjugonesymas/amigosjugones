/**
 * CrucigramaBG - Motor lógico (etapa inicial de prototipo)
 * amigojugones.com
 *
 * Microtarea #3: estructura interna de la cuadrícula.
 * Este archivo NO depende del DOM, ni de Canvas, ni de `words.js`.
 * Solo expone funciones puras para crear y consultar celdas y palabras.
 */

(function (global) {
    'use strict';

    const EMPTY = '';
    const DIRECTIONS = { ACROSS: 'across', DOWN: 'down' };

    /**
     * Crea una celda inactiva con la estructura mínima acordada.
     */
    function createCell(row, col) {
        return {
            row: row,
            col: col,
            letter: EMPTY,
            isActive: false,
            number: null,
            acrossWordId: null,
            downWordId: null
        };
    }

    /**
     * Crea una matriz de filas x columnas de celdas inactivas.
     */
    function createGrid(rows, cols) {
        if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows <= 0 || cols <= 0) {
            throw new Error('createGrid: dimensiones inválidas (' + rows + 'x' + cols + ')');
        }
        const grid = [];
        for (let r = 0; r < rows; r++) {
            const rowCells = [];
            for (let c = 0; c < cols; c++) {
                rowCells.push(createCell(r, c));
            }
            grid.push(rowCells);
        }
        return grid;
    }

    /**
     * Verifica si (row, col) está dentro de la matriz.
     */
    function isInside(grid, row, col) {
        if (!Array.isArray(grid) || grid.length === 0) return false;
        return row >= 0 && row < grid.length &&
            col >= 0 && col < grid[0].length;
    }

    /**
     * Devuelve la celda en (row, col) o null si está fuera de los límites.
     */
    function getCell(grid, row, col) {
        if (!isInside(grid, row, col)) return null;
        return grid[row][col];
    }

    /**
     * Devuelve true si la celda existe y está activa.
     */
    function isCellEmpty(grid, row, col) {
        const cell = getCell(grid, row, col);
        return !!cell && !cell.isActive;
    }

    /**
     * Marca una celda como activa con su letra y la palabra que la originó.
     * Devuelve true si la escritura es válida (celda libre o con la misma letra).
     */
    function writeLetter(grid, row, col, letter, wordId, direction) {
        const cell = getCell(grid, row, col);
        if (!cell || !letter) return false;
        if (cell.isActive && cell.letter !== letter) return false;

        cell.letter = letter;
        cell.isActive = true;
        if (direction === DIRECTIONS.ACROSS && cell.acrossWordId === null) {
            cell.acrossWordId = wordId;
        }
        if (direction === DIRECTIONS.DOWN && cell.downWordId === null) {
            cell.downWordId = wordId;
        }
        return true;
    }

    /**
     * Representación de una palabra ya colocada en el tablero.
     */
    function createPlacedWord(word, direction, row, col) {
        return {
            id: word.id,
            answer: word.answer,
            clue: word.clue,
            normalizedAnswer: word.normalizedAnswer,
            direction: direction,
            row: row,
            col: col,
            number: null
        };
    }

    /**
     * Escribe una palabra completa en la cuadrícula si todas sus celdas caben.
     * Devuelve { ok: true, placed } o { ok: false, reason }.
     */
    function placeWord(grid, word, direction, row, col) {
        const text = String((word && word.normalizedAnswer) || '');
        if (!text) return { ok: false, reason: 'palabra_vacia' };

        const dr = direction === DIRECTIONS.DOWN ? 1 : 0;
        const dc = direction === DIRECTIONS.ACROSS ? 1 : 0;

        for (let i = 0; i < text.length; i++) {
            const r = row + dr * i;
            const c = col + dc * i;
            const cell = getCell(grid, r, c);
            if (!cell) return { ok: false, reason: 'fuera_de_limites' };
            if (cell.isActive && cell.letter !== text[i]) {
                return { ok: false, reason: 'conflicto_de_letra' };
            }
        }

        for (let i = 0; i < text.length; i++) {
            writeLetter(grid, row + dr * i, col + dc * i, text[i], word.id, direction);
        }

        return { ok: true, placed: createPlacedWord(word, direction, row, col) };
    }

    /**
     * Valida si `word` puede colocarse en (row, col) con la dirección dada.
     * Exige al menos un cruce y evita palabras paralelas pegadas u
     * "palabras fantasma" por contacto accidental.
     */
    function isValidPlacement(grid, word, direction, row, col) {
        const text = String((word && word.normalizedAnswer) || '');
        if (!text) return false;

        const dr = direction === DIRECTIONS.DOWN ? 1 : 0;
        const dc = direction === DIRECTIONS.ACROSS ? 1 : 0;
        const endR = row + dr * (text.length - 1);
        const endC = col + dc * (text.length - 1);

        if (!isInside(grid, row, col) || !isInside(grid, endR, endC)) return false;

        const before = getCell(grid, row - dr, col - dc);
        if (before && before.isActive) return false;
        const after = getCell(grid, endR + dr, endC + dc);
        if (after && after.isActive) return false;

        let crossings = 0;
        for (let i = 0; i < text.length; i++) {
            const r = row + dr * i;
            const c = col + dc * i;
            const cell = grid[r][c];
            if (cell.isActive) {
                if (cell.letter !== text[i]) return false;
                crossings += 1;
                continue;
            }
            if (direction === DIRECTIONS.ACROSS) {
                const up = getCell(grid, r - 1, c);
                const down = getCell(grid, r + 1, c);
                if ((up && up.isActive) || (down && down.isActive)) return false;
            } else {
                const left = getCell(grid, r, c - 1);
                const right = getCell(grid, r, c + 1);
                if ((left && left.isActive) || (right && right.isActive)) return false;
            }
        }
        return crossings > 0;
    }

    /**
     * Puntúa un candidato: más cruces mejor, más cerca del centro mejor.
     * Equilibrio de direcciones: las palabras LARGAS prefieren ir horizontales
     * (la zona útil de la tarjeta es ancha) y las CORTAS verticales, para que
     * el tablero no sea siempre "1 horizontal + todo vertical".
     */
    function scoreCandidate(grid, word, direction, row, col, balanceBonus) {
        const text = word.normalizedAnswer;
        const dr = direction === DIRECTIONS.DOWN ? 1 : 0;
        const dc = direction === DIRECTIONS.ACROSS ? 1 : 0;
        let crossings = 0;
        for (let i = 0; i < text.length; i++) {
            const cell = getCell(grid, row + dr * i, col + dc * i);
            if (cell && cell.isActive) crossings += 1;
        }
        const centerRow = (grid.length - 1) / 2;
        const centerCol = (grid[0].length - 1) / 2;
        const midRow = row + dr * (text.length - 1) / 2;
        const midCol = col + dc * (text.length - 1) / 2;
        const distance = Math.abs(midRow - centerRow) + Math.abs(midCol - centerCol);
        let dirBonus = 0;
        if (text.length >= 7) {
            dirBonus = direction === DIRECTIONS.ACROSS ? 4 : -4;
        } else if (text.length <= 5) {
            dirBonus = direction === DIRECTIONS.DOWN ? 4 : -4;
        }
        const bonus = (typeof balanceBonus === 'number') ? balanceBonus : 0;
        return crossings * 10 - distance + dirBonus + bonus;
    }

    /**
     * Devuelve todos los candidatos válidos para una palabra, ordenados por puntaje.
     */
    function findCandidates(grid, word, placedWords) {
        const text = word.normalizedAnswer;
        const candidates = [];
        const placed = Array.isArray(placedWords) ? placedWords : [];
        // Incentivo de equilibrio: premia la dirección que va en minoría
        // (máx ±6) para que el tablero no se incline todo a un eje.
        let nAcross = 0;
        let nDown = 0;
        for (let q = 0; q < placed.length; q++) {
            if (placed[q].direction === DIRECTIONS.ACROSS) nAcross += 1;
            else nDown += 1;
        }
        const balanceAcross = Math.max(-6, Math.min(6, (nDown - nAcross) * 3));
        const balanceDown = -balanceAcross;

        for (let p = 0; p < placed.length; p++) {
            const pw = placed[p];
            const pText = pw.normalizedAnswer;
            const pDr = pw.direction === DIRECTIONS.DOWN ? 1 : 0;
            const pDc = pw.direction === DIRECTIONS.ACROSS ? 1 : 0;
            const dir = pw.direction === DIRECTIONS.ACROSS ? DIRECTIONS.DOWN : DIRECTIONS.ACROSS;
            const nDr = dir === DIRECTIONS.DOWN ? 1 : 0;
            const nDc = dir === DIRECTIONS.ACROSS ? 1 : 0;

            for (let i = 0; i < pText.length; i++) {
                const cellRow = pw.row + pDr * i;
                const cellCol = pw.col + pDc * i;
                for (let j = 0; j < text.length; j++) {
                    if (text[j] !== pText[i]) continue;
                    const startRow = cellRow - nDr * j;
                    const startCol = cellCol - nDc * j;
                    if (!isValidPlacement(grid, word, dir, startRow, startCol)) continue;
                    candidates.push({
                        direction: dir,
                        row: startRow,
                        col: startCol,
                        score: scoreCandidate(grid, word, dir, startRow, startCol,
                            dir === DIRECTIONS.ACROSS ? balanceAcross : balanceDown)
                    });
                }
            }
        }

        candidates.sort(function (a, b) { return b.score - a.score; });
        return candidates;
    }

    /**
     * Recorta filas y columnas vacías alrededor del tablero y ajusta coordenadas.
     */
    function cropGrid(grid, placedWords) {
        let minR = Infinity;
        let minC = Infinity;
        let maxR = -1;
        let maxC = -1;

        for (let r = 0; r < grid.length; r++) {
            for (let c = 0; c < grid[r].length; c++) {
                if (!grid[r][c].isActive) continue;
                if (r < minR) minR = r;
                if (r > maxR) maxR = r;
                if (c < minC) minC = c;
                if (c > maxC) maxC = c;
            }
        }

        if (maxR < 0) {
            return { grid: createGrid(1, 1), words: [] };
        }

        const newGrid = createGrid(maxR - minR + 1, maxC - minC + 1);
        for (let r = minR; r <= maxR; r++) {
            for (let c = minC; c <= maxC; c++) {
                const src = grid[r][c];
                if (!src.isActive) continue;
                const dst = newGrid[r - minR][c - minC];
                dst.letter = src.letter;
                dst.isActive = true;
                dst.acrossWordId = src.acrossWordId;
                dst.downWordId = src.downWordId;
            }
        }

        const words = (placedWords || []).map(function (w) {
            return Object.assign({}, w, { row: w.row - minR, col: w.col - minC });
        });
        return { grid: newGrid, words: words };
    }

    /**
     * Numera los inicios de palabra de arriba abajo y de izquierda a derecha.
     * Una celda que inicia palabra horizontal y vertical recibe un solo número.
     */
    function assignNumbers(grid, placedWords) {
        const height = grid.length;
        const width = height > 0 ? grid[0].length : 0;
        const starts = Object.create(null);
        let number = 0;

        for (let r = 0; r < height; r++) {
            for (let c = 0; c < width; c++) {
                const cell = grid[r][c];
                if (!cell.isActive) continue;
                const above = getCell(grid, r - 1, c);
                const below = getCell(grid, r + 1, c);
                const left = getCell(grid, r, c - 1);
                const right = getCell(grid, r, c + 1);
                const startsAcross = !(left && left.isActive) && !!(right && right.isActive);
                const startsDown = !(above && above.isActive) && !!(below && below.isActive);
                if (startsAcross || startsDown) {
                    number += 1;
                    cell.number = number;
                    starts[r + ',' + c] = number;
                }
            }
        }

        const words = (placedWords || []).map(function (w) {
            const copy = Object.assign({}, w);
            copy.number = starts[copy.row + ',' + copy.col] || null;
            return copy;
        });
        return { grid: grid, words: words };
    }

    /**
     * Intenta colocar todas las palabras con el orden dado (algoritmo voraz).
     * seedDirection permite alternar la orientación de la palabra semilla.
     * Devuelve { grid, width, height, placedWords, unplacedWords, warnings, area }.
     */
    function attemptOrder(sorted, seedDirection) {
        const maxLen = sorted[0].normalizedAnswer.length;
        const totalLetters = sorted.reduce(function (acc, w) {
            return acc + w.normalizedAnswer.length;
        }, 0);
        const estimated = Math.ceil(Math.sqrt(totalLetters * 1.5));
        const size = Math.max(maxLen * 2 + 1, estimated, 9);
        const grid = createGrid(size, size);

        const placedWords = [];
        const unplacedWords = [];
        const warnings = [];

        const first = sorted[0];
        const firstDir = seedDirection === DIRECTIONS.DOWN ? DIRECTIONS.DOWN : DIRECTIONS.ACROSS;
        const firstRow = firstDir === DIRECTIONS.DOWN
            ? Math.floor((size - first.normalizedAnswer.length) / 2)
            : Math.floor(size / 2);
        const firstCol = firstDir === DIRECTIONS.DOWN
            ? Math.floor(size / 2)
            : Math.floor((size - first.normalizedAnswer.length) / 2);
        const firstRes = placeWord(grid, first, firstDir, firstRow, firstCol);
        if (firstRes.ok) {
            placedWords.push(firstRes.placed);
        } else {
            unplacedWords.push(first);
            warnings.push('La palabra inicial "' + first.normalizedAnswer + '" no pudo colocarse.');
        }

        for (let i = 1; i < sorted.length; i++) {
            const word = sorted[i];
            const candidates = findCandidates(grid, word, placedWords);
            if (candidates.length === 0) {
                unplacedWords.push(word);
                warnings.push('La palabra "' + word.normalizedAnswer + '" no pudo colocarse: sin cruce compatible.');
                continue;
            }
            const best = candidates[0];
            const res = placeWord(grid, word, best.direction, best.row, best.col);
            if (res.ok) {
                placedWords.push(res.placed);
            } else {
                unplacedWords.push(word);
                warnings.push('La palabra "' + word.normalizedAnswer + '" no pudo colocarse (' + res.reason + ').');
            }
        }

        const cropped = cropGrid(grid, placedWords);
        const numbered = assignNumbers(cropped.grid, cropped.words);
        const finalGrid = numbered.grid;
        const finalWidth = finalGrid.length > 0 ? finalGrid[0].length : 0;

        return {
            grid: finalGrid,
            width: finalWidth,
            height: finalGrid.length,
            placedWords: numbered.words,
            unplacedWords: unplacedWords,
            warnings: warnings,
            area: finalWidth * finalGrid.length
        };
    }

    /**
     * Generador completo (etapa inicial): la palabra más larga arranca el
     * tablero y se prueban varios órdenes deterministas para las demás.
     * Se elige el tablero con más palabras colocadas y menor área.
     */
    function generateCrossword(words) {
        const list = (Array.isArray(words) ? words : []).filter(function (w) {
            return w && w.normalizedAnswer;
        });

        if (list.length === 0) {
            return {
                grid: [], width: 0, height: 0,
                placedWords: [], unplacedWords: [],
                cluesAcross: [], cluesDown: [],
                isComplete: false,
                warnings: ['Sin palabras para generar el crucigrama.']
            };
        }

        const sorted = list.slice().sort(function (a, b) {
            return b.normalizedAnswer.length - a.normalizedAnswer.length;
        });
        const head = sorted[0];
        const tail = sorted.slice(1);

        let best = attemptOrder(sorted);

        // Reintentos deterministas: se permuta la cola con un LCG de semilla fija.
        const MAX_ATTEMPTS = Math.min(400, Math.max(60, tail.length * 30));
        let seed = 20261219;
        function nextRand() {
            seed = (seed * 1103515245 + 12345) % 2147483648;
            return seed / 2147483648;
        }
        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            const shuffledTail = tail.slice();
            for (let i = shuffledTail.length - 1; i > 0; i--) {
                const j = Math.floor(nextRand() * (i + 1));
                const tmp = shuffledTail[i];
                shuffledTail[i] = shuffledTail[j];
                shuffledTail[j] = tmp;
            }
            // Semilla alternada: mitad de intentos arrancan horizontales y
            // mitad verticales, para explorar tableros con más horizontales.
            const seedDir = (attempt % 2 === 0) ? DIRECTIONS.ACROSS : DIRECTIONS.DOWN;
            const candidate = attemptOrder([head].concat(shuffledTail), seedDir);
            // Desempate: a igualdad de colocadas y área, preferir tablero más
            // ancho que alto (la zona útil de la tarjeta 4:5 es apaisada).
            const candCost = Math.abs(candidate.width / Math.max(1, candidate.height) - 1.35);
            const bestCost = Math.abs(best.width / Math.max(1, best.height) - 1.35);
            const better = candidate.unplacedWords.length < best.unplacedWords.length ||
                (candidate.unplacedWords.length === best.unplacedWords.length && candidate.area < best.area) ||
                (candidate.unplacedWords.length === best.unplacedWords.length &&
                    candidate.area === best.area && candCost < bestCost);
            if (better) best = candidate;
            if (best.unplacedWords.length === 0 && attempt >= MAX_ATTEMPTS / 2) break;
        }

        const finalGrid = best.grid;
        const finalWords = best.placedWords;
        const unplacedWords = best.unplacedWords;
        const warnings = best.warnings;

        const cluesAcross = finalWords
            .filter(function (w) { return w.direction === DIRECTIONS.ACROSS; })
            .sort(function (a, b) { return (a.number || 0) - (b.number || 0); })
            .map(function (w) { return { number: w.number, clue: w.clue, wordId: w.id, answer: w.normalizedAnswer }; });
        const cluesDown = finalWords
            .filter(function (w) { return w.direction === DIRECTIONS.DOWN; })
            .sort(function (a, b) { return (a.number || 0) - (b.number || 0); })
            .map(function (w) { return { number: w.number, clue: w.clue, wordId: w.id, answer: w.normalizedAnswer }; });

        return {
            grid: finalGrid,
            width: finalGrid.length > 0 ? finalGrid[0].length : 0,
            height: finalGrid.length,
            placedWords: finalWords,
            unplacedWords: unplacedWords,
            cluesAcross: cluesAcross,
            cluesDown: cluesDown,
            isComplete: unplacedWords.length === 0,
            warnings: warnings
        };
    }

    global.CrucigramaBGEngine = {
        EMPTY: EMPTY,
        DIRECTIONS: DIRECTIONS,
        createCell: createCell,
        createGrid: createGrid,
        isInside: isInside,
        getCell: getCell,
        isCellEmpty: isCellEmpty,
        writeLetter: writeLetter,
        createPlacedWord: createPlacedWord,
        placeWord: placeWord,
        isValidPlacement: isValidPlacement,
        scoreCandidate: scoreCandidate,
        findCandidates: findCandidates,
        cropGrid: cropGrid,
        assignNumbers: assignNumbers,
        generateCrossword: generateCrossword
    };
})(typeof window !== 'undefined' ? window : this);
