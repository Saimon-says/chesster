const PIECES = {
    P: '♙', N: '♘', B: '♗', R: '♖', Q: '♕', K: '♔',
    p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚'
};

const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
let state = null;
let selectedSquare = null;
let boardFlipped = false;
let autoFlip = true;
let gameMode = 'hot-seat';
let replayIndex = null;
let pointerDrag = null;
let ignoreClickUntil = 0;
let lastShownResult = null;
let localClockSnapshot = null;
let localClockStartedAt = null;
let engineThinking = false;

const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function pieceMap(fen) {
    const map = {};
    fen.split(' ')[0].split('/').forEach((row, rowIndex) => {
        let fileIndex = 0;
        for (const char of row) {
            if (/\d/.test(char)) fileIndex += Number(char);
            else {
                map[`${files[fileIndex]}${8 - rowIndex}`] = char;
                fileIndex += 1;
            }
        }
    });
    return map;
}

function renderBoard() {
    const board = document.querySelector('#board');
    const position = displayedPosition();
    const pieces = pieceMap(position?.fen || INITIAL_FEN);
    board.replaceChildren();

    const ranks = boardFlipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
    const visualFiles = boardFlipped ? [...files].reverse() : files;

    ranks.forEach((rank) => {
        visualFiles.forEach((file, fileIndex) => {
            const squareName = `${file}${rank}`;
            const actualFileIndex = files.indexOf(file);
            const isLight = (rank + actualFileIndex) % 2 === 1;
            const square = document.createElement('div');
            square.className = `square ${isLight ? 'light' : 'dark'}`;
            square.dataset.square = squareName;
            square.setAttribute('role', 'gridcell');
            square.tabIndex = 0;

            if (fileIndex === 0) {
                const rankLabel = document.createElement('span');
                rankLabel.className = 'coordinate rank';
                rankLabel.textContent = rank;
                square.append(rankLabel);
            }

            const isBottomFile = boardFlipped ? rank === 1 : rank === 1;
            if (isBottomFile && ((boardFlipped && fileIndex === 7) || (!boardFlipped && fileIndex === 7))) {
                const fileLabel = document.createElement('span');
                fileLabel.className = 'coordinate file';
                fileLabel.textContent = file;
                square.append(fileLabel);
            }

            if (selectedSquare === squareName) square.classList.add('selected');
            if (selectedSquare && position.legal_destinations[selectedSquare]?.includes(squareName)) {
                square.classList.add(pieces[squareName] ? 'capture-hint' : 'move-hint');
            }

            const piece = pieces[squareName];
            if (piece) {
                const element = document.createElement('span');
                element.className = `piece ${piece === piece.toUpperCase() ? 'white' : 'black'}`;
                element.textContent = PIECES[piece];
                element.draggable = false;
                element.dataset.square = squareName;
                element.setAttribute('aria-label', `${piece === piece.toUpperCase() ? 'White' : 'Black'} piece on ${squareName}`);
                element.addEventListener('pointerdown', (event) => beginPointerDrag(event, squareName, element));
                element.addEventListener('pointermove', movePointerDrag);
                element.addEventListener('pointerup', endPointerDrag);
                element.addEventListener('pointercancel', cancelPointerDrag);
                square.append(element);
            }

            square.addEventListener('click', () => handleSquareClick(squareName));
            square.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handleSquareClick(squareName);
                }
            });
            board.append(square);
        });
    });
    renderCapturedPieces();
}

function displayedPosition() {
    if (replayIndex !== null && state.positions) {
        return state.positions[replayIndex];
    }
    return {
        fen: state.fen,
        turn: state.turn,
        legal_destinations: state.legal_destinations,
    };
}

function handleSquareClick(squareName) {
    if (engineThinking) {
        showStatus('Stockfish is calculating');
        return;
    }

    if (Date.now() < ignoreClickUntil) return;
    if (replayIndex !== null && replayIndex !== state.positions.length - 1) {
        showStatus('Use Last move to return to live play');
        return;
    }

    const pieces = pieceMap(state.fen);

    if (!selectedSquare) {
        const piece = pieces[squareName];
        if (!piece) return;
        const belongsToTurn = state.turn === 'white'
            ? piece === piece.toUpperCase()
            : piece === piece.toLowerCase();
        if (belongsToTurn) {
            selectedSquare = squareName;
            renderBoard();
        }
        return;
    }

    if (selectedSquare === squareName) {
        selectedSquare = null;
        renderBoard();
        return;
    }

    if (displayedPosition().legal_destinations[selectedSquare]?.includes(squareName)) {
        submitMove(selectedSquare, squareName);
    } else {
        const piece = pieces[squareName];
        const belongsToTurn = state.turn === 'white'
            ? piece === piece.toUpperCase()
            : piece === piece.toLowerCase();
        selectedSquare = belongsToTurn ? squareName : null;
        renderBoard();
    }
}

