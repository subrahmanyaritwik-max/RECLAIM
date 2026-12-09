from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    environment: str = "development"
    allowed_origins: str = "http://localhost:3000"
    ai_service_api_key: str = ""
    hf_token: str = ""
    clip_model_id: str = "openai/clip-vit-base-patch32"
    text_embedding_model_id: str = "sentence-transformers/all-MiniLM-L6-v2"
    ai_inference_mode: str = "auto"

    llm_provider: str = "auto"
    openai_api_key: str = ""
    gemini_api_key: str = ""
    llm_model: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
