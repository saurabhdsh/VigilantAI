FROM node:22-alpine AS build
WORKDIR /app

# Use lockfile for reproducible installs (npm install without lock hits ERESOLVE on vite peers).
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx-proxy-api.inc /etc/nginx/conf.d/proxy_api.inc
EXPOSE 80
