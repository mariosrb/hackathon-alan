# Web app for Qovery: static build served by nginx, /api/* forwarded to the Glyco backend.
# Build context = app/. BACKEND_URL = backend address reachable from this container (Qovery internal host).
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
# nginx renders templates with envsubst at startup (only variables that exist, so $uri stays intact)
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
ENV BACKEND_URL=http://localhost:8000
EXPOSE 80
