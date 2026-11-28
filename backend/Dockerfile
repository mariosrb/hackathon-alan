# Glyco API, with the meal photo routes from ../meal. Build from the REPO ROOT so meal/ is included:
#   docker build -f backend/Dockerfile -t glyco-api .
# No Claude Code login in a container: for meal photos set MEAL_LLM=api and ANTHROPIC_API_KEY.
FROM python:3.12-slim
RUN pip install --no-cache-dir "uv>=0.8"
WORKDIR /app/backend
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend/glyco ./glyco
COPY backend/models ./models
COPY backend/demo_data ./demo_data
COPY meal /app/meal
COPY scan /app/scan
ENV GLYCO_DB_PATH=/data/glyco.db MEAL_LOG=/data/meals.jsonl PATH="/app/backend/.venv/bin:$PATH"
EXPOSE 8000
CMD ["uvicorn", "glyco.api:app", "--host", "0.0.0.0", "--port", "8000"]
