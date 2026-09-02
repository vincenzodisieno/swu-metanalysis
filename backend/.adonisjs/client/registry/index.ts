/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

const placeholder: any = {}

const routes = {
  'event_stream': {
    methods: ["GET","HEAD"],
    pattern: '/__transmit/events',
    tokens: [{"old":"/__transmit/events","type":0,"val":"__transmit","end":""},{"old":"/__transmit/events","type":0,"val":"events","end":""}],
    types: placeholder as Registry['event_stream']['types'],
  },
  'subscribe': {
    methods: ["POST"],
    pattern: '/__transmit/subscribe',
    tokens: [{"old":"/__transmit/subscribe","type":0,"val":"__transmit","end":""},{"old":"/__transmit/subscribe","type":0,"val":"subscribe","end":""}],
    types: placeholder as Registry['subscribe']['types'],
  },
  'unsubscribe': {
    methods: ["POST"],
    pattern: '/__transmit/unsubscribe',
    tokens: [{"old":"/__transmit/unsubscribe","type":0,"val":"__transmit","end":""},{"old":"/__transmit/unsubscribe","type":0,"val":"unsubscribe","end":""}],
    types: placeholder as Registry['unsubscribe']['types'],
  },
  'auth.auth.signup': {
    methods: ["POST"],
    pattern: '/api/v1/auth/signup',
    tokens: [{"old":"/api/v1/auth/signup","type":0,"val":"api","end":""},{"old":"/api/v1/auth/signup","type":0,"val":"v1","end":""},{"old":"/api/v1/auth/signup","type":0,"val":"auth","end":""},{"old":"/api/v1/auth/signup","type":0,"val":"signup","end":""}],
    types: placeholder as Registry['auth.auth.signup']['types'],
  },
  'auth.auth.login': {
    methods: ["POST"],
    pattern: '/api/v1/auth/login',
    tokens: [{"old":"/api/v1/auth/login","type":0,"val":"api","end":""},{"old":"/api/v1/auth/login","type":0,"val":"v1","end":""},{"old":"/api/v1/auth/login","type":0,"val":"auth","end":""},{"old":"/api/v1/auth/login","type":0,"val":"login","end":""}],
    types: placeholder as Registry['auth.auth.login']['types'],
  },
  'auth.auth.guest': {
    methods: ["POST"],
    pattern: '/api/v1/auth/guest',
    tokens: [{"old":"/api/v1/auth/guest","type":0,"val":"api","end":""},{"old":"/api/v1/auth/guest","type":0,"val":"v1","end":""},{"old":"/api/v1/auth/guest","type":0,"val":"auth","end":""},{"old":"/api/v1/auth/guest","type":0,"val":"guest","end":""}],
    types: placeholder as Registry['auth.auth.guest']['types'],
  },
  'auth.auth.forgot_password': {
    methods: ["POST"],
    pattern: '/api/v1/auth/forgot-password',
    tokens: [{"old":"/api/v1/auth/forgot-password","type":0,"val":"api","end":""},{"old":"/api/v1/auth/forgot-password","type":0,"val":"v1","end":""},{"old":"/api/v1/auth/forgot-password","type":0,"val":"auth","end":""},{"old":"/api/v1/auth/forgot-password","type":0,"val":"forgot-password","end":""}],
    types: placeholder as Registry['auth.auth.forgot_password']['types'],
  },
  'auth.auth.check_reset_token': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/auth/reset-password/:token',
    tokens: [{"old":"/api/v1/auth/reset-password/:token","type":0,"val":"api","end":""},{"old":"/api/v1/auth/reset-password/:token","type":0,"val":"v1","end":""},{"old":"/api/v1/auth/reset-password/:token","type":0,"val":"auth","end":""},{"old":"/api/v1/auth/reset-password/:token","type":0,"val":"reset-password","end":""},{"old":"/api/v1/auth/reset-password/:token","type":1,"val":"token","end":""}],
    types: placeholder as Registry['auth.auth.check_reset_token']['types'],
  },
  'auth.auth.reset_password': {
    methods: ["POST"],
    pattern: '/api/v1/auth/reset-password',
    tokens: [{"old":"/api/v1/auth/reset-password","type":0,"val":"api","end":""},{"old":"/api/v1/auth/reset-password","type":0,"val":"v1","end":""},{"old":"/api/v1/auth/reset-password","type":0,"val":"auth","end":""},{"old":"/api/v1/auth/reset-password","type":0,"val":"reset-password","end":""}],
    types: placeholder as Registry['auth.auth.reset_password']['types'],
  },
  'auth.auth.verify_email': {
    methods: ["POST"],
    pattern: '/api/v1/auth/verify-email',
    tokens: [{"old":"/api/v1/auth/verify-email","type":0,"val":"api","end":""},{"old":"/api/v1/auth/verify-email","type":0,"val":"v1","end":""},{"old":"/api/v1/auth/verify-email","type":0,"val":"auth","end":""},{"old":"/api/v1/auth/verify-email","type":0,"val":"verify-email","end":""}],
    types: placeholder as Registry['auth.auth.verify_email']['types'],
  },
  'auth.auth.resend_verification': {
    methods: ["POST"],
    pattern: '/api/v1/auth/resend-verification',
    tokens: [{"old":"/api/v1/auth/resend-verification","type":0,"val":"api","end":""},{"old":"/api/v1/auth/resend-verification","type":0,"val":"v1","end":""},{"old":"/api/v1/auth/resend-verification","type":0,"val":"auth","end":""},{"old":"/api/v1/auth/resend-verification","type":0,"val":"resend-verification","end":""}],
    types: placeholder as Registry['auth.auth.resend_verification']['types'],
  },
  'profile.auth.profile': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/account/profile',
    tokens: [{"old":"/api/v1/account/profile","type":0,"val":"api","end":""},{"old":"/api/v1/account/profile","type":0,"val":"v1","end":""},{"old":"/api/v1/account/profile","type":0,"val":"account","end":""},{"old":"/api/v1/account/profile","type":0,"val":"profile","end":""}],
    types: placeholder as Registry['profile.auth.profile']['types'],
  },
  'profile.auth.logout': {
    methods: ["POST"],
    pattern: '/api/v1/account/logout',
    tokens: [{"old":"/api/v1/account/logout","type":0,"val":"api","end":""},{"old":"/api/v1/account/logout","type":0,"val":"v1","end":""},{"old":"/api/v1/account/logout","type":0,"val":"account","end":""},{"old":"/api/v1/account/logout","type":0,"val":"logout","end":""}],
    types: placeholder as Registry['profile.auth.logout']['types'],
  },
  'profile.scope.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/account/scope',
    tokens: [{"old":"/api/v1/account/scope","type":0,"val":"api","end":""},{"old":"/api/v1/account/scope","type":0,"val":"v1","end":""},{"old":"/api/v1/account/scope","type":0,"val":"account","end":""},{"old":"/api/v1/account/scope","type":0,"val":"scope","end":""}],
    types: placeholder as Registry['profile.scope.show']['types'],
  },
  'profile.scope.update': {
    methods: ["PUT"],
    pattern: '/api/v1/account/scope',
    tokens: [{"old":"/api/v1/account/scope","type":0,"val":"api","end":""},{"old":"/api/v1/account/scope","type":0,"val":"v1","end":""},{"old":"/api/v1/account/scope","type":0,"val":"account","end":""},{"old":"/api/v1/account/scope","type":0,"val":"scope","end":""}],
    types: placeholder as Registry['profile.scope.update']['types'],
  },
  'roles.roles.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/roles',
    tokens: [{"old":"/api/v1/roles","type":0,"val":"api","end":""},{"old":"/api/v1/roles","type":0,"val":"v1","end":""},{"old":"/api/v1/roles","type":0,"val":"roles","end":""}],
    types: placeholder as Registry['roles.roles.index']['types'],
  },
  'roles.roles.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/roles/:id',
    tokens: [{"old":"/api/v1/roles/:id","type":0,"val":"api","end":""},{"old":"/api/v1/roles/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/roles/:id","type":0,"val":"roles","end":""},{"old":"/api/v1/roles/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['roles.roles.show']['types'],
  },
  'roles.roles.store': {
    methods: ["POST"],
    pattern: '/api/v1/roles',
    tokens: [{"old":"/api/v1/roles","type":0,"val":"api","end":""},{"old":"/api/v1/roles","type":0,"val":"v1","end":""},{"old":"/api/v1/roles","type":0,"val":"roles","end":""}],
    types: placeholder as Registry['roles.roles.store']['types'],
  },
  'roles.roles.update': {
    methods: ["PUT"],
    pattern: '/api/v1/roles/:id',
    tokens: [{"old":"/api/v1/roles/:id","type":0,"val":"api","end":""},{"old":"/api/v1/roles/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/roles/:id","type":0,"val":"roles","end":""},{"old":"/api/v1/roles/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['roles.roles.update']['types'],
  },
  'roles.roles.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/roles/:id',
    tokens: [{"old":"/api/v1/roles/:id","type":0,"val":"api","end":""},{"old":"/api/v1/roles/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/roles/:id","type":0,"val":"roles","end":""},{"old":"/api/v1/roles/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['roles.roles.destroy']['types'],
  },
  'permissions.permissions.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/permissions',
    tokens: [{"old":"/api/v1/permissions","type":0,"val":"api","end":""},{"old":"/api/v1/permissions","type":0,"val":"v1","end":""},{"old":"/api/v1/permissions","type":0,"val":"permissions","end":""}],
    types: placeholder as Registry['permissions.permissions.index']['types'],
  },
  'permissions.permissions.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/permissions/:id',
    tokens: [{"old":"/api/v1/permissions/:id","type":0,"val":"api","end":""},{"old":"/api/v1/permissions/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/permissions/:id","type":0,"val":"permissions","end":""},{"old":"/api/v1/permissions/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['permissions.permissions.show']['types'],
  },
  'users.users.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/users',
    tokens: [{"old":"/api/v1/users","type":0,"val":"api","end":""},{"old":"/api/v1/users","type":0,"val":"v1","end":""},{"old":"/api/v1/users","type":0,"val":"users","end":""}],
    types: placeholder as Registry['users.users.index']['types'],
  },
  'users.users.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/users/:id',
    tokens: [{"old":"/api/v1/users/:id","type":0,"val":"api","end":""},{"old":"/api/v1/users/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/users/:id","type":0,"val":"users","end":""},{"old":"/api/v1/users/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['users.users.show']['types'],
  },
  'users.users.store': {
    methods: ["POST"],
    pattern: '/api/v1/users',
    tokens: [{"old":"/api/v1/users","type":0,"val":"api","end":""},{"old":"/api/v1/users","type":0,"val":"v1","end":""},{"old":"/api/v1/users","type":0,"val":"users","end":""}],
    types: placeholder as Registry['users.users.store']['types'],
  },
  'users.users.invite': {
    methods: ["POST"],
    pattern: '/api/v1/users/:id/invite',
    tokens: [{"old":"/api/v1/users/:id/invite","type":0,"val":"api","end":""},{"old":"/api/v1/users/:id/invite","type":0,"val":"v1","end":""},{"old":"/api/v1/users/:id/invite","type":0,"val":"users","end":""},{"old":"/api/v1/users/:id/invite","type":1,"val":"id","end":""},{"old":"/api/v1/users/:id/invite","type":0,"val":"invite","end":""}],
    types: placeholder as Registry['users.users.invite']['types'],
  },
  'users.users.update': {
    methods: ["PUT"],
    pattern: '/api/v1/users/:id',
    tokens: [{"old":"/api/v1/users/:id","type":0,"val":"api","end":""},{"old":"/api/v1/users/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/users/:id","type":0,"val":"users","end":""},{"old":"/api/v1/users/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['users.users.update']['types'],
  },
  'users.users.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/users/:id',
    tokens: [{"old":"/api/v1/users/:id","type":0,"val":"api","end":""},{"old":"/api/v1/users/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/users/:id","type":0,"val":"users","end":""},{"old":"/api/v1/users/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['users.users.destroy']['types'],
  },
  'jobRuns.job_runs.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/job-runs',
    tokens: [{"old":"/api/v1/job-runs","type":0,"val":"api","end":""},{"old":"/api/v1/job-runs","type":0,"val":"v1","end":""},{"old":"/api/v1/job-runs","type":0,"val":"job-runs","end":""}],
    types: placeholder as Registry['jobRuns.job_runs.index']['types'],
  },
  'jobRuns.job_runs.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/job-runs/:id',
    tokens: [{"old":"/api/v1/job-runs/:id","type":0,"val":"api","end":""},{"old":"/api/v1/job-runs/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/job-runs/:id","type":0,"val":"job-runs","end":""},{"old":"/api/v1/job-runs/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['jobRuns.job_runs.show']['types'],
  },
  'tournaments.tournaments.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/tournaments',
    tokens: [{"old":"/api/v1/tournaments","type":0,"val":"api","end":""},{"old":"/api/v1/tournaments","type":0,"val":"v1","end":""},{"old":"/api/v1/tournaments","type":0,"val":"tournaments","end":""}],
    types: placeholder as Registry['tournaments.tournaments.index']['types'],
  },
  'tournaments.tournaments.facets': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/tournaments/facets',
    tokens: [{"old":"/api/v1/tournaments/facets","type":0,"val":"api","end":""},{"old":"/api/v1/tournaments/facets","type":0,"val":"v1","end":""},{"old":"/api/v1/tournaments/facets","type":0,"val":"tournaments","end":""},{"old":"/api/v1/tournaments/facets","type":0,"val":"facets","end":""}],
    types: placeholder as Registry['tournaments.tournaments.facets']['types'],
  },
  'tournaments.tournaments.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/tournaments/:id',
    tokens: [{"old":"/api/v1/tournaments/:id","type":0,"val":"api","end":""},{"old":"/api/v1/tournaments/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/tournaments/:id","type":0,"val":"tournaments","end":""},{"old":"/api/v1/tournaments/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['tournaments.tournaments.show']['types'],
  },
  'players.players.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/players',
    tokens: [{"old":"/api/v1/players","type":0,"val":"api","end":""},{"old":"/api/v1/players","type":0,"val":"v1","end":""},{"old":"/api/v1/players","type":0,"val":"players","end":""}],
    types: placeholder as Registry['players.players.index']['types'],
  },
  'players.players.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/players/:id',
    tokens: [{"old":"/api/v1/players/:id","type":0,"val":"api","end":""},{"old":"/api/v1/players/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/players/:id","type":0,"val":"players","end":""},{"old":"/api/v1/players/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['players.players.show']['types'],
  },
  'organizers.organizers.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/organizers',
    tokens: [{"old":"/api/v1/organizers","type":0,"val":"api","end":""},{"old":"/api/v1/organizers","type":0,"val":"v1","end":""},{"old":"/api/v1/organizers","type":0,"val":"organizers","end":""}],
    types: placeholder as Registry['organizers.organizers.index']['types'],
  },
  'organizers.organizers.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/organizers/:id',
    tokens: [{"old":"/api/v1/organizers/:id","type":0,"val":"api","end":""},{"old":"/api/v1/organizers/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/organizers/:id","type":0,"val":"organizers","end":""},{"old":"/api/v1/organizers/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['organizers.organizers.show']['types'],
  },
  'organizers.organizers.contact': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/organizers/:id/contact',
    tokens: [{"old":"/api/v1/organizers/:id/contact","type":0,"val":"api","end":""},{"old":"/api/v1/organizers/:id/contact","type":0,"val":"v1","end":""},{"old":"/api/v1/organizers/:id/contact","type":0,"val":"organizers","end":""},{"old":"/api/v1/organizers/:id/contact","type":1,"val":"id","end":""},{"old":"/api/v1/organizers/:id/contact","type":0,"val":"contact","end":""}],
    types: placeholder as Registry['organizers.organizers.contact']['types'],
  },
  'organizers.organizers.draft': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/organizers/:id/draft',
    tokens: [{"old":"/api/v1/organizers/:id/draft","type":0,"val":"api","end":""},{"old":"/api/v1/organizers/:id/draft","type":0,"val":"v1","end":""},{"old":"/api/v1/organizers/:id/draft","type":0,"val":"organizers","end":""},{"old":"/api/v1/organizers/:id/draft","type":1,"val":"id","end":""},{"old":"/api/v1/organizers/:id/draft","type":0,"val":"draft","end":""}],
    types: placeholder as Registry['organizers.organizers.draft']['types'],
  },
  'organizers.organizers.send': {
    methods: ["POST"],
    pattern: '/api/v1/organizers/:id/send',
    tokens: [{"old":"/api/v1/organizers/:id/send","type":0,"val":"api","end":""},{"old":"/api/v1/organizers/:id/send","type":0,"val":"v1","end":""},{"old":"/api/v1/organizers/:id/send","type":0,"val":"organizers","end":""},{"old":"/api/v1/organizers/:id/send","type":1,"val":"id","end":""},{"old":"/api/v1/organizers/:id/send","type":0,"val":"send","end":""}],
    types: placeholder as Registry['organizers.organizers.send']['types'],
  },
  'organizers.organizers.outcome': {
    methods: ["POST"],
    pattern: '/api/v1/organizers/:id/emails/:emailId/outcome',
    tokens: [{"old":"/api/v1/organizers/:id/emails/:emailId/outcome","type":0,"val":"api","end":""},{"old":"/api/v1/organizers/:id/emails/:emailId/outcome","type":0,"val":"v1","end":""},{"old":"/api/v1/organizers/:id/emails/:emailId/outcome","type":0,"val":"organizers","end":""},{"old":"/api/v1/organizers/:id/emails/:emailId/outcome","type":1,"val":"id","end":""},{"old":"/api/v1/organizers/:id/emails/:emailId/outcome","type":0,"val":"emails","end":""},{"old":"/api/v1/organizers/:id/emails/:emailId/outcome","type":1,"val":"emailId","end":""},{"old":"/api/v1/organizers/:id/emails/:emailId/outcome","type":0,"val":"outcome","end":""}],
    types: placeholder as Registry['organizers.organizers.outcome']['types'],
  },
  'format_changes.format_changes.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/format-changes',
    tokens: [{"old":"/api/v1/format-changes","type":0,"val":"api","end":""},{"old":"/api/v1/format-changes","type":0,"val":"v1","end":""},{"old":"/api/v1/format-changes","type":0,"val":"format-changes","end":""}],
    types: placeholder as Registry['format_changes.format_changes.index']['types'],
  },
  'format_changes.format_changes.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/format-changes/:id',
    tokens: [{"old":"/api/v1/format-changes/:id","type":0,"val":"api","end":""},{"old":"/api/v1/format-changes/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/format-changes/:id","type":0,"val":"format-changes","end":""},{"old":"/api/v1/format-changes/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['format_changes.format_changes.show']['types'],
  },
  'format_changes.format_changes.store': {
    methods: ["POST"],
    pattern: '/api/v1/format-changes',
    tokens: [{"old":"/api/v1/format-changes","type":0,"val":"api","end":""},{"old":"/api/v1/format-changes","type":0,"val":"v1","end":""},{"old":"/api/v1/format-changes","type":0,"val":"format-changes","end":""}],
    types: placeholder as Registry['format_changes.format_changes.store']['types'],
  },
  'format_changes.format_changes.update': {
    methods: ["PUT"],
    pattern: '/api/v1/format-changes/:id',
    tokens: [{"old":"/api/v1/format-changes/:id","type":0,"val":"api","end":""},{"old":"/api/v1/format-changes/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/format-changes/:id","type":0,"val":"format-changes","end":""},{"old":"/api/v1/format-changes/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['format_changes.format_changes.update']['types'],
  },
  'format_changes.format_changes.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/format-changes/:id',
    tokens: [{"old":"/api/v1/format-changes/:id","type":0,"val":"api","end":""},{"old":"/api/v1/format-changes/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/format-changes/:id","type":0,"val":"format-changes","end":""},{"old":"/api/v1/format-changes/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['format_changes.format_changes.destroy']['types'],
  },
  'meta.meta.deck_scores': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/meta/deck-scores',
    tokens: [{"old":"/api/v1/meta/deck-scores","type":0,"val":"api","end":""},{"old":"/api/v1/meta/deck-scores","type":0,"val":"v1","end":""},{"old":"/api/v1/meta/deck-scores","type":0,"val":"meta","end":""},{"old":"/api/v1/meta/deck-scores","type":0,"val":"deck-scores","end":""}],
    types: placeholder as Registry['meta.meta.deck_scores']['types'],
  },
  'meta.meta.deck_cards': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/meta/deck-cards',
    tokens: [{"old":"/api/v1/meta/deck-cards","type":0,"val":"api","end":""},{"old":"/api/v1/meta/deck-cards","type":0,"val":"v1","end":""},{"old":"/api/v1/meta/deck-cards","type":0,"val":"meta","end":""},{"old":"/api/v1/meta/deck-cards","type":0,"val":"deck-cards","end":""}],
    types: placeholder as Registry['meta.meta.deck_cards']['types'],
  },
  'meta.meta.deck_trend': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/meta/deck-trend',
    tokens: [{"old":"/api/v1/meta/deck-trend","type":0,"val":"api","end":""},{"old":"/api/v1/meta/deck-trend","type":0,"val":"v1","end":""},{"old":"/api/v1/meta/deck-trend","type":0,"val":"meta","end":""},{"old":"/api/v1/meta/deck-trend","type":0,"val":"deck-trend","end":""}],
    types: placeholder as Registry['meta.meta.deck_trend']['types'],
  },
  'meta.meta.deck_matchups': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/meta/deck-matchups',
    tokens: [{"old":"/api/v1/meta/deck-matchups","type":0,"val":"api","end":""},{"old":"/api/v1/meta/deck-matchups","type":0,"val":"v1","end":""},{"old":"/api/v1/meta/deck-matchups","type":0,"val":"meta","end":""},{"old":"/api/v1/meta/deck-matchups","type":0,"val":"deck-matchups","end":""}],
    types: placeholder as Registry['meta.meta.deck_matchups']['types'],
  },
  'meta.meta.card_meta': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/meta/card-meta',
    tokens: [{"old":"/api/v1/meta/card-meta","type":0,"val":"api","end":""},{"old":"/api/v1/meta/card-meta","type":0,"val":"v1","end":""},{"old":"/api/v1/meta/card-meta","type":0,"val":"meta","end":""},{"old":"/api/v1/meta/card-meta","type":0,"val":"card-meta","end":""}],
    types: placeholder as Registry['meta.meta.card_meta']['types'],
  },
  'meta.meta.card_highlights': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/meta/card-highlights',
    tokens: [{"old":"/api/v1/meta/card-highlights","type":0,"val":"api","end":""},{"old":"/api/v1/meta/card-highlights","type":0,"val":"v1","end":""},{"old":"/api/v1/meta/card-highlights","type":0,"val":"meta","end":""},{"old":"/api/v1/meta/card-highlights","type":0,"val":"card-highlights","end":""}],
    types: placeholder as Registry['meta.meta.card_highlights']['types'],
  },
  'meta.meta.matchups': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/meta/matchups',
    tokens: [{"old":"/api/v1/meta/matchups","type":0,"val":"api","end":""},{"old":"/api/v1/meta/matchups","type":0,"val":"v1","end":""},{"old":"/api/v1/meta/matchups","type":0,"val":"meta","end":""},{"old":"/api/v1/meta/matchups","type":0,"val":"matchups","end":""}],
    types: placeholder as Registry['meta.meta.matchups']['types'],
  },
  'cards.cards.art': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/cards/art',
    tokens: [{"old":"/api/v1/cards/art","type":0,"val":"api","end":""},{"old":"/api/v1/cards/art","type":0,"val":"v1","end":""},{"old":"/api/v1/cards/art","type":0,"val":"cards","end":""},{"old":"/api/v1/cards/art","type":0,"val":"art","end":""}],
    types: placeholder as Registry['cards.cards.art']['types'],
  },
  'cards.cards.sets': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/cards/sets',
    tokens: [{"old":"/api/v1/cards/sets","type":0,"val":"api","end":""},{"old":"/api/v1/cards/sets","type":0,"val":"v1","end":""},{"old":"/api/v1/cards/sets","type":0,"val":"cards","end":""},{"old":"/api/v1/cards/sets","type":0,"val":"sets","end":""}],
    types: placeholder as Registry['cards.cards.sets']['types'],
  },
  'cards.cards.search': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/cards/search',
    tokens: [{"old":"/api/v1/cards/search","type":0,"val":"api","end":""},{"old":"/api/v1/cards/search","type":0,"val":"v1","end":""},{"old":"/api/v1/cards/search","type":0,"val":"cards","end":""},{"old":"/api/v1/cards/search","type":0,"val":"search","end":""}],
    types: placeholder as Registry['cards.cards.search']['types'],
  },
  'cards.cards.unresolved': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/cards/unresolved',
    tokens: [{"old":"/api/v1/cards/unresolved","type":0,"val":"api","end":""},{"old":"/api/v1/cards/unresolved","type":0,"val":"v1","end":""},{"old":"/api/v1/cards/unresolved","type":0,"val":"cards","end":""},{"old":"/api/v1/cards/unresolved","type":0,"val":"unresolved","end":""}],
    types: placeholder as Registry['cards.cards.unresolved']['types'],
  },
  'cards.cards.alias': {
    methods: ["POST"],
    pattern: '/api/v1/cards/aliases',
    tokens: [{"old":"/api/v1/cards/aliases","type":0,"val":"api","end":""},{"old":"/api/v1/cards/aliases","type":0,"val":"v1","end":""},{"old":"/api/v1/cards/aliases","type":0,"val":"cards","end":""},{"old":"/api/v1/cards/aliases","type":0,"val":"aliases","end":""}],
    types: placeholder as Registry['cards.cards.alias']['types'],
  },
  'cards.cards.prices': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/cards/:id/prices',
    tokens: [{"old":"/api/v1/cards/:id/prices","type":0,"val":"api","end":""},{"old":"/api/v1/cards/:id/prices","type":0,"val":"v1","end":""},{"old":"/api/v1/cards/:id/prices","type":0,"val":"cards","end":""},{"old":"/api/v1/cards/:id/prices","type":1,"val":"id","end":""},{"old":"/api/v1/cards/:id/prices","type":0,"val":"prices","end":""}],
    types: placeholder as Registry['cards.cards.prices']['types'],
  },
  'cards.cards.printings': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/cards/:id/printings',
    tokens: [{"old":"/api/v1/cards/:id/printings","type":0,"val":"api","end":""},{"old":"/api/v1/cards/:id/printings","type":0,"val":"v1","end":""},{"old":"/api/v1/cards/:id/printings","type":0,"val":"cards","end":""},{"old":"/api/v1/cards/:id/printings","type":1,"val":"id","end":""},{"old":"/api/v1/cards/:id/printings","type":0,"val":"printings","end":""}],
    types: placeholder as Registry['cards.cards.printings']['types'],
  },
  'cards.cards.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/cards',
    tokens: [{"old":"/api/v1/cards","type":0,"val":"api","end":""},{"old":"/api/v1/cards","type":0,"val":"v1","end":""},{"old":"/api/v1/cards","type":0,"val":"cards","end":""}],
    types: placeholder as Registry['cards.cards.index']['types'],
  },
  'articles.articles.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/articles',
    tokens: [{"old":"/api/v1/articles","type":0,"val":"api","end":""},{"old":"/api/v1/articles","type":0,"val":"v1","end":""},{"old":"/api/v1/articles","type":0,"val":"articles","end":""}],
    types: placeholder as Registry['articles.articles.index']['types'],
  },
  'entries.entries.base_archetypes': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/entries/base-archetypes',
    tokens: [{"old":"/api/v1/entries/base-archetypes","type":0,"val":"api","end":""},{"old":"/api/v1/entries/base-archetypes","type":0,"val":"v1","end":""},{"old":"/api/v1/entries/base-archetypes","type":0,"val":"entries","end":""},{"old":"/api/v1/entries/base-archetypes","type":0,"val":"base-archetypes","end":""}],
    types: placeholder as Registry['entries.entries.base_archetypes']['types'],
  },
  'entries.entries.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/entries',
    tokens: [{"old":"/api/v1/entries","type":0,"val":"api","end":""},{"old":"/api/v1/entries","type":0,"val":"v1","end":""},{"old":"/api/v1/entries","type":0,"val":"entries","end":""}],
    types: placeholder as Registry['entries.entries.index']['types'],
  },
  'entries.entries.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/entries/:id',
    tokens: [{"old":"/api/v1/entries/:id","type":0,"val":"api","end":""},{"old":"/api/v1/entries/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/entries/:id","type":0,"val":"entries","end":""},{"old":"/api/v1/entries/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['entries.entries.show']['types'],
  },
  'releases.releases.latest': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/releases/latest',
    tokens: [{"old":"/api/v1/releases/latest","type":0,"val":"api","end":""},{"old":"/api/v1/releases/latest","type":0,"val":"v1","end":""},{"old":"/api/v1/releases/latest","type":0,"val":"releases","end":""},{"old":"/api/v1/releases/latest","type":0,"val":"latest","end":""}],
    types: placeholder as Registry['releases.releases.latest']['types'],
  },
  'releases.releases.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/releases',
    tokens: [{"old":"/api/v1/releases","type":0,"val":"api","end":""},{"old":"/api/v1/releases","type":0,"val":"v1","end":""},{"old":"/api/v1/releases","type":0,"val":"releases","end":""}],
    types: placeholder as Registry['releases.releases.index']['types'],
  },
  'collection.collection.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/collection',
    tokens: [{"old":"/api/v1/collection","type":0,"val":"api","end":""},{"old":"/api/v1/collection","type":0,"val":"v1","end":""},{"old":"/api/v1/collection","type":0,"val":"collection","end":""}],
    types: placeholder as Registry['collection.collection.index']['types'],
  },
  'collection.collection.owned': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/collection/owned',
    tokens: [{"old":"/api/v1/collection/owned","type":0,"val":"api","end":""},{"old":"/api/v1/collection/owned","type":0,"val":"v1","end":""},{"old":"/api/v1/collection/owned","type":0,"val":"collection","end":""},{"old":"/api/v1/collection/owned","type":0,"val":"owned","end":""}],
    types: placeholder as Registry['collection.collection.owned']['types'],
  },
  'collection.collection.for_card': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/collection/cards/:id',
    tokens: [{"old":"/api/v1/collection/cards/:id","type":0,"val":"api","end":""},{"old":"/api/v1/collection/cards/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/collection/cards/:id","type":0,"val":"collection","end":""},{"old":"/api/v1/collection/cards/:id","type":0,"val":"cards","end":""},{"old":"/api/v1/collection/cards/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['collection.collection.for_card']['types'],
  },
  'collection.collection.store': {
    methods: ["POST"],
    pattern: '/api/v1/collection',
    tokens: [{"old":"/api/v1/collection","type":0,"val":"api","end":""},{"old":"/api/v1/collection","type":0,"val":"v1","end":""},{"old":"/api/v1/collection","type":0,"val":"collection","end":""}],
    types: placeholder as Registry['collection.collection.store']['types'],
  },
  'collection.collection.set_printing': {
    methods: ["PUT"],
    pattern: '/api/v1/collection/printings/:id',
    tokens: [{"old":"/api/v1/collection/printings/:id","type":0,"val":"api","end":""},{"old":"/api/v1/collection/printings/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/collection/printings/:id","type":0,"val":"collection","end":""},{"old":"/api/v1/collection/printings/:id","type":0,"val":"printings","end":""},{"old":"/api/v1/collection/printings/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['collection.collection.set_printing']['types'],
  },
  'collection.collection.update': {
    methods: ["PUT"],
    pattern: '/api/v1/collection/:id',
    tokens: [{"old":"/api/v1/collection/:id","type":0,"val":"api","end":""},{"old":"/api/v1/collection/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/collection/:id","type":0,"val":"collection","end":""},{"old":"/api/v1/collection/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['collection.collection.update']['types'],
  },
  'collection.collection.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/collection/:id',
    tokens: [{"old":"/api/v1/collection/:id","type":0,"val":"api","end":""},{"old":"/api/v1/collection/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/collection/:id","type":0,"val":"collection","end":""},{"old":"/api/v1/collection/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['collection.collection.destroy']['types'],
  },
  'loans.loans.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/loans',
    tokens: [{"old":"/api/v1/loans","type":0,"val":"api","end":""},{"old":"/api/v1/loans","type":0,"val":"v1","end":""},{"old":"/api/v1/loans","type":0,"val":"loans","end":""}],
    types: placeholder as Registry['loans.loans.index']['types'],
  },
  'loans.loans.people': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/loans/people',
    tokens: [{"old":"/api/v1/loans/people","type":0,"val":"api","end":""},{"old":"/api/v1/loans/people","type":0,"val":"v1","end":""},{"old":"/api/v1/loans/people","type":0,"val":"loans","end":""},{"old":"/api/v1/loans/people","type":0,"val":"people","end":""}],
    types: placeholder as Registry['loans.loans.people']['types'],
  },
  'loans.loans.store': {
    methods: ["POST"],
    pattern: '/api/v1/loans',
    tokens: [{"old":"/api/v1/loans","type":0,"val":"api","end":""},{"old":"/api/v1/loans","type":0,"val":"v1","end":""},{"old":"/api/v1/loans","type":0,"val":"loans","end":""}],
    types: placeholder as Registry['loans.loans.store']['types'],
  },
  'loans.loans.returned': {
    methods: ["POST"],
    pattern: '/api/v1/loans/:id/returned',
    tokens: [{"old":"/api/v1/loans/:id/returned","type":0,"val":"api","end":""},{"old":"/api/v1/loans/:id/returned","type":0,"val":"v1","end":""},{"old":"/api/v1/loans/:id/returned","type":0,"val":"loans","end":""},{"old":"/api/v1/loans/:id/returned","type":1,"val":"id","end":""},{"old":"/api/v1/loans/:id/returned","type":0,"val":"returned","end":""}],
    types: placeholder as Registry['loans.loans.returned']['types'],
  },
  'sign_ins.sign_ins.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/sign-ins',
    tokens: [{"old":"/api/v1/sign-ins","type":0,"val":"api","end":""},{"old":"/api/v1/sign-ins","type":0,"val":"v1","end":""},{"old":"/api/v1/sign-ins","type":0,"val":"sign-ins","end":""}],
    types: placeholder as Registry['sign_ins.sign_ins.index']['types'],
  },
  'jobs.jobs.definitions': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/jobs/definitions',
    tokens: [{"old":"/api/v1/jobs/definitions","type":0,"val":"api","end":""},{"old":"/api/v1/jobs/definitions","type":0,"val":"v1","end":""},{"old":"/api/v1/jobs/definitions","type":0,"val":"jobs","end":""},{"old":"/api/v1/jobs/definitions","type":0,"val":"definitions","end":""}],
    types: placeholder as Registry['jobs.jobs.definitions']['types'],
  },
  'jobs.jobs.active': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/jobs/active',
    tokens: [{"old":"/api/v1/jobs/active","type":0,"val":"api","end":""},{"old":"/api/v1/jobs/active","type":0,"val":"v1","end":""},{"old":"/api/v1/jobs/active","type":0,"val":"jobs","end":""},{"old":"/api/v1/jobs/active","type":0,"val":"active","end":""}],
    types: placeholder as Registry['jobs.jobs.active']['types'],
  },
  'jobs.jobs.dispatch': {
    methods: ["POST"],
    pattern: '/api/v1/jobs/dispatch',
    tokens: [{"old":"/api/v1/jobs/dispatch","type":0,"val":"api","end":""},{"old":"/api/v1/jobs/dispatch","type":0,"val":"v1","end":""},{"old":"/api/v1/jobs/dispatch","type":0,"val":"jobs","end":""},{"old":"/api/v1/jobs/dispatch","type":0,"val":"dispatch","end":""}],
    types: placeholder as Registry['jobs.jobs.dispatch']['types'],
  },
  'jobs.jobs.dismiss': {
    methods: ["POST"],
    pattern: '/api/v1/jobs/dismiss/:jobId',
    tokens: [{"old":"/api/v1/jobs/dismiss/:jobId","type":0,"val":"api","end":""},{"old":"/api/v1/jobs/dismiss/:jobId","type":0,"val":"v1","end":""},{"old":"/api/v1/jobs/dismiss/:jobId","type":0,"val":"jobs","end":""},{"old":"/api/v1/jobs/dismiss/:jobId","type":0,"val":"dismiss","end":""},{"old":"/api/v1/jobs/dismiss/:jobId","type":1,"val":"jobId","end":""}],
    types: placeholder as Registry['jobs.jobs.dismiss']['types'],
  },
  'jobs.jobs.index_schedules': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/jobs/schedules',
    tokens: [{"old":"/api/v1/jobs/schedules","type":0,"val":"api","end":""},{"old":"/api/v1/jobs/schedules","type":0,"val":"v1","end":""},{"old":"/api/v1/jobs/schedules","type":0,"val":"jobs","end":""},{"old":"/api/v1/jobs/schedules","type":0,"val":"schedules","end":""}],
    types: placeholder as Registry['jobs.jobs.index_schedules']['types'],
  },
  'jobs.jobs.store_schedule': {
    methods: ["POST"],
    pattern: '/api/v1/jobs/schedules',
    tokens: [{"old":"/api/v1/jobs/schedules","type":0,"val":"api","end":""},{"old":"/api/v1/jobs/schedules","type":0,"val":"v1","end":""},{"old":"/api/v1/jobs/schedules","type":0,"val":"jobs","end":""},{"old":"/api/v1/jobs/schedules","type":0,"val":"schedules","end":""}],
    types: placeholder as Registry['jobs.jobs.store_schedule']['types'],
  },
  'jobs.jobs.destroy_schedule': {
    methods: ["DELETE"],
    pattern: '/api/v1/jobs/schedules/:id',
    tokens: [{"old":"/api/v1/jobs/schedules/:id","type":0,"val":"api","end":""},{"old":"/api/v1/jobs/schedules/:id","type":0,"val":"v1","end":""},{"old":"/api/v1/jobs/schedules/:id","type":0,"val":"jobs","end":""},{"old":"/api/v1/jobs/schedules/:id","type":0,"val":"schedules","end":""},{"old":"/api/v1/jobs/schedules/:id","type":1,"val":"id","end":""}],
    types: placeholder as Registry['jobs.jobs.destroy_schedule']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
