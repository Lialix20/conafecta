import os
from sqlalchemy import create_engine

DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql+psycopg://conafecta:conafecta@db:5432/conafecta"
)
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
