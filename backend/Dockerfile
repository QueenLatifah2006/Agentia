FROM python:3.11-slim-bookworm

# Utilise HTTPS + retry pour éviter les timeouts
RUN apt-get update -o Acquire::Retries=3 && \
    apt-get install -y --no-install-recommends \
    build-essential \
    libmupdf-dev \
    python3-dev \
    curl \
    && curl -fsSL https://deb.nodesource.com/setup_18.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# -------------------------
# 1. Dépendances Node.js
# -------------------------
COPY package*.json ./
RUN npm install

# -------------------------
# 2. Dépendances Python
# -------------------------
COPY requirements.txt .
RUN pip install --upgrade pip && \
    pip install --default-timeout=1000 --no-cache-dir -r requirements.txt

# -------------------------
# 3. Code
# -------------------------
COPY . .

RUN mkdir -p memoires

# -------------------------
# 4. Lancement propre
# -------------------------
CMD ["sh", "-c", "node server.js & uvicorn many:app --host 0.0.0.0 --port 8000"]