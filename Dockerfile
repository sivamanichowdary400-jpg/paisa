FROM node:20-alpine AS web
WORKDIR /web
COPY frontend/ .
RUN npm install && npm run build

FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ .
COPY --from=web /web/dist ./static
USER nobody
EXPOSE 5000
CMD ["gunicorn","-w","2","-b","0.0.0.0:5000","app:create_app()"]
