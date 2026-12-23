import os, time
from contextlib import contextmanager
from pathlib import Path
from mysql.connector import Error, pooling


class Database:
    """Pooled MySQL access. All queries are parameterised."""

    def __init__(self):
        self.config = dict(
            host=os.getenv("DB_HOST", "localhost"), port=int(os.getenv("DB_PORT", "3306")),
            user=os.getenv("DB_USER", "root"), password=os.getenv("DB_PASSWORD", ""),
            database=os.getenv("DB_NAME", "paisa"))
        if os.getenv("DB_SSL_CA"):  # verified TLS for cloud databases
            self.config.update(ssl_ca=os.environ["DB_SSL_CA"], ssl_verify_cert=True,
                               ssl_verify_identity=True)
        self._pool = None

    @contextmanager
    def cursor(self):
        if self._pool is None:
            self._pool = pooling.MySQLConnectionPool(pool_name="paisa", pool_size=5, **self.config)
        conn = self._pool.get_connection()
        cur = conn.cursor(dictionary=True)
        try:
            yield cur
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            cur.close()
            conn.close()

    def query(self, sql, params=()):
        with self.cursor() as c:
            c.execute(sql, params)
            return c.fetchall()

    def execute(self, sql, params=()):
        with self.cursor() as c:
            c.execute(sql, params)
            return c.lastrowid, c.rowcount

    def init_schema(self, retries=30):
        sql = (Path(__file__).parent / "schema.sql").read_text()
        for attempt in range(retries):
            try:
                with self.cursor() as c:
                    for stmt in filter(str.strip, sql.split(";")):
                        try:
                            c.execute(stmt)
                        except Error as e:
                            if e.errno != 1060:  # column already added
                                raise
                return
            except Error:
                if attempt == retries - 1:
                    raise
                time.sleep(2)
