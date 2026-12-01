FROM node:26-alpine

# تحديث حزم النظام في الصورة النهائية (تُبنى الطبقة من جديد عند تغيير التاريخ)
RUN echo "os-refresh 2026-12-01" && apk upgrade --no-cache

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

COPY package.json ./
COPY server.js ./
COPY lib ./lib
COPY index.html styles.css script.js ./

RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 3000
CMD ["node", "server.js"]
