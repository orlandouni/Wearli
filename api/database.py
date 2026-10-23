from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import create_engine


class Settings(BaseSettings):
    database_url: str

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()

# El engine gestiona las conexiones a la base de datos.
# pool_pre_ping comprueba que la conexión sigue viva antes de usarla.
engine = create_engine(settings.database_url, pool_pre_ping=True)