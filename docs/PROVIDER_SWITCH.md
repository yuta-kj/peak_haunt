# プロバイダー切り替えガイド

## LLM

Ollamaを使用する場合:

```bash
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://ollama:11434
OLLAMA_MODEL=phi3:3.8b
```

OpenAIを使用する場合:

```bash
LLM_PROVIDER=openai
OPENAI_API_KEY=your-api-key
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=https://api.openai.com/v1
```

## 埋め込み

Hugging Face Sentence Transformers:

```bash
EMBEDDING_PROVIDER=huggingface
HF_MODEL_NAME=sentence-transformers/all-MiniLM-L6-v2
```

埋め込み生成を無効にする場合:

```bash
EMBEDDING_PROVIDER=none
```
