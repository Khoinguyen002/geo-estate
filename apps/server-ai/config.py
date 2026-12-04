import os
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgrespassword@localhost:5433/geo_estate")
CORE_API_URL = os.getenv("CORE_API_URL", "http://localhost:5001")
EVAL_INTERVAL_HOURS = int(os.getenv("EVAL_INTERVAL_HOURS", "6"))
PORT = int(os.getenv("PORT", "8000"))

DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = int(os.getenv("DB_PORT", "5433"))
DB_NAME = os.getenv("DB_NAME", "geo_estate")
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "postgrespassword")
