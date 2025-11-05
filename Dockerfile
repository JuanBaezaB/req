# Stage 1: Imagen base
FROM node:22.11.0-alpine AS base
WORKDIR /app

# Stage 1.1: pnpm-installer
FROM base AS pnpm-installer
RUN npm i -g pnpm@9.15.4 
COPY package.json pnpm-lock.yaml ./

# Stage 2: Instalación de dependencias
FROM pnpm-installer AS dependencies
WORKDIR /app
RUN pnpm install --frozen-lockfile

# Stage 2.1: Instalación de dependencias-prod
FROM pnpm-installer AS dependencies-prod
WORKDIR /app
RUN pnpm install --frozen-lockfile --prod --no-optional --ignore-scripts

# Stage 3: Build de la aplicación
FROM dependencies AS build
WORKDIR /app
COPY . .
RUN pnpm run build

# Stage 4: Despliegue de la aplicación
# Copia las dependencias de producción y los archivos construidos desde los stages anteriores, crea y usa un usuario no privilegiado, y cambiar los permisos de la app
FROM base AS deploy
COPY --from=dependencies-prod /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist ./dist
COPY .env .env
ARG PACKAGE_VERSION
ENV npm_package_version=$PACKAGE_VERSION
EXPOSE 3001
CMD ["node", "dist/main.js"]