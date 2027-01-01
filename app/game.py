import chess


class HotSeatGame:
    """Server-authoritative in-memory chess game for local hot-seat play."""

    def __init__(self, fen=None, move_history=None):
        self.board = chess.Board(fen) if fen else chess.Board()
        self.move_history = list(move_history or [])

    def position_history(self):
        board = chess.Board()
        positions = [{
            "ply": 0,
            "fen": board.fen(),
            "san": None,
            "turn": "white",
            "legal_destinations": self._legal_destinations_for(board),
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
            })
        return positions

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
            "legal_destinations": self._legal_destinations(),
            "positions": self.position_history(),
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
        san = self.board.san(chess_move)
        self.board.push(chess_move)
        self.move_history.append(san)
        return {"accepted": True, "san": san, **self.to_dict()}

    def undo(self):
        if not self.move_history:
            return {"accepted": False, "reason": "No move to undo", **self.to_dict()}

        self.move_history.pop()
        self.board = chess.Board()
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


def deserialize_game(session_data):
    if not session_data:
        return HotSeatGame()
    return HotSeatGame(
        fen=session_data.get("fen"),
        move_history=session_data.get("move_history", []),
    )


def serialize_game(game):
    state = game.to_dict()
    state["move_history"] = game.move_history
    return state
