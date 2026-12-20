/**
 * CrucigramaBG - Datos de prueba (etapa inicial de prototipo)
 * amigojugones.com
 *
 * Conjunto controlado de 10 palabras con sus significados/pistas.
 * No depende del DOM ni del motor de generación: solo expone datos normalizados.
 */

(function (global) {
    'use strict';

    const RAW_WORDS = [
        { id: 'w01', answer: 'GATO', clue: 'Animal doméstico que maúlla' },
        { id: 'w02', answer: 'TREN', clue: 'Vehículo que circula sobre rieles' },
        { id: 'w03', answer: 'SOL', clue: 'Estrella que ilumina la Tierra' },
        { id: 'w04', answer: 'LUNA', clue: 'Satélite natural de la Tierra' },
        { id: 'w05', answer: 'ROSA', clue: 'Flor conocida por sus espinas' },
        { id: 'w06', answer: 'MESA', clue: 'Mueble con patas y superficie plana para comer o trabajar' },
        { id: 'w07', answer: 'LIBRO', clue: 'Conjunto de páginas encuadernadas que se lee' },
        { id: 'w08', answer: 'MAR', clue: 'Gran masa de agua salada' },
        { id: 'w09', answer: 'NUBE', clue: 'Masa visible de vapor de agua en el cielo' },
        { id: 'w10', answer: 'PIEDRA', clue: 'Trozo duro de mineral o roca' }
    ];

    /**
     * Normaliza a mayúsculas, elimina tildes/diacríticos (Á->A) y conserva la Ñ.
     * Descarta espacios y caracteres que no sean letras A-Z ni Ñ.
     */
    function normalizeAnswer(text) {
        let s = String(text || '').trim().toUpperCase();
        // La Ñ se protege para que no pierda la virgulilla al quitar diacríticos.
        s = s.replace(/Ñ/g, '\u0001');
        s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        s = s.replace(/\u0001/g, 'Ñ');
        return s.replace(/[^A-ZÑ]/g, '');
    }

    /**
     * Devuelve las palabras válidas y una lista de avisos entendibles.
     * Rechaza respuestas vacías o duplicadas y conserva el texto original.
     */
    function buildInitialWords(rawWords) {
        const source = Array.isArray(rawWords) ? rawWords : [];
        const words = [];
        const warnings = [];
        const seen = Object.create(null);

        source.forEach(function (item, index) {
            const originalAnswer = String((item && item.answer) || '').trim();
            const clue = String((item && item.clue) || '').trim();
            const normalizedAnswer = normalizeAnswer(originalAnswer);
            const id = (item && item.id) ? String(item.id) : 'w' + String(index + 1).padStart(2, '0');

            if (!normalizedAnswer) {
                warnings.push('Palabra #' + (index + 1) + ' ignorada: respuesta vacía o inválida.');
                return;
            }
            if (seen[normalizedAnswer]) {
                warnings.push('Palabra #' + (index + 1) + ' ignorada: respuesta duplicada ("' + originalAnswer + '").');
                return;
            }
            if (!clue) {
                warnings.push('Palabra #' + (index + 1) + ' ("' + originalAnswer + '"): sin significado o pista.');
            }

            seen[normalizedAnswer] = true;
            words.push({
                id: id,
                answer: originalAnswer,
                clue: clue,
                normalizedAnswer: normalizedAnswer,
                direction: null,
                row: null,
                col: null,
                number: null
            });
        });

        return { words: words, warnings: warnings };
    }

    const built = buildInitialWords(RAW_WORDS);

    global.CrucigramaBGData = {
        rawWords: RAW_WORDS,
        normalizeAnswer: normalizeAnswer,
        buildInitialWords: buildInitialWords,
        initialWords: built.words,
        initialWarnings: built.warnings
    };
})(typeof window !== 'undefined' ? window : this);
