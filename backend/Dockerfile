ARG NODE_IMAGE=node:24.12.0-alpine

FROM $NODE_IMAGE AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME/bin:$PNPM_HOME:$PATH"

ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

# p7zip decodes tcgcsv's daily price archives, which use PPMd - no JavaScript
# 7z implementation handles that codec.
RUN apk update && apk add --no-cache chromium curl postgresql-client p7zip
RUN npm install -g pnpm@11.5.1 && pnpm install -g pm2
RUN mkdir -p /home/node/app /pnpm && chown -R node:node /home/node/app /pnpm
WORKDIR /home/node/app
USER node

FROM base AS dependencies
COPY --chown=node:node package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY --chown=node:node ./backend ./backend
RUN --mount=type=cache,id=pnpm,target=/pnpm/store,uid=1000,gid=1000 pnpm install --frozen-lockfile --ignore-scripts

FROM base AS production-dependencies
COPY --chown=node:node package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY --chown=node:node ./backend ./backend
RUN --mount=type=cache,id=pnpm,target=/pnpm/store,uid=1000,gid=1000 pnpm install --frozen-lockfile --ignore-scripts

FROM base AS build
COPY --chown=node:node --from=dependencies /home/node/app ./
WORKDIR /home/node/app/backend
RUN node ace build

FROM base AS production
ENV TZ="Europe/Rome"
ENV NODE_ENV=production
WORKDIR /home/node/app
COPY --chown=node:node --from=production-dependencies /home/node/app ./
COPY --chown=node:node --from=build /home/node/app/backend/build ./backend/build
# What `release:sync` reads at boot. The app root of a build is backend/build,
# so changelog_service looks two directories up - which is here.
COPY --chown=node:node ./CHANGELOG.it.md ./CHANGELOG.en.md ./
WORKDIR /home/node/app/backend

COPY --chown=node:node --chmod=0777 ./backend/docker-entrypoint.sh ./docker-entrypoint.sh
COPY --chown=node:node ./backend/proc.json ./proc.json
ENTRYPOINT [ "./docker-entrypoint.sh" ]
EXPOSE $PORT
CMD [ "pm2-runtime", "proc.json" ]
