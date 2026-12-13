FROM python:3.12-slim

WORKDIR /app

COPY pyproject.toml uv.lock* README.md ./
COPY config.example.toml ./config.toml
COPY yt2sp ./yt2sp

RUN pip install --no-cache-dir .

EXPOSE 8765

ENTRYPOINT ["yt2sp"]
CMD ["ui", "--host", "0.0.0.0", "--port", "8765", "--no-browser"]
