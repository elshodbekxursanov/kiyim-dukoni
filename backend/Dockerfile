FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# build-time only placeholder; the real SECRET_KEY is injected at runtime
RUN SECRET_KEY=build-only python manage.py collectstatic --noinput
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py bootstrap_prod && gunicorn config.wsgi:application -b 0.0.0.0:${PORT:-8000} -w 2 --timeout 120"]
