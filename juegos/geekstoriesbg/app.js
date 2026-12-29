/**
 * GeekStoriesBG AMIGOS JUGONES — Application Logic
 * Story Card HD Canvas Generator for WhatsApp & Social Media
 */

document.addEventListener('DOMContentLoaded', () => {
    // ── 1. SISTEMA DE SEGURIDAD Y NOMBRES RESERVADOS ──────────────────────────
    // Marcas registradas: cualquier coincidencia parcial se considera suplantación.
    let PROTECTED_BRANDS = ['amigosjugonesymas', 'amigosjugones'];
    let PROTECTED_NICKS = ['black', 'jessy'];
    let PROTECTED_PHRASES = [];
    const PROTECTED_MIN_NICK_EXTRA = 3; // letras extra pegadas que ya lo hacen distinto

    async function initSecurityConfig() {
        try {
            const res = await fetch('/api/juegos/seguridad-config');
            const data = await res.json();
            if (data && data.ok) {
                if (Array.isArray(data.brands)) PROTECTED_BRANDS = data.brands.map(b => String(b).trim().toLowerCase());
                if (Array.isArray(data.nicks)) PROTECTED_NICKS = data.nicks.map(n => String(n).trim().toLowerCase());
                if (Array.isArray(data.bloqueados)) PROTECTED_PHRASES = data.bloqueados.map(p => String(p).trim().toLowerCase());
            }
        } catch (e) { }
    }
    initSecurityConfig();

    function normalizeProtected(str) {
        return String(str || '')
            .toLowerCase()
            .trim()
            .replace(/^@+/, '')
            .replace(/[.\-_]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function isProtectedName(str) {
        const norm = normalizeProtected(str);
        if (!norm) return false;
        const compact = norm.replace(/\s+/g, '');
        if (PROTECTED_PHRASES.some(phrase => phrase && (norm.includes(phrase) || compact.includes(phrase.replace(/\s+/g, ''))))) {
            return true;
        }
        if (PROTECTED_BRANDS.some(brand => brand && compact.includes(brand))) return true;
        return PROTECTED_NICKS.some(nick => {
            const extra = compact.length - nick.length;
            if (extra < 0) return false;
            // Variante casi identica al apodo reservado (menos de 3 caracteres agregados):
            // se considera suplantacion. Con 3 o mas ya es un nombre distinto y se permite.
            if (extra < PROTECTED_MIN_NICK_EXTRA) {
                return compact.startsWith(nick) || compact.endsWith(nick);
            }
            return false;
        });
    }

    function getMatchedProtectedName(nameStr, igStr) {
        if (isProtectedName(nameStr)) return String(nameStr || '').trim();
        if (isProtectedName(igStr)) return String(igStr || '').trim();
        return null;
    }

    function checkProtectedNameAccess(nameStr, igStr) {
        const matched = getMatchedProtectedName(nameStr, igStr);
        if (!matched) return Promise.resolve(true);

        return new Promise((resolve) => {
            let modalEl = document.getElementById('protected-name-modal');
            if (!modalEl) {
                modalEl = document.createElement('div');
                modalEl.id = 'protected-name-modal';
                modalEl.style.cssText = `
          position: fixed; inset: 0; z-index: 99999;
          background: rgba(10, 15, 25, 0.88); backdrop-filter: blur(8px);
          display: flex; align-items: center; justify-content: center; padding: 20px;
          font-family: 'Outfit', sans-serif;
        `;
                document.body.appendChild(modalEl);
            }

            modalEl.innerHTML = `
        <div style="
          background: #151d2a; border: 1px solid rgba(255, 209, 0, 0.4);
          border-radius: 16px; padding: 28px; max-width: 420px; width: 100%;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7); color: #fff; text-align: center;
        ">
          <div style="font-size: 42px; margin-bottom: 12px;">🔒</div>
          <h3 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #ffd100;">
            Nombre Reservado Detectado
          </h3>
          <p style="margin: 0 0 16px 0; font-size: 14px; color: #cbd5e1; line-height: 1.5;">
            El nombre o IG <strong style="color: #ffd100;">"${matched}"</strong> pertenece al equipo oficial de <strong>Amigos Jugones</strong>.
          </p>
          <p style="margin: 0 0 16px 0; font-size: 13px; color: #94a3b8;">
            Ingresa la contraseña de administrador para continuar:
          </p>
          <input type="password" id="protected-pass-input" placeholder="Contraseña de administrador" style="
            width: 100%; box-sizing: border-box; padding: 12px 14px; margin-bottom: 12px;
            border-radius: 8px; border: 1px solid rgba(255,209,0,0.3); background: #0f172a;
            color: #fff; font-size: 15px; outline: none; text-align: center;
          " />
          <div id="protected-pass-error" style="
            color: #ff4d4d; font-size: 13px; margin-bottom: 12px; display: none; font-weight: 600;
          ">
            ❌ Contraseña incorrecta. Intento no autorizado.
          </div>
          <div style="display: flex; gap: 10px; justify-content: center;">
            <button id="protected-cancel-btn" type="button" style="
              flex: 1; padding: 10px 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.2);
              background: transparent; color: #cbd5e1; font-weight: 600; cursor: pointer;
            ">Cancelar</button>
            <button id="protected-verify-btn" type="button" style="
              flex: 1; padding: 10px 16px; border-radius: 8px; border: none;
              background: #ffd100; color: #000; font-weight: 700; cursor: pointer;
            ">Verificar</button>
          </div>
        </div>
      `;

            modalEl.style.display = 'flex';
            const passInput = modalEl.querySelector('#protected-pass-input');
            const errorEl = modalEl.querySelector('#protected-pass-error');
            const verifyBtn = modalEl.querySelector('#protected-verify-btn');
            const cancelBtn = modalEl.querySelector('#protected-cancel-btn');

            passInput.focus();

            function cleanup() {
                modalEl.style.display = 'none';
                modalEl.innerHTML = '';
            }

            verifyBtn.onclick = async () => {
                const val = passInput.value;
                if (!val) return;
                verifyBtn.disabled = true;
                verifyBtn.textContent = 'Verificando...';
                try {
                    const resp = await fetch('/api/juegos/validar-clave', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ password: val })
                    });
                    const result = await resp.json();
                    if (result && result.ok) {
                        cleanup();
                        resolve(true);
                    } else {
                        errorEl.textContent = '❌ ' + (result.error || 'Contraseña incorrecta.');
                        errorEl.style.display = 'block';
                        passInput.style.borderColor = '#ff4d4d';
                        passInput.value = '';
                        passInput.focus();
                    }
                } catch (err) {
                    errorEl.textContent = '❌ Error de conexión al verificar clave.';
                    errorEl.style.display = 'block';
                } finally {
                    verifyBtn.disabled = false;
                    verifyBtn.textContent = 'Verificar';
                }
            };

            passInput.onkeydown = (e) => {
                if (e.key === 'Enter') verifyBtn.onclick();
            };

            cancelBtn.onclick = () => {
                cleanup();
                resolve(false);
            };
        });
    }

    // DOM Elements - Identificación y Datos Globales
    const creatorNameInput = document.getElementById('creatorNameInput');
    const creatorIgInput = document.getElementById('creatorIgInput');
    const categoryInput = document.getElementById('categoryInput');
    const storyTitleInput = document.getElementById('storyTitleInput'); // Respuesta / Título Oficial
    const storyContentInput = document.getElementById('storyContentInput'); // Texto Críptico
    const explanationInput = document.getElementById('explanationInput');
    const revealTimeInput = document.getElementById('revealTimeInput');

    // Modo Visual & Escena
    const visualModeRadios = document.querySelectorAll('input[name="visualMode"]');
    const visualModeOptions = document.querySelectorAll('#visualModeGroup .mode-option');
    const showSceneGroup = document.getElementById('showSceneGroup');
    const showSceneRadios = document.querySelectorAll('input[name="showScene"]');
    const showSceneOptions = showSceneGroup ? showSceneGroup.querySelectorAll('.mode-option') : [];


    // Dropzones e Imágenes
    const cycleImageInput = document.getElementById('cycleImageInput');
    const cycleImagePreview = document.getElementById('cycleImagePreview');
    const cycleDropzoneEmpty = document.getElementById('cycleDropzoneEmpty');
    const cycleImageClear = document.getElementById('cycleImageClear');

    const solutionImageInput = document.getElementById('solutionImageInput');
    const solutionImagePreview = document.getElementById('solutionImagePreview');
    const solutionDropzoneEmpty = document.getElementById('solutionDropzoneEmpty');
    const solutionImageClear = document.getElementById('solutionImageClear');

    // Editor de Rondas
    const roundsList = document.getElementById('roundsList');
    const addRoundBtn = document.getElementById('addRoundBtn');
    const roundTemplate = document.getElementById('roundTemplate');
    const longCycleWarning = document.getElementById('longCycleWarning');

    // Popover Emoji Picker
    const emojiPicker = document.getElementById('emojiPicker');
    const emojiPickerGrid = document.getElementById('emojiPickerGrid');
    const emojiTabs = document.querySelectorAll('.emoji-tab');

    // Format Controls
    const cardOptionSquare = document.getElementById('cardOptionSquare');
    const cardOptionStory = document.getElementById('cardOptionStory');

    // General Controls
    const generateBtn = document.getElementById('generateBtn');
    const regenerateBtn = document.getElementById('regenerateBtn');
    const clearAllBtn = document.getElementById('clearAllBtn');
    const loader = document.getElementById('loader');
    const resultsSection = document.getElementById('resultsSection');
    const cardsGrid = document.getElementById('cardsGrid');
    const downloadAllBtn = document.getElementById('downloadAllBtn');

    // Kit de Emojis Curado (4 grupos cerrados para evitar glifos rotos en canvas)
    const EMOJI_KIT = {
        medios: ['🎬', '🎥', '📺', '🎮', '🕹️', '📚', '📖', '🎭', '🎵', '🎲', '🧩'],
        roles: ['🕵️', '👮', '🧬', '👤', '👥', '🧠', '👁️', '🗣️', '👑', '🛡️'],
        misterio: ['🤖', '⚙️', '💾', '📡', '🔦', '🗝️', '🔒', '⏳', '⚡', '💣'],
        reacciones: ['👍', '👎', '❤️', '🔥', '💯', '✅', '❌', '🤔', '❓', '⚠️']
    };

    // State
    let generatedResults = [];
    let cycleImageLoaded = null; // HTMLImageElement
    let solutionImageLoaded = null; // HTMLImageElement
    let brandLogoImg = null;
    let brandQRImg = null;
    let brandBlackLogoImg = null;
    let avatarGenericoImg = null; // Silueta/avatar genérico para modo avatar_oculto

    // Estado de rondas: array de objetos
    let roundsData = [
        {
            question: '',
            optA: { emoji: '🎬', label: '' },
            optB: { emoji: '🎮', label: '' },
            correct: 'A',
            note: ''
        }
    ];

    // Picker state
    let activeEmojiTarget = null; // { roundIndex, slot: 'A' | 'B', buttonEl }
    let currentEmojiGroup = 'medios';

    // --------------------------------------------------------------------------
    // Asset Loading
    // --------------------------------------------------------------------------

    function loadAsset(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });
    }

    async function initAssets() {
        try {
            brandLogoImg = await loadAsset('assets/logo.png');
            brandQRImg = await loadAsset('assets/amigosjugonesymas_qr.png');
            brandBlackLogoImg = await loadAsset('assets/logo_black.png');
            // Avatar genérico para modo avatar_oculto (silueta detective)
            if (window.GEEK_AVATAR_DATA_URL) {
                avatarGenericoImg = await new Promise((resolve, reject) => {
                    const img = new Image();
                    img.onload = () => resolve(img);
                    img.onerror = reject;
                    img.src = window.GEEK_AVATAR_DATA_URL;
                });
                console.log('[GeekStoriesBG] Avatar genérico cargado desde DATA_URL.');
            } else {
                console.warn('[GeekStoriesBG] GEEK_AVATAR_DATA_URL no definido — se usará silueta canvas fallback.');
            }
            console.log('[GeekStoriesBG] Assets cargados correctamente.');
        } catch (e) {
            console.warn('[GeekStoriesBG] Error cargando assets:', e);
        }
    }

    initAssets();

    // --------------------------------------------------------------------------
    // Modo Visual & Segmented Controls
    // --------------------------------------------------------------------------

    function initSegmentedControls() {
        // Visual Mode (avatar_oculto vs escena_opcional)
        visualModeOptions.forEach(opt => {
            opt.addEventListener('click', () => {
                visualModeOptions.forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                const radio = opt.querySelector('input');
                if (radio) radio.checked = true;

                const isEscena = radio && radio.value === 'escena_opcional';
                if (showSceneGroup) {
                    showSceneGroup.style.display = isEscena ? 'block' : 'none';
                }
                updateGenerateButton();
            });
        });

        // Toggle Mostrar/No mostrar escena
        showSceneOptions.forEach(opt => {
            opt.addEventListener('click', () => {
                showSceneOptions.forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                const radio = opt.querySelector('input');
                if (radio) radio.checked = true;
                updateGenerateButton();
            });
        });

    }

    initSegmentedControls();

    // --------------------------------------------------------------------------
    // Format Selection (1:1 vs 9:16)
    // --------------------------------------------------------------------------

    if (cardOptionSquare) {
        cardOptionSquare.addEventListener('click', () => {
            cardOptionSquare.querySelector('input').checked = true;
            cardOptionSquare.classList.add('active');
            cardOptionStory.classList.remove('active');
        });
    }

    if (cardOptionStory) {
        cardOptionStory.addEventListener('click', () => {
            cardOptionStory.querySelector('input').checked = true;
            cardOptionStory.classList.add('active');
            cardOptionSquare.classList.remove('active');
        });
    }

    // --------------------------------------------------------------------------
    // Image Upload Helpers (FileReader)
    // --------------------------------------------------------------------------

    function handleImageFile(file, onLoaded, onError) {
        if (!file || !file.type.startsWith('image/')) {
            if (onError) onError('Archivo no válido');
            return;
        }
        const reader = new FileReader();
        reader.onload = e => {
            const img = new Image();
            img.onload = () => onLoaded(img, e.target.result);
            img.onerror = () => { if (onError) onError('Error al procesar imagen'); };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    if (cycleImageInput) {
        cycleImageInput.addEventListener('change', e => {
            const file = e.target.files[0];
            if (!file) return;
            handleImageFile(file, (img, dataUrl) => {
                cycleImageLoaded = img;
                cycleImagePreview.src = dataUrl;
                cycleImagePreview.classList.remove('hidden');
                cycleDropzoneEmpty.classList.add('hidden');
                cycleImageClear.classList.remove('hidden');
                updateGenerateButton();
            });
        });
    }

    if (cycleImageClear) {
        cycleImageClear.addEventListener('click', e => {
            e.stopPropagation();
            cycleImageLoaded = null;
            cycleImageInput.value = '';
            cycleImagePreview.src = '';
            cycleImagePreview.classList.add('hidden');
            cycleDropzoneEmpty.classList.remove('hidden');
            cycleImageClear.classList.add('hidden');
            updateGenerateButton();
        });
    }

    if (solutionImageInput) {
        solutionImageInput.addEventListener('change', e => {
            const file = e.target.files[0];
            if (!file) return;
            handleImageFile(file, (img, dataUrl) => {
                solutionImageLoaded = img;
                solutionImagePreview.src = dataUrl;
                solutionImagePreview.classList.remove('hidden');
                solutionDropzoneEmpty.classList.add('hidden');
                solutionImageClear.classList.remove('hidden');
                updateGenerateButton();
            });
        });
    }

    if (solutionImageClear) {
        solutionImageClear.addEventListener('click', e => {
            e.stopPropagation();
            solutionImageLoaded = null;
            solutionImageInput.value = '';
            solutionImagePreview.src = '';
            solutionImagePreview.classList.add('hidden');
            solutionDropzoneEmpty.classList.remove('hidden');
            solutionImageClear.classList.add('hidden');
            updateGenerateButton();
        });
    }

    // --------------------------------------------------------------------------
    // Kit de Emojis: Render Popover y Eventos
    // --------------------------------------------------------------------------

    function renderEmojiGrid(groupName) {
        if (!emojiPickerGrid) return;
        currentEmojiGroup = groupName;
        const list = EMOJI_KIT[groupName] || [];
        emojiPickerGrid.innerHTML = list.map(em => `
            <button type="button" class="emoji-item" data-emoji="${em}">${em}</button>
        `).join('');

        emojiPickerGrid.querySelectorAll('.emoji-item').forEach(btn => {
            btn.addEventListener('click', () => {
                const selected = btn.dataset.emoji;
                if (activeEmojiTarget) {
                    const { roundIndex, slot, buttonEl } = activeEmojiTarget;
                    if (roundsData[roundIndex]) {
                        roundsData[roundIndex][slot === 'A' ? 'optA' : 'optB'].emoji = selected;
                    }
                    if (buttonEl) buttonEl.textContent = selected;
                }
                closeEmojiPicker();
                updateGenerateButton();
            });
        });
    }

    function openEmojiPicker(anchorBtn, roundIndex, slot) {
        activeEmojiTarget = { roundIndex, slot, buttonEl: anchorBtn };
        renderEmojiGrid(currentEmojiGroup);

        if (emojiPicker && emojiPicker.parentElement !== document.body) document.body.appendChild(emojiPicker);
        // Posicionar popover relativo al botón
        const rect = anchorBtn.getBoundingClientRect();
        const popW = 290;
        let left = rect.left;
        if (left + popW > window.innerWidth - 10) {
            left = window.innerWidth - popW - 10;
        }
        if (left < 10) left = 10;

        let top = rect.bottom + 6;
        if (rect.bottom + 240 > window.innerHeight) {
            top = Math.max(10, rect.top - 250);
        }

        emojiPicker.style.left = `${left}px`;
        emojiPicker.style.top = `${top}px`;
        emojiPicker.classList.remove('hidden');
    }

    function closeEmojiPicker() {
        if (emojiPicker) emojiPicker.classList.add('hidden');
        activeEmojiTarget = null;
    }

    // Tabs del popover de emojis
    emojiTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            emojiTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderEmojiGrid(tab.dataset.group);
        });
    });

    // Cerrar picker al hacer clic afuera
    document.addEventListener('click', e => {
        if (!emojiPicker || emojiPicker.classList.contains('hidden')) return;
        if (!emojiPicker.contains(e.target) && !e.target.classList.contains('emoji-btn')) {
            closeEmojiPicker();
        }
    });
    window.addEventListener('scroll', closeEmojiPicker, { passive: true });

    // --------------------------------------------------------------------------
    // Editor de Rondas: CRUD y Re-render
    // --------------------------------------------------------------------------

    function renderRounds() {
        if (!roundsList || !roundTemplate) return;
        roundsList.innerHTML = '';

        roundsData.forEach((rData, index) => {
            const clone = roundTemplate.content.cloneNode(true);
            const cardEl = clone.querySelector('.round-card');

            // Número de ronda
            const numEl = cardEl.querySelector('[data-role="num"]');
            if (numEl) numEl.textContent = (index + 1);

            // Botones de acción
            const upBtn = cardEl.querySelector('[data-action="up"]');
            const downBtn = cardEl.querySelector('[data-action="down"]');
            const delBtn = cardEl.querySelector('[data-action="delete"]');

            if (upBtn) {
                upBtn.disabled = (index === 0);
                upBtn.style.opacity = index === 0 ? '0.35' : '1';
                upBtn.addEventListener('click', () => moveRound(index, -1));
            }
            if (downBtn) {
                downBtn.disabled = (index === roundsData.length - 1);
                downBtn.style.opacity = index === roundsData.length - 1 ? '0.35' : '1';
                downBtn.addEventListener('click', () => moveRound(index, 1));
            }
            if (delBtn) {
                delBtn.disabled = (roundsData.length <= 1);
                delBtn.style.opacity = roundsData.length <= 1 ? '0.35' : '1';
                delBtn.addEventListener('click', () => deleteRound(index));
            }

            // Input Pregunta
            const qInput = cardEl.querySelector('.round-question');
            if (qInput) {
                qInput.value = rData.question;
                qInput.addEventListener('input', e => {
                    rData.question = e.target.value;
                    updateGenerateButton();
                });
            }

            // Opciones A y B
            const btnA = cardEl.querySelector('.emoji-btn[data-slot="A"]');
            const lblA = cardEl.querySelector('.option-label[data-slot="A"]');
            const btnB = cardEl.querySelector('.emoji-btn[data-slot="B"]');
            const lblB = cardEl.querySelector('.option-label[data-slot="B"]');

            if (btnA) {
                btnA.textContent = rData.optA.emoji;
                btnA.addEventListener('click', () => openEmojiPicker(btnA, index, 'A'));
            }
            if (lblA) {
                lblA.value = rData.optA.label;
                lblA.addEventListener('input', e => {
                    rData.optA.label = e.target.value;
                    updateGenerateButton();
                });
            }

            if (btnB) {
                btnB.textContent = rData.optB.emoji;
                btnB.addEventListener('click', () => openEmojiPicker(btnB, index, 'B'));
            }
            if (lblB) {
                lblB.value = rData.optB.label;
                lblB.addEventListener('input', e => {
                    rData.optB.label = e.target.value;
                    updateGenerateButton();
                });
            }

            // Selector Correcta (A o B) con name único por ronda
            const radioGroupName = `correct_round_${index}`;
            const radios = cardEl.querySelectorAll('input[type="radio"]');
            radios.forEach(radio => {
                radio.name = radioGroupName;
                if (radio.value === rData.correct) radio.checked = true;
                radio.addEventListener('change', () => {
                    rData.correct = radio.value;
                    updateGenerateButton();
                });
            });

            // Input Nota de Veredicto
            const noteInput = cardEl.querySelector('.round-note');
            if (noteInput) {
                noteInput.value = rData.note;
                noteInput.addEventListener('input', e => {
                    rData.note = e.target.value;
                });
            }

            roundsList.appendChild(cardEl);
        });

        // Advertencia si hay más de 5 rondas
        if (longCycleWarning) {
            longCycleWarning.classList.toggle('hidden', roundsData.length <= 5);
        }

        updateGenerateButton();
    }

    function addRound() {
        roundsData.push({
            question: '',
            optA: { emoji: '🎬', label: '' },
            optB: { emoji: '🎮', label: '' },
            correct: 'A',
            note: ''
        });
        renderRounds();
    }

    function deleteRound(index) {
        if (roundsData.length <= 1) return;
        roundsData.splice(index, 1);
        renderRounds();
    }

    function moveRound(index, dir) {
        const target = index + dir;
        if (target < 0 || target >= roundsData.length) return;
        const temp = roundsData[index];
        roundsData[index] = roundsData[target];
        roundsData[target] = temp;
        renderRounds();
    }

    if (addRoundBtn) {
        addRoundBtn.addEventListener('click', addRound);
    }

    // Inicializar con 1 ronda por defecto
    renderRounds();

    // --------------------------------------------------------------------------
    // Form Validation (Específica del Ciclo de Rondas)
    // --------------------------------------------------------------------------

    function validateForm() {
        const name = (creatorNameInput?.value || '').trim();
        const ig = (creatorIgInput?.value || '').trim();
        const title = (storyTitleInput?.value || '').trim(); // Respuesta oficial
        const content = (storyContentInput?.value || '').trim(); // Texto críptico
        const expl = (explanationInput?.value || '').trim();
        const time = (revealTimeInput?.value || '').trim();

        // Campos obligatorios base
        if (!name || !ig || !title || !content || !expl || !time) {
            return false;
        }

        // Modo visual: si avatar_oculto, se exige solutionImageLoaded
        const visualMode = document.querySelector('input[name="visualMode"]:checked')?.value || 'avatar_oculto';
        if (visualMode === 'avatar_oculto' && !solutionImageLoaded) {
            return false;
        }

        // Al menos 1 ronda y cada ronda debe tener pregunta y ambas etiquetas
        if (!roundsData || roundsData.length === 0) return false;
        for (const r of roundsData) {
            if (!r.question.trim() || !r.optA.label.trim() || !r.optB.label.trim()) {
                return false;
            }
        }

        return true;
    }

    function updateGenerateButton() {
        const valid = validateForm();
        if (generateBtn) generateBtn.disabled = !valid;
        if (regenerateBtn && !regenerateBtn.classList.contains('hidden')) {
            regenerateBtn.disabled = !valid;
        }
    }

    [creatorNameInput, creatorIgInput, categoryInput, storyTitleInput, storyContentInput, explanationInput, revealTimeInput].forEach(input => {
        if (input) {
            input.addEventListener('input', updateGenerateButton);
        }
    });

    // --------------------------------------------------------------------------
    // Canvas Drawing Helpers
    // --------------------------------------------------------------------------

    function createCanvas(width, height) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        return canvas;
    }

    function drawRoundedRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function wrapText(ctx, text, maxWidth, lineHeight) {
        const words = text.split(' ');
        const lines = [];
        let currentLine = '';

        words.forEach(word => {
            const testLine = currentLine ? currentLine + ' ' + word : word;
            if (ctx.measureText(testLine).width > maxWidth && currentLine) {
                lines.push(currentLine);
                currentLine = word;
            } else {
                currentLine = testLine;
            }
        });
        if (currentLine) lines.push(currentLine);
        return lines;
    }

    // --------------------------------------------------------------------------
    // Generación del Pack N+2 de Tarjetas
    // --------------------------------------------------------------------------

    function generateCards() {
        if (!validateForm()) {
            loader.classList.add('hidden');
            return;
        }

        const answer = (storyTitleInput?.value || '').trim();
        const riddle = (storyContentInput?.value || '').trim();
        const category = (categoryInput?.value || '').trim();
        const explanation = (explanationInput?.value || '').trim();
        // Sin valores predeterminados reservados: antes forzaba 'BLACK' /
        // '@amigosjugonesymas' y pedía clave sin que el usuario los escribiera.
        const creatorName = (creatorNameInput?.value || '').trim();
        const creatorIg = (creatorIgInput?.value || '').trim();
        const revealTime = (revealTimeInput?.value || '18:00').trim();

        const revealWindowVal = document.querySelector('input[name="revealWindow"]:checked')?.value;
        const revealWindow = revealWindowVal === '30' ? 30 : 60;

        const visualMode = document.querySelector('input[name="visualMode"]:checked')?.value || 'avatar_oculto';
        const showScene = document.querySelector('input[name="showScene"]:checked')?.value !== 'no';

        // Determinar imagen para el ciclo y para la solución
        let cycleImg = null;
        let solutionImg = null;

        if (visualMode === 'avatar_oculto') {
            cycleImg = null; // renderFramedImage dibujará la silueta genérica
            solutionImg = solutionImageLoaded;
        } else {
            // escena_opcional
            cycleImg = showScene ? (cycleImageLoaded || null) : null;
            solutionImg = solutionImageLoaded || cycleImg;
        }

        const aspectRatio = document.querySelector('input[name="aspectRatio"]:checked')?.value || '1:1';
        const configs = {
            '1:1': { width: 1000, height: 1000, label: 'Cuadrado 1:1' },
            '9:16': { width: 1080, height: 1920, label: 'Vertical 9:16' }
        };
        const config = configs[aspectRatio] || configs['1:1'];

        const sharedData = {
            answer,
            riddle,
            category,
            explanation,
            revealTime,
            creator: { name: creatorName, ig: creatorIg },
            images: { cycle: cycleImg, solution: solutionImg },
            assets: {
                logo: brandLogoImg,
                brandQR: brandQRImg,
                brandBlackLogo: brandBlackLogoImg,
                avatarGenerico: avatarGenericoImg // Silueta para modo avatar_oculto
            },
            rounds: roundsData
        };

        const G = window.GEEK_CARDS;
        if (!G) {
            console.error('[GeekStoriesBG] GEEK_CARDS no está cargado');
            loader.classList.add('hidden');
            return;
        }

        generatedResults = [];
        let hasOverflow = false;
        const N = roundsData.length;

        // 1..N: Tarjetas de Ronda (Apertura es la Ronda 1)
        for (let r = 1; r <= N; r++) {
            const canvas = G.renderRoundCard(config, sharedData, r);
            if (canvas._geekOverflow) hasOverflow = true;
            const label = r === 1 ? 'Apertura · Ronda 1' : `Ronda ${r} de ${N}`;
            generatedResults.push({
                canvas,
                filename: `geekstoriesbg_ronda_${r}.png`,
                label,
                stage: 'round',
                roundNum: r
            });
        }

        // N+1: Tarjeta de Cierre de Teorías
        const closingCanvas = G.renderClosingCard(config, sharedData);
        if (closingCanvas._geekOverflow) hasOverflow = true;
        generatedResults.push({
            canvas: closingCanvas,
            filename: 'geekstoriesbg_cierre.png',
            label: 'Cierre de Teorías',
            stage: 'closing'
        });

        // N+2: Tarjeta de Solución
        const solutionCanvas = G.renderSolutionCard(config, sharedData);
        if (solutionCanvas._geekOverflow) hasOverflow = true;
        generatedResults.push({
            canvas: solutionCanvas,
            filename: 'geekstoriesbg_solucion.png',
            label: 'Solución Revelada',
            stage: 'solution'
        });

        showResults(hasOverflow, aspectRatio);
    }

    // --------------------------------------------------------------------------
    // Results Display
    // --------------------------------------------------------------------------

    function buildScheduleText() {
        const N = roundsData.length;
        const lines = [];
        lines.push('📋 PLAN DE PUBLICACIÓN — GEEKSTORIES (ciclo asíncrono)');
        lines.push('');

        // Repartir el día: apertura a las 09:00, luego cada 2h, cierre 1h antes de la revelación
        const revealTime = (revealTimeInput?.value || '18:00').trim();
        const [rh, rm] = revealTime.split(':').map(Number);
        const revealMinutes = (rh || 18) * 60 + (rm || 0);
        const windowMin = document.querySelector('input[name="revealWindow"]:checked')?.value === '30' ? 30 : 60;

        const startMinutes = 9 * 60; // 09:00
        const stepMinutes = 120; // cada 2 horas
        const fmt = (mins) => {
            const h = Math.floor(mins / 60) % 24;
            const m = mins % 60;
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        };

        for (let r = 1; r <= N; r++) {
            const round = roundsData[r - 1];
            const time = fmt(startMinutes + (r - 1) * stepMinutes);
            const optA = round.optA;
            const optB = round.optB;
            const correct = round.correct === 'B' ? optB : optA;
            const wrong = round.correct === 'B' ? optA : optB;
            lines.push(`🕐 ${time} — ${r === 1 ? 'APERTURA · RONDA 1' : `RONDA ${r} DE ${N}`}`);
            lines.push(`   ¿${round.question}?`);
            lines.push(`   👍 ${optA.label}  |  ❤️ ${optB.label}`);
            if (r > 1) {
                const prevRound = roundsData[r - 2];
                const prevCorrect = prevRound.correct === 'B' ? prevRound.optB : prevRound.optA;
                const prevEmoji = prevRound.correct === 'B' ? '❤️' : '👍';
                lines.push(`   ✅ Veredicto ronda ${r - 1}: acertaron ${prevEmoji} ${prevCorrect.label}`);
            }
            lines.push('');
        }

        const closingTime = fmt(revealMinutes - windowMin);
        lines.push(`🕐 ${closingTime} — CIERRE DE TEORÍAS`);
        lines.push(`   Deja tu ÚNICA teoría antes de las ${revealTime}`);
        lines.push('');

        lines.push(`🕐 ${revealTime} — SOLUCIÓN REVELADA`);
        lines.push(`   💡 MISTERIO RESUELTO: ${(storyTitleInput?.value || '').trim().toUpperCase()}`);
        lines.push('');

        return lines.join('\n');
    }

    function showResults(hasOverflow, aspectRatio) {
        loader.classList.add('hidden');
        resultsSection.classList.remove('hidden');
        regenerateBtn.classList.remove('hidden');
        regenerateBtn.disabled = false;

        // Aviso no bloqueante si el contenido excede el alto en 1:1
        const existingNotice = document.getElementById('geekOverflowNotice');
        if (existingNotice) existingNotice.remove();
        if (hasOverflow && aspectRatio === '1:1') {
            const notice = document.createElement('div');
            notice.id = 'geekOverflowNotice';
            notice.className = 'geek-overflow-notice';
            notice.innerHTML = '⚠️ El contenido de algunas tarjetas es muy alto para formato 1:1. Prueba con <strong>9:16 Vertical</strong> para más aire.';
            resultsSection.insertBefore(notice, resultsSection.firstChild);
        }

        cardsGrid.innerHTML = generatedResults.map((result, index) => `
      <div class="result-card" data-index="${index}">
        <div class="card-image-wrap">
          <img src="${result.canvas.toDataURL('image/png')}" alt="${result.label}" class="card-img">
        </div>
        <div class="card-body">
          <div class="card-info">
            <div class="card-title">${result.label}</div>
            <div class="card-filename">${result.filename}</div>
          </div>
          <a href="${result.canvas.toDataURL('image/png')}" download="${result.filename}" class="btn-download-card">
            📥 Descargar PNG
          </a>
        </div>
      </div>
    `).join('');

        downloadAllBtn.onclick = () => {
            generatedResults.forEach(result => {
                const link = document.createElement('a');
                link.href = result.canvas.toDataURL('image/png');
                link.download = result.filename;
                link.click();
            });
        };

        // Bloque "copy para programar" (se crea dinámicamente)
        const existingCopy = document.getElementById('geekScheduleBlock');
        if (existingCopy) existingCopy.remove();

        const copyBlock = document.createElement('div');
        copyBlock.id = 'geekScheduleBlock';
        copyBlock.className = 'geek-schedule-block';
        copyBlock.innerHTML = `
      <div class="geek-schedule-head">
        <h3>📋 Copia el plan para programar el día</h3>
        <p class="section-subtitle">Texto listo para pegar en tu app de programación (WhatsApp Business, Buffer, etc.).</p>
      </div>
      <textarea id="geekScheduleText" class="geek-schedule-text" rows="8" readonly></textarea>
      <button id="geekCopyBtn" class="btn-primary" type="button">📋 Copiar plan</button>
    `;
        resultsSection.appendChild(copyBlock);

        const scheduleText = document.getElementById('geekScheduleText');
        if (scheduleText) scheduleText.value = buildScheduleText();

        const copyBtn = document.getElementById('geekCopyBtn');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                if (scheduleText) {
                    scheduleText.select();
                    scheduleText.setSelectionRange(0, 99999);
                    try {
                        navigator.clipboard.writeText(scheduleText.value).then(() => {
                            copyBtn.textContent = '✅ ¡Copiado!';
                            setTimeout(() => { copyBtn.textContent = '📋 Copiar plan'; }, 2000);
                        });
                    } catch (e) {
                        document.execCommand('copy');
                        copyBtn.textContent = '✅ ¡Copiado!';
                        setTimeout(() => { copyBtn.textContent = '📋 Copiar plan'; }, 2000);
                    }
                }
            });
        }
    }

    // --------------------------------------------------------------------------
    // Event Listeners
    // --------------------------------------------------------------------------

    if (generateBtn) {
        generateBtn.addEventListener('click', async () => {
            const creatorName = creatorNameInput ? creatorNameInput.value.trim() : '';
            const creatorIg = creatorIgInput ? creatorIgInput.value.trim() : '';

            const isAuthorized = await checkProtectedNameAccess(creatorName, creatorIg);
            if (!isAuthorized) return;

            loader.classList.remove('hidden');
            resultsSection.classList.add('hidden');
            requestAnimationFrame(() => {
                setTimeout(generateCards, 100);
            });
        });
    }

    if (regenerateBtn) {
        regenerateBtn.addEventListener('click', async () => {
            const creatorName = creatorNameInput ? creatorNameInput.value.trim() : '';
            const creatorIg = creatorIgInput ? creatorIgInput.value.trim() : '';

            const isAuthorized = await checkProtectedNameAccess(creatorName, creatorIg);
            if (!isAuthorized) return;

            loader.classList.remove('hidden');
            resultsSection.classList.add('hidden');
            requestAnimationFrame(() => {
                setTimeout(generateCards, 100);
            });
        });
    }

    if (clearAllBtn) {
        clearAllBtn.addEventListener('click', () => {
            if (creatorNameInput) creatorNameInput.value = '';
            if (creatorIgInput) creatorIgInput.value = '';
            if (categoryInput) categoryInput.value = '';
            if (storyTitleInput) storyTitleInput.value = '';
            if (storyContentInput) storyContentInput.value = '';
            if (explanationInput) explanationInput.value = '';
            if (revealTimeInput) revealTimeInput.value = '';

            // Clear images
            cycleImageLoaded = null;
            if (cycleImageInput) cycleImageInput.value = '';
            if (cycleImagePreview) {
                cycleImagePreview.src = '';
                cycleImagePreview.classList.add('hidden');
            }
            if (cycleDropzoneEmpty) cycleDropzoneEmpty.classList.remove('hidden');
            if (cycleImageClear) cycleImageClear.classList.add('hidden');

            solutionImageLoaded = null;
            if (solutionImageInput) solutionImageInput.value = '';
            if (solutionImagePreview) {
                solutionImagePreview.src = '';
                solutionImagePreview.classList.add('hidden');
            }
            if (solutionDropzoneEmpty) solutionDropzoneEmpty.classList.remove('hidden');
            if (solutionImageClear) solutionImageClear.classList.add('hidden');

            // Reset rounds to default 1 round
            roundsData = [
                {
                    question: '',
                    optA: { emoji: '🎬', label: '' },
                    optB: { emoji: '🎮', label: '' },
                    correct: 'A',
                    note: ''
                }
            ];
            renderRounds();

            if (resultsSection) resultsSection.classList.add('hidden');
            if (regenerateBtn) regenerateBtn.classList.add('hidden');
            updateGenerateButton();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // Set current year in footer
    const currentYearEl = document.getElementById('currentYear');
    if (currentYearEl) {
        currentYearEl.textContent = new Date().getFullYear();
    }
});
