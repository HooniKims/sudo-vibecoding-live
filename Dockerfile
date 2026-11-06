FROM node:22-alpine
WORKDIR /app
COPY server.js mock-apps.js queue-policy.js download.js ./
COPY public ./public
COPY vendor ./vendor
ENV PORT=3210 DATA_DIR=/data
EXPOSE 3210
CMD ["node", "server.js"]
