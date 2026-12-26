import os

from app.providers.base import LLMProvider
from app.providers.ollama import OllamaProvider
from app.providers.openai import OpenAIProvider
from app.providers.huggingface import HuggingFaceEmbeddingProvider
from app.providers.base import EmbeddingProvider

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://ollama:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "phi3:3.8b")
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "ollama")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
OPENAI_BASE_URL = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
EMBEDDING_PROVIDER = os.getenv("EMBEDDING_PROVIDER", "none")
HF_MODEL_NAME = os.getenv(
    "HF_MODEL_NAME",
    "sentence-transformers/all-MiniLM-L6-v2",
)


def get_llm_provider() -> LLMProvider:
    if LLM_PROVIDER == "ollama":
        return OllamaProvider(base_url=OLLAMA_BASE_URL, model=OLLAMA_MODEL)
    if LLM_PROVIDER == "openai":
        if not OPENAI_API_KEY:
            raise ValueError("OPENAI_API_KEY is required for OpenAI provider")
        return OpenAIProvider(
            api_key=OPENAI_API_KEY,
            model=OPENAI_MODEL,
            base_url=OPENAI_BASE_URL,
        )
    raise ValueError(f"Unknown LLM_PROVIDER: {LLM_PROVIDER}")


def get_embedding_provider() -> EmbeddingProvider:
    if EMBEDDING_PROVIDER == "huggingface":
        return HuggingFaceEmbeddingProvider(model_name=HF_MODEL_NAME)
    if EMBEDDING_PROVIDER == "none":
        class DisabledEmbeddingProvider(EmbeddingProvider):
            async def embed(self, text: str) -> list[float]:
                return []
        return DisabledEmbeddingProvider()
    raise ValueError(f"Unknown EMBEDDING_PROVIDER: {EMBEDDING_PROVIDER}")
