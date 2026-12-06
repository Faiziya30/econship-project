FROM node:22-alpine AS build
WORKDIR /app
ARG TRADETRUST_API_URL=http://localhost:5000/api
ARG TRADETRUST_SOCKET_URL=http://localhost:5000
ENV TRADETRUST_API_URL=$TRADETRUST_API_URL
ENV TRADETRUST_SOCKET_URL=$TRADETRUST_SOCKET_URL
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/client/browser /usr/share/nginx/html
EXPOSE 80
