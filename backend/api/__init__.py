from flask import Blueprint

api_bp = Blueprint("api", __name__, url_prefix="/api")

# Import no final para evitar import circular
from . import routes  # noqa: E402,F401
from . import assistente  # noqa: E402,F401