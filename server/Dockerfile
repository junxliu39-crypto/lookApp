FROM node:20-alpine

WORKDIR /usr/src/app

# 复制依赖配置并安装 (优先利用 Docker 层缓存)
COPY package*.json ./
RUN npm install --production

# 复制所有源代码
COPY . .

EXPOSE 8080

# 启动服务器
CMD ["npm", "start"]
