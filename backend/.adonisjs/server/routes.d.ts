import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'auth.auth.signup': { paramsTuple?: []; params?: {} }
    'auth.auth.login': { paramsTuple?: []; params?: {} }
    'profile.auth.profile': { paramsTuple?: []; params?: {} }
    'profile.auth.logout': { paramsTuple?: []; params?: {} }
    'profile.scope.show': { paramsTuple?: []; params?: {} }
    'profile.scope.update': { paramsTuple?: []; params?: {} }
    'roles.roles.index': { paramsTuple?: []; params?: {} }
    'roles.roles.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'roles.roles.store': { paramsTuple?: []; params?: {} }
    'roles.roles.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'roles.roles.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'permissions.permissions.index': { paramsTuple?: []; params?: {} }
    'permissions.permissions.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.index': { paramsTuple?: []; params?: {} }
    'users.users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.store': { paramsTuple?: []; params?: {} }
    'users.users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobRuns.job_runs.index': { paramsTuple?: []; params?: {} }
    'jobRuns.job_runs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'tournaments.tournaments.index': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.facets': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'players.players.index': { paramsTuple?: []; params?: {} }
    'players.players.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'meta.meta.deck_scores': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_cards': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_trend': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_matchups': { paramsTuple?: []; params?: {} }
    'meta.meta.card_meta': { paramsTuple?: []; params?: {} }
    'meta.meta.matchups': { paramsTuple?: []; params?: {} }
    'cards.cards.art': { paramsTuple?: []; params?: {} }
    'cards.cards.index': { paramsTuple?: []; params?: {} }
    'entries.entries.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.jobs.definitions': { paramsTuple?: []; params?: {} }
    'jobs.jobs.active': { paramsTuple?: []; params?: {} }
    'jobs.jobs.dispatch': { paramsTuple?: []; params?: {} }
    'jobs.jobs.dismiss': { paramsTuple: [ParamValue]; params: {'jobId': ParamValue} }
    'jobs.jobs.index_schedules': { paramsTuple?: []; params?: {} }
    'jobs.jobs.store_schedule': { paramsTuple?: []; params?: {} }
    'jobs.jobs.destroy_schedule': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'event_stream': { paramsTuple?: []; params?: {} }
    'subscribe': { paramsTuple?: []; params?: {} }
    'unsubscribe': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'profile.auth.profile': { paramsTuple?: []; params?: {} }
    'profile.scope.show': { paramsTuple?: []; params?: {} }
    'roles.roles.index': { paramsTuple?: []; params?: {} }
    'roles.roles.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'permissions.permissions.index': { paramsTuple?: []; params?: {} }
    'permissions.permissions.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.index': { paramsTuple?: []; params?: {} }
    'users.users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobRuns.job_runs.index': { paramsTuple?: []; params?: {} }
    'jobRuns.job_runs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'tournaments.tournaments.index': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.facets': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'players.players.index': { paramsTuple?: []; params?: {} }
    'players.players.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'meta.meta.deck_scores': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_cards': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_trend': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_matchups': { paramsTuple?: []; params?: {} }
    'meta.meta.card_meta': { paramsTuple?: []; params?: {} }
    'meta.meta.matchups': { paramsTuple?: []; params?: {} }
    'cards.cards.art': { paramsTuple?: []; params?: {} }
    'cards.cards.index': { paramsTuple?: []; params?: {} }
    'entries.entries.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.jobs.definitions': { paramsTuple?: []; params?: {} }
    'jobs.jobs.active': { paramsTuple?: []; params?: {} }
    'jobs.jobs.index_schedules': { paramsTuple?: []; params?: {} }
    'event_stream': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'profile.auth.profile': { paramsTuple?: []; params?: {} }
    'profile.scope.show': { paramsTuple?: []; params?: {} }
    'roles.roles.index': { paramsTuple?: []; params?: {} }
    'roles.roles.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'permissions.permissions.index': { paramsTuple?: []; params?: {} }
    'permissions.permissions.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.index': { paramsTuple?: []; params?: {} }
    'users.users.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobRuns.job_runs.index': { paramsTuple?: []; params?: {} }
    'jobRuns.job_runs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'tournaments.tournaments.index': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.facets': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'players.players.index': { paramsTuple?: []; params?: {} }
    'players.players.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'meta.meta.deck_scores': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_cards': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_trend': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_matchups': { paramsTuple?: []; params?: {} }
    'meta.meta.card_meta': { paramsTuple?: []; params?: {} }
    'meta.meta.matchups': { paramsTuple?: []; params?: {} }
    'cards.cards.art': { paramsTuple?: []; params?: {} }
    'cards.cards.index': { paramsTuple?: []; params?: {} }
    'entries.entries.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.jobs.definitions': { paramsTuple?: []; params?: {} }
    'jobs.jobs.active': { paramsTuple?: []; params?: {} }
    'jobs.jobs.index_schedules': { paramsTuple?: []; params?: {} }
    'event_stream': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'auth.auth.signup': { paramsTuple?: []; params?: {} }
    'auth.auth.login': { paramsTuple?: []; params?: {} }
    'profile.auth.logout': { paramsTuple?: []; params?: {} }
    'roles.roles.store': { paramsTuple?: []; params?: {} }
    'users.users.store': { paramsTuple?: []; params?: {} }
    'jobs.jobs.dispatch': { paramsTuple?: []; params?: {} }
    'jobs.jobs.dismiss': { paramsTuple: [ParamValue]; params: {'jobId': ParamValue} }
    'jobs.jobs.store_schedule': { paramsTuple?: []; params?: {} }
    'subscribe': { paramsTuple?: []; params?: {} }
    'unsubscribe': { paramsTuple?: []; params?: {} }
  }
  PUT: {
    'profile.scope.update': { paramsTuple?: []; params?: {} }
    'roles.roles.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  DELETE: {
    'roles.roles.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.jobs.destroy_schedule': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}