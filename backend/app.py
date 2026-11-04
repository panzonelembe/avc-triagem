from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()  # lê o .env antes de qualquer outra coisa (DATABASE_URL, etc.)

from api import api_bp  # noqa: E402 (import depois do load_dotenv de propósito)


def create_app() -> Flask:
    app = Flask(__name__)
    CORS(app)  # permite que o frontend React (outra origem) chame esta API

    app.register_blueprint(api_bp)

    @app.route("/health")
    def health():
        return {"status": "ok"}, 200

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)