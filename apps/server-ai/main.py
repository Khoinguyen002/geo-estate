import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.background import BackgroundScheduler
from routers.metrics import router as metrics_router
from evaluator import AiEvaluator
from config import EVAL_INTERVAL_HOURS, PORT

evaluator = AiEvaluator()
scheduler = BackgroundScheduler()

def scheduled_offline_eval():
    """Periodic offline benchmark runner (zero API token cost)."""
    print(f"[APScheduler] Running scheduled offline AI benchmark (Interval: {EVAL_INTERVAL_HOURS}h)...")
    try:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        snap = loop.run_until_complete(evaluator.run_benchmark(mode="offline"))
        loop.close()
        print(f"[APScheduler] Scheduled offline benchmark finished. Snapshot ID: {snap.get('id')}")
    except Exception as e:
        print(f"[APScheduler Error]: {e}")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # APScheduler background periodic benchmark disabled to prevent spamming OpenRouter API
    print("[Lifespan] Server AI started (background auto-benchmark disabled).")
    yield

app = FastAPI(
    title="Geo-Estate AI Observability & Benchmark Service",
    description="Microservice for Quantitative AI Evaluation, MLOps Metrics & Drift Monitoring",
    version="2.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(metrics_router)

# Mount sample images for frontend visual review
import os
from fastapi.staticfiles import StaticFiles

test_images_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "test_sample_images"))
if os.path.exists(test_images_path):
    app.mount("/sample-images", StaticFiles(directory=test_images_path), name="sample_images")

@app.get("/health")
def health():
    return {"status": "ok", "service": "server-ai", "version": "2.0.0"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=PORT, reload=False)
