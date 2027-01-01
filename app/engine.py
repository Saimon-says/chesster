import os

import chess.engine


class EngineUnavailableError(RuntimeError):
    pass


def find_engine_move(board, time_limit=0.25, difficulty=5):
    engine_path = os.getenv("STOCKFISH_PATH")
    if not engine_path:
        raise EngineUnavailableError(
            "Stockfish is not configured. Set STOCKFISH_PATH to a local UCI engine binary."
        )

    if not os.path.isfile(engine_path):
        raise EngineUnavailableError(
            f"Stockfish binary was not found at: {engine_path}"
        )

    try:
        with chess.engine.SimpleEngine.popen_uci(engine_path) as engine:
            skill_level = max(0, min(20, int(difficulty)))
            engine.configure({"Skill Level": skill_level})
            result = engine.play(board, chess.engine.Limit(time=time_limit))
            return result.move
    except (chess.engine.EngineError, chess.engine.EngineTerminatedError, OSError) as error:
        raise EngineUnavailableError("Stockfish could not start or respond.") from error