function renderMoves() {
    const log = document.querySelector('#move-log');
    log.replaceChildren();

    state.moves.forEach((row) => {
        const rowElement = document.createElement('div');
        rowElement.className = 'move-row';

        const number = document.createElement('span');
        number.className = 'move-number';
        number.textContent = `${row.number}.`;

        const white = document.createElement('span');
        white.className = 'move';
        white.append(createMoveButton(row.white, (row.number - 1) * 2 + 1));

        const black = document.createElement('span');
        black.className = 'move';
        if (row.black) black.append(createMoveButton(row.black, row.number * 2));

        const rowPly = (row.number - 1) * 2;
        if (replayIndex === rowPly + 1 || replayIndex === rowPly + 2) {
            rowElement.classList.add('current');
        }

        rowElement.append(number, white, black);
        log.append(rowElement);
    });
    log.scrollTop = log.scrollHeight;
    requestAnimationFrame(() => {
        log.querySelector('.move-row.current')?.scrollIntoView({block: 'nearest'});
    });
}

function createMoveButton(san, ply) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = san;
    if (replayIndex === ply) button.classList.add('active');
    button.addEventListener('click', () => goToPosition(ply));
    return button;
}

function goToPosition(ply) {
    if (!state.positions?.length) return;
    replayIndex = Math.max(0, Math.min(ply, state.positions.length - 1));
    selectedSquare = null;
    showStatus(replayIndex === state.positions.length - 1
        ? 'Live position'
        : `Viewing move ${replayIndex} of ${state.positions.length - 1}`);
    renderBoard();
    renderMoves();
    updateReplayButtons();
    showGameResult();
}

function getCurrentReplayIndex() {
    const lastIndex = state.positions?.length ? state.positions.length - 1 : 0;
    if (replayIndex === null) return lastIndex;
    return Math.max(0, Math.min(replayIndex, lastIndex));
}

function updateReplayButtons() {
    const lastIndex = state.positions?.length ? state.positions.length - 1 : 0;
    const current = getCurrentReplayIndex();
    document.querySelectorAll('[data-nav]').forEach((button) => {
        const action = button.dataset.nav;
        button.disabled = action === 'first'
            ? current === 0
            : action === 'previous'
                ? current === 0
                : action === 'next'
                    ? current === lastIndex
                    : action === 'last'
                        ? current === lastIndex
                        : false;
    });
}

async function submitMove(from, to) {
    if (engineThinking) return;

    const piece = pieceMap(state.fen)[from];
    let promotion = null;
    if (piece?.toLowerCase() === 'p' && (to.endsWith('8') || to.endsWith('1'))) {
        promotion = window.prompt('Promote to: queen (q), rook (r), bishop (b), knight (n)', 'q')?.toLowerCase() || 'q';
    }

    const endpoint = gameMode === 'engine'
        ? '/api/games/engine/moves'
        : '/api/games/hot-seat/moves';
    if (gameMode === 'engine') {
        engineThinking = true;
        showStatus('Stockfish is calculating…');
        document.querySelector('#board')?.classList.add('engine-thinking');
    }
    let payload;
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            credentials: 'same-origin',
            cache: 'no-store',
            body: JSON.stringify({from, to, promotion})
        });
        try {
            payload = await response.json();
        } catch (error) {
            throw new Error(`Server returned HTTP ${response.status}`);
        }
    } catch (error) {
        engineThinking = false;
        document.querySelector('#board')?.classList.remove('engine-thinking');
        showStatus('Unable to contact the game server');
        return;
    }
    engineThinking = false;
    document.querySelector('#board')?.classList.remove('engine-thinking');

    if (!payload.accepted && payload.human_move) {
        state = payload;
        replayIndex = state.positions?.length ? state.positions.length - 1 : null;
        syncLocalClocks();
        showStatus(`Human move accepted. ${payload.reason}`);
        renderBoard();
        renderMoves();
        updateReplayButtons();
        return;
    }

    if (!payload.accepted) {
        selectedSquare = null;
        showStatus(payload.reason || 'Illegal move');
        renderBoard();
        return;
    }

    selectedSquare = null;
    replayIndex = null;
    state = payload;
    replayIndex = state.positions?.length ? state.positions.length - 1 : null;
    if (autoFlip) boardFlipped = state.turn === 'black';
    syncLocalClocks();
    showStatus(payload.engine_move
        ? `You played ${payload.san}; Stockfish played ${payload.engine_move}`
        : `Move played: ${payload.san}`);
    renderBoard();
    renderMoves();
    updateReplayButtons();
    showGameResult();
}

