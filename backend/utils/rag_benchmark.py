import asyncio
import os
import statistics
import time

from app.config import get_embedding_provider


SAMPLE_TEXTS = [
    "スクワット 3セット 8回 80kg",
    "ベンチプレス 4セット 10回 60kg",
    "デッドリフト 3セット 5回 120kg",
]


async def main() -> None:
    provider = get_embedding_provider()
    durations: list[float] = []
    dimensions: list[int] = []

    for text in SAMPLE_TEXTS:
        started = time.perf_counter()
        vector = await provider.embed(text)
        durations.append(time.perf_counter() - started)
        dimensions.append(len(vector))

    print(
        "embedding_benchmark:",
        {
            "provider": os.getenv("EMBEDDING_PROVIDER", "none"),
            "samples": len(SAMPLE_TEXTS),
            "average_seconds": round(statistics.mean(durations), 4),
            "dimensions": dimensions,
        },
    )


if __name__ == "__main__":
    asyncio.run(main())
