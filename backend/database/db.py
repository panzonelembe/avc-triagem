import os
from contextlib import contextmanager
import psycopg2
from psycopg2 import pool
from psycopg2.extras import RealDictCursor


class BancoIndisponivel(RuntimeError):
    """Exceção levantada quando o banco de dados ou pool de conexões está indisponível."""
    pass


_pool: pool.ThreadedConnectionPool | None = None


def _get_pool() -> pool.ThreadedConnectionPool:
    global _pool
    if _pool is None:
        database_url = os.environ.get("DATABASE_URL")
        if not database_url:
            raise RuntimeError(
                "DATABASE_URL não definida. Confirma que o .env está a ser carregado "
                "(load_dotenv() no app.py) e que a variável existe no docker-compose."
            )
        minconn = int(os.environ.get("DB_POOL_MIN", 1))
        maxconn = int(os.environ.get("DB_POOL_MAX", 10))
        try:
            _pool = pool.ThreadedConnectionPool(
                minconn,
                maxconn,
                database_url,
                cursor_factory=RealDictCursor,
            )
        except (pool.PoolError, psycopg2.OperationalError) as e:
            raise BancoIndisponivel(f"Não foi possível inicializar o pool de conexões: {e}") from e
    return _pool


def get_connection():
    """
    Obtém e devolve uma conexão do pool com o Postgres.
    Levanta BancoIndisponivel se o pool estiver esgotado ou ocorrer erro operacional.
    """
    p = _get_pool()
    try:
        return p.getconn()
    except (pool.PoolError, psycopg2.OperationalError) as e:
        raise BancoIndisponivel(f"Falha ao obter conexão do pool com o banco de dados: {e}") from e


def devolver_connection(conn):
    """Devolve a conexão ao pool."""
    if _pool is not None and conn is not None:
        _pool.putconn(conn)


@contextmanager
def conexao():
    """
    Context manager que gerencia conexão com rollback garantido em caso de erro
    e devolução ao pool no finally para evitar transações abortadas.
    """
    conn = get_connection()
    try:
        yield conn
    except Exception:
        # Conexão que volta ao pool em transação abortada contamina o próximo
        # request. O rollback é obrigatório antes de devolver.
        try:
            conn.rollback()
        except Exception:
            pass
        raise
    finally:
        devolver_connection(conn)


def pool_status() -> dict:
    """Devolve minconn, maxconn, conexões em uso e livres."""
    p = _get_pool()
    em_uso = len(getattr(p, "_used", {}))
    livres = len(getattr(p, "_pool", []))
    return {
        "minconn": p.minconn,
        "maxconn": p.maxconn,
        "em_uso": em_uso,
        "livres": livres,
    }