async function loadGame() {
    let response;
    try {
        response = await fetch('/api/games/hot-seat');
        if (!response.ok) throw new Error('Unable to load hot-seat game');
        state = await response.json();
    } catch (error) {
        state = {
            fen: INITIAL_FEN,
            turn: 'white',
            move_history: [],
            moves: [],
            positions: [{ply: 0, fen: INITIAL_FEN, san: null, turn: 'white', legal_destinations: {}}],
            legal_destinations: {},
            captured_by_white: [],
            captured_by_black: [],
            material: {white: 0, black: 0, advantage_white: 0, advantage_black: 0},
            clocks: {white: 600, black: 600},
            active_clock: 'white',
            game_over: false,
        };
    }
    state.players = {
        white: {name: state.white_name || 'White', rating: '—'},
        black: {name: state.black_name || 'Black', rating: '—'}
    };
    document.querySelector('#white-name').textContent = state.players.white.name;
    document.querySelector('#black-name').textContent = state.players.black.name;
    selectedSquare = null;
    replayIndex = state.positions?.length ? state.positions.length - 1 : null;
    boardFlipped = autoFlip && state.turn === 'black';
    syncLocalClocks();
    renderBoard();
    renderMoves();
    updateReplayButtons();
    showGameResult();
}

async function newGame() {
    const endpoint = gameMode === 'engine' ? '/api/games/engine' : '/api/games/hot-seat';
    lastShownResult = null;
    const response = await fetch(endpoint, {method: 'POST'});
    state = await response.json();
    state.players = {
        white: {name: 'White', rating: '—'},
        black: {name: 'Black', rating: '—'}
    };
    selectedSquare = null;
    replayIndex = state.positions?.length ? state.positions.length - 1 : null;
    boardFlipped = autoFlip && state.turn === 'black';
    syncLocalClocks();
    showStatus('New hot-seat game');
    renderBoard();
    renderMoves();
    updateReplayButtons();
}

async function undoMove() {
    const endpoint = gameMode === 'engine'
        ? '/api/games/engine/undo'
        : '/api/games/hot-seat/undo';
    const response = await fetch(endpoint, {method: 'POST'});
    const payload = await response.json();
    payload.players = state.players;
    selectedSquare = null;
    state = payload;
    replayIndex = state.positions?.length ? state.positions.length - 1 : null;
    if (autoFlip) boardFlipped = state.turn === 'black';
    syncLocalClocks();
    showStatus(payload.accepted ? 'Move undone' : payload.reason);
}

function renderCapturedPieces() {
    if (!state) return;

    const position = replayIndex !== null && state.positions
        ? state.positions[replayIndex]
        : state;
    const whiteElement = document.querySelector('#white-captured');
    const blackElement = document.querySelector('#black-captured');
    const whitePieces = position.captured_by_white || [];
    const blackPieces = position.captured_by_black || [];

    const pieceText = (pieces, capturedAsWhite) => pieces.map((piece) => {
        const symbol = PIECES[capturedAsWhite ? piece.toUpperCase() : piece];
        return symbol || '';
    }).join(' ');

    const whiteAdvantage = position.material?.advantage_white || 0;
    const blackAdvantage = position.material?.advantage_black || 0;
    whiteElement.textContent = pieceText(whitePieces, false);
    blackElement.textContent = pieceText(blackPieces, true);
    if (whiteAdvantage > 0) whiteElement.textContent += ` +${whiteAdvantage}`;
    if (blackAdvantage > 0) blackElement.textContent += ` +${blackAdvantage}`;
    whiteElement.title = `White captured material: ${position.material?.white || 0}`;
    blackElement.title = `Black captured material: ${position.material?.black || 0}`;
}

