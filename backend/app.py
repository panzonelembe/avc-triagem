import os
from flask import Flask, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()  # lê o .env antes de qualquer outra coisa (DATABASE_URL, etc.)

from api import api_bp  # noqa: E402 (import depois do load_dotenv de propósito)
from database.db import conexao
from models_ml.predict import modelo_disponivel


def create_app() -> Flask:
    app = Flask(__name__)

    cors_origins_str = os.environ.get(
        "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    )
    cors_origins = [o.strip() for o in cors_origins_str.split(",") if o.strip()]
    CORS(app, origins=cors_origins)

    app.register_blueprint(api_bp)

    @app.route("/health")
    def health():
        db_status = "ok"
        try:
            with conexao() as conn:
                with conn.cursor() as cur:
                    cur.execute("SELECT 1")
        except Exception:
            db_status = "erro"

        modelo_status = "ok" if modelo_disponivel() else "erro"

        if db_status == "ok" and modelo_status == "ok":
            return jsonify({
                "status": "ok",
                "db": "ok",
                "modelo": "ok",
            }), 200

        return jsonify({
            "status": "degradado",
            "db": db_status,
            "modelo": modelo_status,
        }), 503

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
