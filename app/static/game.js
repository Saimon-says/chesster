const PIECES = {
    'P': '♙', 'N': '♘', 'B': '♗', 'R': '♖', 'Q': '♕', 'K': '♔',
    'p': '♟', 'n': '♞', 'b': '♝', 'r': '♜', 'q': '♛', 'k': '♚'
};

const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
let state = null;
let positionIndex = 0;

function pieceMap(fen) {
    const map = {};
    const [placement] = fen.split(' ');
    const rows = placement.split('/');

    rows.forEach((row, rowIndex) => {
        let fileIndex = 0;
        for (const char of row) {
            if (/\d/.test(char)) {
                fileIndex += Number(char);
            } else {
                const square = `${files[fileIndex]}${8 - rowIndex}`;
                map[square] = char;
                fileIndex += 1;
            }
        }
    });
    return map;
}

function renderBoard() {
    const board = document.querySelector('#board');
    const pieces = pieceMap(state.positions[positionIndex].fen);
    board.replaceChildren();

    for (let rank = 8; rank >= 1; rank -= 1) {
        for (let fileIndex = 0; fileIndex < 8; fileIndex += 1) {
            const file = files[fileIndex];
            const squareName = `${file}${rank}`;
            const square = document.createElement('div');
            const isLight = (rank + fileIndex) % 2 === 1;
            square.className = `square ${isLight ? 'light' : 'dark'}`;
            square.dataset.square = squareName;

            if (fileIndex === 0) {
                const rankLabel = document.createElement('span');
                rankLabel.className = 'coordinate rank';
                rankLabel.textContent = rank;
                square.append(rankLabel);
            }
            if (rank === 1) {
                const fileLabel = document.createElement('span');
                fileLabel.className = 'coordinate file';
                fileLabel.textContent = file;
                square.append(fileLabel);
            }

            const piece = pieces[squareName];
            if (piece) {
                const pieceElement = document.createElement('span');
                pieceElement.className = `piece ${piece === piece.toUpperCase() ? 'white' : 'black'}`;
                pieceElement.textContent = PIECES[piece];
                pieceElement.setAttribute('aria-label', `${piece === piece.toUpperCase() ? 'White' : 'Black'} piece on ${squareName}`);
                square.append(pieceElement);
            }
            board.append(square);
        }
    }

    updateNavigation();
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
        if (row.black) {
            black.append(createMoveButton(row.black, row.number * 2));
        }

        rowElement.append(number, white, black);
        log.append(rowElement);
    });
}

function createMoveButton(san, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = san;
    button.dataset.position = index;
    if (positionIndex === index) button.classList.add('active');
    button.addEventListener('click', () => {
        positionIndex = index;
        renderBoard();
        renderMoves();
    });
    return button;
}

function updateNavigation() {
    const first = document.querySelector('[data-nav="first"]');
    const previous = document.querySelector('[data-nav="previous"]');
    const next = document.querySelector('[data-nav="next"]');
    const last = document.querySelector('[data-nav="last"]');

    first.disabled = positionIndex === 0;
    previous.disabled = positionIndex === 0;
    next.disabled = positionIndex === state.positions.length - 1;
    last.disabled = positionIndex === state.positions.length - 1;

    document.querySelectorAll('.move-row').forEach((row) => row.classList.remove('current'));
}

async function initialize() {
    const response = await fetch('/api/game/sample');
    if (!response.ok) throw new Error('Unable to load game');
    state = await response.json();

    document.querySelector('#white-name').textContent = state.players.white.name;
    document.querySelector('#white-rating').textContent = state.players.white.rating;
    document.querySelector('#black-name').textContent = state.players.black.name;
    document.querySelector('#black-rating').textContent = state.players.black.rating;

    positionIndex = state.positions.length - 1;
    renderBoard();
    renderMoves();

    document.querySelector('[data-nav="first"]').addEventListener('click', () => goToPosition(0));
    document.querySelector('[data-nav="previous"]').addEventListener('click', () => goToPosition(positionIndex - 1));
    document.querySelector('[data-nav="next"]').addEventListener('click', () => goToPosition(positionIndex + 1));
    document.querySelector('[data-nav="last"]').addEventListener('click', () => goToPosition(state.positions.length - 1));
}

function goToPosition(index) {
    positionIndex = Math.max(0, Math.min(index, state.positions.length - 1));
    renderBoard();
    renderMoves();
}

initialize().catch((error) => {
    document.querySelector('#board').textContent = error.message;
});