function showStatus(message) {
    const status = document.querySelector('#game-status');
    status.textContent = message;
}

function showGameResult() {
    if (!state?.game_over) return;
    if (replayIndex !== null && replayIndex !== state.positions.length - 1) return;

    const resultKey = `${state.result}:${state.move_count}`;
    if (lastShownResult === resultKey) return;
    lastShownResult = resultKey;

    const dialog = document.querySelector('#game-result');
    document.querySelector('#game-result-title').textContent = state.result_title;
    document.querySelector('#game-result-reason').textContent = state.result_reason;
    document.querySelector('#game-result-summary').textContent = `${state.move_count} moves · ${state.full_moves} full moves`;
    document.querySelector('.board-wrap')?.classList.add('game-ended');

    if (!dialog.open) dialog.showModal();
}

function closeGameResult() {
    document.querySelector('.board-wrap')?.classList.remove('game-ended');
    const dialog = document.querySelector('#game-result');
    if (dialog.open) dialog.close();
}

function formatClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
        : `${minutes}:${String(secs).padStart(2, '0')}`;
}

function syncLocalClocks() {
    if (!state?.clocks) return;
    localClockSnapshot = {...state.clocks};
    localClockStartedAt = Date.now();
    renderClocks();
}

function renderClocks() {
    if (!localClockSnapshot) return;
    const elapsed = localClockStartedAt ? (Date.now() - localClockStartedAt) / 1000 : 0;
    const clocks = {...localClockSnapshot};
    if (!state.game_over && replayIndex === (state.positions?.length ? state.positions.length - 1 : null)) {
        clocks[state.active_clock] = Math.max(0, clocks[state.active_clock] - elapsed);
    }

    const whiteElement = document.querySelector('#white-clock');
    const blackElement = document.querySelector('#black-clock');
    if (whiteElement) {
        whiteElement.textContent = formatClock(clocks.white);
        whiteElement.classList.toggle('active-clock', state.active_clock === 'white' && !state.game_over);
    }
    if (blackElement) {
        blackElement.textContent = formatClock(clocks.black);
        blackElement.classList.toggle('active-clock', state.active_clock === 'black' && !state.game_over);
    }
}

setInterval(renderClocks, 250);

loadGame().then(() => {
    document.querySelector('#new-game').addEventListener('click', () => {
        document.querySelector('#new-game-dialog').showModal();
    });

    document.querySelector('#cancel-new-game').addEventListener('click', () => {
        document.querySelector('#new-game-dialog').close();
    });

    document.querySelector('#new-game-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const setup = {
            mode: form.get('mode'),
            human_color: form.get('human_color'),
            white_name: form.get('white_name').trim() || 'White',
            black_name: form.get('black_name').trim() || 'Black',
            time_seconds: Number(form.get('time_seconds')),
            increment_seconds: Number(form.get('increment_seconds')),
            difficulty: Number(form.get('difficulty')),
        };
        gameMode = setup.mode;
        autoFlip = document.querySelector('#setup-auto-flip').checked;
        localStorage.setItem('chesster-auto-flip', String(autoFlip));

        const endpoint = setup.mode === 'engine' ? '/api/games/engine' : '/api/games/hot-seat';
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(setup),
        });
        if (!response.ok) {
            showStatus('Unable to start configured game');
            return;
        }

        state = await response.json();
        state.players = {
            white: {name: state.white_name || 'White', rating: '—'},
            black: {name: state.black_name || 'Black', rating: '—'},
        };
        document.querySelector('#white-name').textContent = state.players.white.name;
        document.querySelector('#black-name').textContent = state.players.black.name;
        selectedSquare = null;
        replayIndex = state.positions?.length ? state.positions.length - 1 : null;
        boardFlipped = autoFlip && state.turn === 'black';
        syncLocalClocks();
        document.querySelector('#new-game-dialog').close();
        showStatus(setup.mode === 'engine' ? 'Playing against Stockfish' : 'New hot-seat game');
        renderBoard();
        renderMoves();
        updateReplayButtons();
    });

    document.querySelector('#review-result').addEventListener('click', () => {
        closeGameResult();
        goToPosition(state.positions.length - 1);
    });
    document.querySelector('#new-result').addEventListener('click', async () => {
        closeGameResult();
        lastShownResult = null;
        await newGame();
    });

    const autoFlipCheckbox = document.querySelector('#auto-flip');
    autoFlipCheckbox.checked = localStorage.getItem('chesster-auto-flip') !== 'false';
    autoFlip = autoFlipCheckbox.checked;
    boardFlipped = autoFlip && state.turn === 'black';
    autoFlipCheckbox.addEventListener('change', () => {
        autoFlip = autoFlipCheckbox.checked;
        localStorage.setItem('chesster-auto-flip', String(autoFlip));
        if (autoFlip) boardFlipped = state.turn === 'black';
        renderBoard();
    });

    document.querySelector('#flip-board').addEventListener('click', () => {
        boardFlipped = !boardFlipped;
        renderBoard();
    });
    document.querySelector('#engine-game').addEventListener('click', () => {
        document.querySelector('#setup-mode').value = 'engine';
        document.querySelector('#new-game-dialog').showModal();
    });
    document.querySelector('[data-nav="first"]').addEventListener('click', () => goToPosition(0));
    document.querySelector('[data-nav="previous"]').addEventListener('click', () => goToPosition(getCurrentReplayIndex() - 1));
    document.querySelector('[data-nav="next"]').addEventListener('click', () => goToPosition(getCurrentReplayIndex() + 1));
    document.querySelector('[data-nav="last"]').addEventListener('click', () => goToPosition(state.positions.length - 1));
    updateReplayButtons();
    renderBoard();
}).catch((error) => showStatus(error.message));

