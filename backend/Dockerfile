# 安定版のNode.jsを使用
FROM node:22-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e

# OSの依存パッケージをインストール（Prisma等の動作に必要）
RUN apt-get update && apt-get install -y \
    openssl \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# バックエンドアプリが内部で利用するポート（通常3000）を公開
EXPOSE 3000
