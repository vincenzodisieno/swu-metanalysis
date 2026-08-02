ARG NODE_IMAGE=node:24.12.0-alpine

FROM $NODE_IMAGE AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME/bin:$PNPM_HOME:$PATH"
RUN apk update && apk add --no-cache curl
RUN npm install -g pnpm@11.5.1
RUN mkdir -p /home/node/app /pnpm && chown -R node:node /home/node/app /pnpm
WORKDIR /home/node/app
USER node

FROM base AS build
COPY --chown=node:node package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY --chown=node:node ./backend ./backend
COPY --chown=node:node ./frontend ./frontend
RUN --mount=type=cache,id=pnpm,target=/pnpm/store,uid=1000,gid=1000 pnpm install --frozen-lockfile --ignore-scripts

ARG PUBLIC_API_URL=https://api-metanalysis.vincenzodisieno.org
ENV PUBLIC_API_URL=$PUBLIC_API_URL

WORKDIR /home/node/app/frontend
RUN pnpm run build

FROM base AS production
ENV TZ="Europe/Rome"
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
WORKDIR /home/node/app
COPY --chown=node:node --from=build /home/node/app/node_modules ./node_modules
COPY --chown=node:node --from=build /home/node/app/frontend/node_modules ./frontend/node_modules
COPY --chown=node:node --from=build /home/node/app/frontend/build ./frontend/build
COPY --chown=node:node --from=build /home/node/app/frontend/package.json ./frontend/package.json
WORKDIR /home/node/app/frontend
EXPOSE 3000
CMD [ "node", "build/index.js" ]
