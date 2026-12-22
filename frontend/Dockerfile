# Stage 1: Vite production build
FROM node:22-alpine AS builder
WORKDIR /build

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG VITE_SITE_URL=
ENV VITE_SITE_URL=${VITE_SITE_URL}
RUN npm run build

# Stage 2: Nginx static frontend + reverse proxy
FROM nginx:1.27-alpine

RUN apk add --no-cache tzdata \
    && rm -rf /usr/share/nginx/html/*

COPY --from=builder /build/dist /usr/share/nginx/html

ENV TZ=Asia/Seoul
EXPOSE 80 443
