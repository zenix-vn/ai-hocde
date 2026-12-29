FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# rewrites() của Next được "đóng cứng" lúc build nên API_URL phải có ở đây
ARG API_URL=http://api:8080
# trang tĩnh (ISR) dựng sẵn lúc build: lúc này chưa gọi được api:8080 → lấy dữ liệu qua địa chỉ công khai (lib/api.ts)
ARG BUILD_API_URL=
ENV API_URL=$API_URL BUILD_API_URL=$BUILD_API_URL NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
# --chown: Next ghi cache ISR / dữ liệu vào .next lúc chạy (user node)
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# font + logo cho ảnh og:image tự vẽ (lib/og.tsx đọc assets/ lúc chạy)
COPY --from=build /app/assets ./assets
USER node
EXPOSE 3000
CMD ["node", "server.js"]
