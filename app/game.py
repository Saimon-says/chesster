import time
import chess


PIECE_VALUES = {"p": 1, "n": 3, "b": 3, "r": 5, "q": 9, "k": 0}


class HotSeatGame:
    """Server-authoritative in-memory chess game for local hot-seat play."""

    def __init__(self, fen=None, move_history=None, start_fen=None, mode="hot-seat",
                 white_name="White", black_name="Black", human_color="white",
                 time_seconds=600, increment_seconds=0, difficulty=5,
                 clocks=None, last_move_at=None):
        self.board = chess.Board(fen) if fen else chess.Board()
        self.start_fen = start_fen or (fen or chess.Board().fen())
        self.move_history = list(move_history or [])
        self.mode = mode
        self.white_name = white_name
        self.black_name = black_name
        self.human_color = human_color
        self.time_seconds = max(60, int(time_seconds))
        self.increment_seconds = max(0, int(increment_seconds))
        self.difficulty = max(1, min(20, int(difficulty)))
        self.clocks = clocks or {"white": float(self.time_seconds), "black": float(self.time_seconds)}
        self.last_move_at = last_move_at or time.time()

    def capture_summary(self, move_history=None):
        board = chess.Board(self.start_fen)
        captured_by = {"white": [], "black": []}

        history = move_history if move_history is not None else self.move_history
        for san in history:
            move = board.parse_san(san)
            captured_square = move.to_square
            if board.is_en_passant(move):
                captured_square = move.to_square - 8 if board.turn == chess.WHITE else move.to_square + 8
            captured_piece = board.piece_at(captured_square)
            if board.is_capture(move) and captured_piece:
                capturing_side = "white" if board.turn == chess.WHITE else "black"
                captured_by[capturing_side].append(captured_piece.symbol().lower())
            board.push(move)

        white_score = sum(PIECE_VALUES[piece] for piece in captured_by["white"])
        black_score = sum(PIECE_VALUES[piece] for piece in captured_by["black"])
        return {
            "captured_by_white": captured_by["white"],
            "captured_by_black": captured_by["black"],
            "material": {
                "white": white_score,
                "black": black_score,
                "advantage_white": white_score - black_score,
                "advantage_black": black_score - white_score,
            },
        }

    def position_history(self):
        board = chess.Board(self.start_fen)
        positions = [{
            "ply": 0,
            "fen": board.fen(),
            "san": None,
            "turn": "white",
            "legal_destinations": self._legal_destinations_for(board),
            **self.capture_summary([]),
        }]

        for ply, san in enumerate(self.move_history, start=1):
            move = board.parse_san(san)
            board.push(move)
            positions.append({
                "ply": ply,
                "fen": board.fen(),
                "san": san,
                "turn": "white" if board.turn == chess.WHITE else "black",
                "legal_destinations": self._legal_destinations_for(board),
                **self.capture_summary(self.move_history[:ply]),
            })
        return positions

    def game_summary(self):
        outcome = self.board.outcome(claim_draw=True)
        if outcome is None:
            return {
                "game_over": False,
                "result": None,
                "winner": None,
                "result_title": None,
                "result_reason": None,
                "move_count": len(self.move_history),
                "full_moves": self.board.fullmove_number,
            }

        if outcome.winner == chess.WHITE:
            title = "White wins"
            winner = "white"
        elif outcome.winner == chess.BLACK:
            title = "Black wins"
            winner = "black"
        else:
            title = "Draw"
            winner = None

        reason_names = {
            chess.Termination.CHECKMATE: "Checkmate",
            chess.Termination.STALEMATE: "Stalemate",
            chess.Termination.INSUFFICIENT_MATERIAL: "Insufficient material",
            chess.Termination.SEVENTYFIVE_MOVES: "75-move rule",
            chess.Termination.FIVEFOLD_REPETITION: "Fivefold repetition",
        }
        if hasattr(chess.Termination, "FIFTY_MOVES"):
            reason_names[chess.Termination.FIFTY_MOVES] = "50-move rule"

        return {
            "game_over": True,
            "result": outcome.result(),
            "winner": winner,
            "result_title": title,
            "result_reason": reason_names.get(outcome.termination, outcome.termination.name.replace("_", " ").title()),
            "move_count": len(self.move_history),
            "full_moves": self.board.fullmove_number,
        }

    def to_dict(self):
        move_rows = []
        for index in range(0, len(self.move_history), 2):
            move_rows.append({
                "number": index // 2 + 1,
                "white": self.move_history[index],
                "black": self.move_history[index + 1] if index + 1 < len(self.move_history) else None,
            })

        return {
            "fen": self.board.fen(),
            "turn": "white" if self.board.turn == chess.WHITE else "black",
            "in_check": self.board.is_check(),
            "game_over": self.board.is_game_over(),
            "result": self.board.result() if self.board.is_game_over() else None,
            "moves": move_rows,
            "mode": self.mode,
            "white_name": self.white_name,
            "black_name": self.black_name,
            "human_color": self.human_color,
            "time_seconds": self.time_seconds,
            "increment_seconds": self.increment_seconds,
            "difficulty": self.difficulty,
            **self.clock_summary(),
            **self.game_summary(),
            "legal_destinations": self._legal_destinations(),
            "positions": self.position_history(),
            **self.capture_summary(),
        }

    def move(self, from_square, to_square, promotion=None):
        try:
            from_index = chess.parse_square(from_square)
            to_index = chess.parse_square(to_square)
        except ValueError:
            return {"accepted": False, "reason": "Invalid square"}

        promotion_piece = None
        if promotion:
            promotion_names = {"q": chess.QUEEN, "r": chess.ROOK, "b": chess.BISHOP, "n": chess.KNIGHT}
            promotion_piece = promotion_names.get(promotion.lower())

        matching_moves = [
            candidate for candidate in self.board.legal_moves
            if candidate.from_square == from_index
            and candidate.to_square == to_index
            and (promotion_piece is None or candidate.promotion == promotion_piece)
        ]

        if not matching_moves:
            return {"accepted": False, "reason": "Illegal move"}

        chess_move = matching_moves[0]
        moved_side = "white" if self.board.turn == chess.WHITE else "black"
        elapsed = max(0.0, time.time() - self.last_move_at) if self.move_history else 0.0
        remaining = self.clocks[moved_side] - elapsed
        if remaining <= 0:
            return {"accepted": False, "reason": "Time expired", "timeout": moved_side}

        san = self.board.san(chess_move)
        self.board.push(chess_move)
        self.clocks[moved_side] = remaining + self.increment_seconds
        self.last_move_at = time.time()
        self.move_history.append(san)
        return {"accepted": True, "san": san, **self.to_dict()}

    def undo(self):
        if not self.move_history:
            return {"accepted": False, "reason": "No move to undo", **self.to_dict()}

        self.move_history.pop()
        self.board = chess.Board(self.start_fen)
        for san in self.move_history:
            move = self.board.parse_san(san)
            self.board.push(move)
        return {"accepted": True, **self.to_dict()}

    def _legal_destinations_for(self, board):
        destinations = {}
        for move in board.legal_moves:
            from_square = chess.square_name(move.from_square)
            destinations.setdefault(from_square, []).append(chess.square_name(move.to_square))
        return destinations

    def _legal_destinations(self):
        return self._legal_destinations_for(self.board)

    def clock_summary(self):
        clocks = dict(self.clocks)
        active = "white" if self.board.turn == chess.WHITE else "black"
        if not self.board.is_game_over() and self.move_history:
            elapsed = max(0.0, time.time() - self.last_move_at)
            clocks[active] = max(0.0, clocks[active] - elapsed)

        if clocks[active] <= 0:
            winner = "black" if active == "white" else "white"
            title = f"{winner.title()} wins"
            return {
                "clocks": clocks,
                "active_clock": active,
                "timeout": active,
                "game_over": True,
                "winner": winner,
                "result_title": title,
                "result_reason": "Time expired",
                "result": "0-1" if active == "white" else "1-0",
            }

        return {"clocks": clocks, "active_clock": active, "timeout": None}


def deserialize_game(session_data):
    if not session_data:
        return HotSeatGame()
    return HotSeatGame(
        fen=session_data.get("fen"),
        move_history=session_data.get("move_history", []),
        start_fen=session_data.get("start_fen"),
        mode=session_data.get("mode", "hot-seat"),
        white_name=session_data.get("white_name", "White"),
        black_name=session_data.get("black_name", "Black"),
        human_color=session_data.get("human_color", "white"),
        time_seconds=session_data.get("time_seconds", 600),
        increment_seconds=session_data.get("increment_seconds", 0),
        difficulty=session_data.get("difficulty", 5),
        clocks=session_data.get("clocks"),
        last_move_at=session_data.get("last_move_at"),
    )


def serialize_game(game):
    state = game.to_dict()
    state["move_history"] = game.move_history
    state["start_fen"] = game.start_fen
    state["mode"] = game.mode
    state["white_name"] = game.white_name
    state["black_name"] = game.black_name
    state["human_color"] = game.human_color
    state["time_seconds"] = game.time_seconds
    state["increment_seconds"] = game.increment_seconds
    state["clocks"] = game.clocks
    state["last_move_at"] = game.last_move_at
    state["difficulty"] = game.difficulty
    return state
