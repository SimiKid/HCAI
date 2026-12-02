FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
RUN sed -i '1i load_module modules/ngx_http_js_module.so;' /etc/nginx/nginx.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/gate.js /etc/nginx/gate.js
COPY deploy/enter.html /usr/share/nginx/gate/enter.html
COPY deploy/session-key.sh /docker-entrypoint.d/40-session-key.sh
