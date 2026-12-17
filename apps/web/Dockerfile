FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
FROM node:22-alpine
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
ENV NODE_ENV=production
ARG API_ORIGIN=http://api:8080
ARG NEXT_PUBLIC_WS_URL=ws://localhost:8080/ws
ENV API_ORIGIN=$API_ORIGIN
ENV NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL
RUN npm run build
EXPOSE 3000
CMD ["npm","run","start"]
