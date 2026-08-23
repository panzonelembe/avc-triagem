import os
import psycopg2
from psycopg2.extras import RealDictCursor


def get_connection():
    """
    Abre e devolve uma nova conexão com o Postgres.
    Usa a variável DATABASE_URL definida no .env / docker-compose.
    RealDictCursor faz com que cada linha devolvida seja um dict
    (ex: {"id": 1, "age": 54}) em vez de uma tupla posicional.
    """
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        raise RuntimeError(
            "DATABASE_URL não definida. Confirma que o .env está a ser carregado "
            "(load_dotenv() no app.py) e que a variável existe no docker-compose."
        )
    return psycopg2.connect(database_url, cursor_factory=RealDictCursor)