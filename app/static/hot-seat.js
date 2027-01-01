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
    const pieces = pieceMap(state.fen);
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
            if (selectedSquare && state.legal_destinations[selectedSquare]?.includes(squareName)) {
                square.classList.add(pieces[squareName] ? 'capture-hint' : 'move-hint');
            }

            const piece = pieces[squareName];
            if (piece) {
                const element = document.createElement('span');
                element.className = `piece ${piece === piece.toUpperCase() ? 'white' : 'black'}`;
                element.textContent = PIECES[piece];
                element.draggable = true;
                element.dataset.square = squareName;
                element.setAttribute('aria-label', `${piece === piece.toUpperCase() ? 'White' : 'Black'} piece on ${squareName}`);
                element.addEventListener('dragstart', (event) => {
                    selectedSquare = squareName;
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', squareName);
                    renderBoard();
                });
                square.append(element);
            }

            square.addEventListener('click', () => handleSquareClick(squareName));
            square.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handleSquareClick(squareName);
                }
            });
            square.addEventListener('dragover', (event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
            });
            square.addEventListener('drop', (event) => {
                event.preventDefault();
                const source = event.dataTransfer.getData('text/plain');
                if (source) submitMove(source, squareName);
            });
            board.append(square);
        });
    });
}

function handleSquareClick(squareName) {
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

    if (state.legal_destinations[selectedSquare]?.includes(squareName)) {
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
        rowElement.innerHTML = `<span class="move-number">${row.number}.</span><span class="move">${row.white}</span><span class="move">${row.black || ''}</span>`;
        log.append(rowElement);
    });
    log.scrollTop = log.scrollHeight;
}

async function submitMove(from, to) {
    const piece = pieceMap(state.fen)[from];
    let promotion = null;
    if (piece?.toLowerCase() === 'p' && (to.endsWith('8') || to.endsWith('1'))) {
        promotion = window.prompt('Promote to: queen (q), rook (r), bishop (b), knight (n)', 'q')?.toLowerCase() || 'q';
    }

    const endpoint = gameMode === 'engine'
        ? '/api/games/engine/moves'
        : '/api/games/hot-seat/moves';
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({from, to, promotion})
    });
    const payload = await response.json();

    if (!payload.accepted) {
        selectedSquare = null;
        showStatus(payload.reason || 'Illegal move');
        renderBoard();
        return;
    }

    selectedSquare = null;
    state = payload;
    if (autoFlip) boardFlipped = state.turn === 'black';
    showStatus(`Move played: ${payload.san}`);
    renderBoard();
    renderMoves();
}

async function loadGame() {
    const response = await fetch('/api/games/hot-seat');
    state = await response.json();
    state.players = {
        white: {name: 'White', rating: '—'},
        black: {name: 'Black', rating: '—'}
    };
    selectedSquare = null;
    boardFlipped = autoFlip && state.turn === 'black';
    renderBoard();
    renderMoves();
}

async function newGame() {
    const endpoint = gameMode === 'engine' ? '/api/games/engine' : '/api/games/hot-seat';
    const response = await fetch(endpoint, {method: 'POST'});
    state = await response.json();
    state.players = {
        white: {name: 'White', rating: '—'},
        black: {name: 'Black', rating: '—'}
    };
    selectedSquare = null;
    boardFlipped = autoFlip && state.turn === 'black';
    showStatus('New hot-seat game');
    renderBoard();
    renderMoves();
}

async function undoMove() {
    const endpoint = gameMode === 'engine'
        ? '/api/games/engine/undo'
        : '/api/games/hot-seat/undo';
    const response = await fetch(endpoint, {method: 'POST'});
    const payload = await response.json();
    payload.players = state.players;
    state = payload;
    selectedSquare = null;
    if (autoFlip) boardFlipped = state.turn === 'black';
    showStatus(payload.accepted ? 'Move undone' : payload.reason);
    renderBoard();
    renderMoves();
}

function showStatus(message) {
    const status = document.querySelector('#game-status');
    status.textContent = message;
}

loadGame().then(() => {
    document.querySelector('#new-game').addEventListener('click', newGame);
    document.querySelector('#undo-move').addEventListener('click', undoMove);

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
    document.querySelector('#engine-game').addEventListener('click', async () => {
        const response = await fetch('/api/games/engine', {method: 'POST'});
        if (!response.ok) {
            showStatus('Unable to start Stockfish game');
            return;
        }
        state = await response.json();
        state.players = {
            white: {name: 'You', rating: '—'},
            black: {name: 'Stockfish', rating: '—'}
        };
        gameMode = 'engine';
        selectedSquare = null;
        boardFlipped = false;
        showStatus('Playing against Stockfish');
        renderBoard();
        renderMoves();
    });
    renderBoard();
}).catch((error) => showStatus(error.message));