function clearDragHighlights() {
    document.querySelectorAll('.square').forEach((square) => {
        square.classList.remove('selected', 'move-hint', 'capture-hint');
    });
}

function updateDragHighlights(squareName) {
    const position = displayedPosition();
    const pieces = pieceMap(position.fen);
    document.querySelectorAll('.square').forEach((square) => {
        square.classList.remove('selected', 'move-hint', 'capture-hint');
        if (square.dataset.square === squareName) {
            square.classList.add('selected');
        }
        if (position.legal_destinations[squareName]?.includes(square.dataset.square)) {
            square.classList.add(pieces[square.dataset.square] ? 'capture-hint' : 'move-hint');
        }
    });
}

function beginPointerDrag(event, squareName, element) {
    if (engineThinking) {
        showStatus('Stockfish is calculating');
        return;
    }

    if (replayIndex !== null && replayIndex !== state.positions.length - 1) {
        showStatus('Use Last move to return to live play');
        return;
    }

    const piece = pieceMap(state.fen)[squareName];
    if (!piece) return;
    const belongsToTurn = state.turn === 'white'
        ? piece === piece.toUpperCase()
        : piece === piece.toLowerCase();
    if (!belongsToTurn) return;

    event.preventDefault();
    element.setPointerCapture(event.pointerId);
    selectedSquare = squareName;
    updateDragHighlights(squareName);
    pointerDrag = {
        pointerId: event.pointerId,
        from: squareName,
        element,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
    };
    element.classList.add('dragging');
}

function movePointerDrag(event) {
    if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
    const dx = event.clientX - pointerDrag.startX;
    const dy = event.clientY - pointerDrag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) pointerDrag.moved = true;
    if (pointerDrag.moved) {
        pointerDrag.element.style.transform = `translate(${dx}px, ${dy}px)`;
        pointerDrag.element.style.zIndex = '20';
    }
}

function endPointerDrag(event) {
    if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;

    const drag = pointerDrag;
    pointerDrag = null;
    drag.element.style.transform = '';
    drag.element.style.zIndex = '';
    drag.element.classList.remove('dragging');

    if (!drag.moved) {
        ignoreClickUntil = Date.now() + 400;
        return;
    }

    ignoreClickUntil = Date.now() + 400;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.square');
    if (target && target.dataset.square !== drag.from) {
        submitMove(drag.from, target.dataset.square);
    } else {
        selectedSquare = null;
        clearDragHighlights();
    }
}

function cancelPointerDrag() {
    if (!pointerDrag) return;
    pointerDrag.element.style.transform = '';
    pointerDrag.element.style.zIndex = '';
    pointerDrag.element.classList.remove('dragging');
    pointerDrag = null;
    selectedSquare = null;
    clearDragHighlights();
}
