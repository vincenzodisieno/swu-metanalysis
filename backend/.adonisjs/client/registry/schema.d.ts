/* eslint-disable prettier/prettier */
/// <reference path="../manifest.d.ts" />

import type { ExtractBody, ExtractErrorResponse, ExtractQuery, ExtractQueryForGet, ExtractResponse } from '@tuyau/core/types'
import type { InferInput, SimpleError } from '@vinejs/vine/types'

export type ParamValue = string | number | bigint | boolean

export interface Registry {
  'event_stream': {
    methods: ["GET","HEAD"]
    pattern: '/__transmit/events'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
    }
  }
  'subscribe': {
    methods: ["POST"]
    pattern: '/__transmit/subscribe'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
    }
  }
  'unsubscribe': {
    methods: ["POST"]
    pattern: '/__transmit/unsubscribe'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: unknown
      errorResponse: unknown
    }
  }
  'usage.usage.store': {
    methods: ["POST"]
    pattern: '/api/v1/usage'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/usage').usageEventsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/usage').usageEventsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/usage_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/usage_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'usage.error_reports.store': {
    methods: ["POST"]
    pattern: '/api/v1/usage/errors'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/usage').errorReportValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/usage').errorReportValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/error_reports_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/error_reports_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.auth.signup': {
    methods: ["POST"]
    pattern: '/api/v1/auth/signup'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').signupValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').signupValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['signup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['signup']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.auth.login': {
    methods: ["POST"]
    pattern: '/api/v1/auth/login'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').loginValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').loginValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['login']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['login']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.auth.guest': {
    methods: ["POST"]
    pattern: '/api/v1/auth/guest'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['guest']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['guest']>>>
    }
  }
  'auth.auth.forgot_password': {
    methods: ["POST"]
    pattern: '/api/v1/auth/forgot-password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').forgotPasswordValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').forgotPasswordValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['forgotPassword']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['forgotPassword']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.auth.check_reset_token': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/auth/reset-password/:token'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { token: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['checkResetToken']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['checkResetToken']>>>
    }
  }
  'auth.auth.reset_password': {
    methods: ["POST"]
    pattern: '/api/v1/auth/reset-password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').resetPasswordValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').resetPasswordValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resetPassword']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resetPassword']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.auth.verify_email': {
    methods: ["POST"]
    pattern: '/api/v1/auth/verify-email'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').verifyEmailValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').verifyEmailValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['verifyEmail']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['verifyEmail']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.auth.resend_verification': {
    methods: ["POST"]
    pattern: '/api/v1/auth/resend-verification'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').resendVerificationValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').resendVerificationValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resendVerification']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resendVerification']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'profile.auth.profile': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/account/profile'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['profile']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['profile']>>>
    }
  }
  'profile.auth.logout': {
    methods: ["POST"]
    pattern: '/api/v1/account/logout'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['logout']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['logout']>>>
    }
  }
  'profile.scope.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/account/scope'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/scope_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/scope_controller').default['show']>>>
    }
  }
  'profile.scope.update': {
    methods: ["PUT"]
    pattern: '/api/v1/account/scope'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').saveScopeValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').saveScopeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/scope_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/scope_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'roles.roles.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/roles'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/role').listRolesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/roles_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/roles_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'roles.roles.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/roles/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/roles_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/roles_controller').default['show']>>>
    }
  }
  'roles.roles.store': {
    methods: ["POST"]
    pattern: '/api/v1/roles'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/role').createRoleValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/role').createRoleValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/roles_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/roles_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'roles.roles.update': {
    methods: ["PUT"]
    pattern: '/api/v1/roles/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/role').updateRoleValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/role').updateRoleValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/roles_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/roles_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'roles.roles.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/roles/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/roles_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/roles_controller').default['destroy']>>>
    }
  }
  'permissions.permissions.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/permissions'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/permission').listPermissionsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/permissions_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/permissions_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'permissions.permissions.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/permissions/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/permissions_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/permissions_controller').default['show']>>>
    }
  }
  'users.users.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/users'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/user').listUsersValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'users.users.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/users/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['show']>>>
    }
  }
  'users.users.store': {
    methods: ["POST"]
    pattern: '/api/v1/users'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').createUserValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/user').createUserValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'users.users.invite': {
    methods: ["POST"]
    pattern: '/api/v1/users/:id/invite'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['invite']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['invite']>>>
    }
  }
  'users.users.update': {
    methods: ["PUT"]
    pattern: '/api/v1/users/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/user').updateUserValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/user').updateUserValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'users.users.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/users/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/users_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/users_controller').default['destroy']>>>
    }
  }
  'jobRuns.job_runs.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/job-runs'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/job_run').listJobRunsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/job_runs_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/job_runs_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobRuns.job_runs.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/job-runs/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/job_runs_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/job_runs_controller').default['show']>>>
    }
  }
  'tournaments.tournaments.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/tournaments'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/tournament').listTournamentsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'tournaments.tournaments.facets': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/tournaments/facets'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['facets']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['facets']>>>
    }
  }
  'tournaments.tournaments.places': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/tournaments/places'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/tournament').listPlacesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['places']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['places']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'tournaments.upcoming.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/tournaments/upcoming'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/upcoming').upcomingCalendarValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/upcoming_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/upcoming_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'tournaments.tournaments.cards': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/tournaments/:id/cards'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['cards']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['cards']>>>
    }
  }
  'tournaments.tournaments.decks': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/tournaments/:id/decks'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['decks']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['decks']>>>
    }
  }
  'tournaments.tournaments.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/tournaments/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/tournaments_controller').default['show']>>>
    }
  }
  'cardAliases.cards.aliases': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/card-aliases'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['aliases']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['aliases']>>>
    }
  }
  'cardAliases.cards.remove_alias': {
    methods: ["DELETE"]
    pattern: '/api/v1/card-aliases/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['removeAlias']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['removeAlias']>>>
    }
  }
  'cardSlots.cards.assign_slot': {
    methods: ["POST"]
    pattern: '/api/v1/card-slots'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/card').assignSlotValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/card').assignSlotValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['assignSlot']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['assignSlot']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'players.players.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/players'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/player').listPlayersValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/players_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/players_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'players.players.overview': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/players/years/:year'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { year: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/player').yearValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/players_controller').default['overview']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/players_controller').default['overview']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'players.players.insights': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/players/:id/insights'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/player').showPlayerValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/players_controller').default['insights']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/players_controller').default['insights']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'players.players.year': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/players/:id/years/:year'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; year: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/player').playerYearValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/players_controller').default['year']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/players_controller').default['year']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'players.players.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/players/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/player').showPlayerValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/players_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/players_controller').default['show']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'organizers.organizers.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/organizers'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/organizer').listOrganizersValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'organizers.organizers.season': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/organizers/:id/season'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/organizer').organizerSeasonValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['season']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['season']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'organizers.organizers.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/organizers/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['show']>>>
    }
  }
  'organizers_contact.organizers.contact': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/organizers/:id/contact'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['contact']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['contact']>>>
    }
  }
  'organizers_contact.organizers.draft': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/organizers/:id/draft'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['draft']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['draft']>>>
    }
  }
  'organizers_contact.organizers.send': {
    methods: ["POST"]
    pattern: '/api/v1/organizers/:id/send'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/organizer').sendOrganizerMailValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/organizer').sendOrganizerMailValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['send']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['send']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'organizers_contact.organizers.outcome': {
    methods: ["POST"]
    pattern: '/api/v1/organizers/:id/emails/:emailId/outcome'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/organizer').recordOutcomeValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; emailId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/organizer').recordOutcomeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['outcome']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/organizers_controller').default['outcome']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'format_changes.format_changes.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/format-changes'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/format_change').listFormatChangesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'format_changes.format_changes.impact': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/format-changes/impact'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/format_change').formatChangeImpactValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['impact']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['impact']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'format_changes.format_changes.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/format-changes/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['show']>>>
    }
  }
  'format_changes.format_changes.store': {
    methods: ["POST"]
    pattern: '/api/v1/format-changes'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/format_change').createFormatChangeValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/format_change').createFormatChangeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'format_changes.format_changes.update': {
    methods: ["PUT"]
    pattern: '/api/v1/format-changes/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/format_change').updateFormatChangeValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/format_change').updateFormatChangeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'format_changes.format_changes.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/format-changes/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/format_changes_controller').default['destroy']>>>
    }
  }
  'meta.meta.deck_scores': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/deck-scores'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').deckScoresValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckScores']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckScores']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.deck_cards': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/deck-cards'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').deckCardsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckCards']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckCards']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.deck_suggestion': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/deck-suggestion'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').deckSuggestionValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckSuggestion']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckSuggestion']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.deck_trend': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/deck-trend'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').deckTrendValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckTrend']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckTrend']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.deck_matchups': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/deck-matchups'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').deckMatchupsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckMatchups']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckMatchups']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.deck_pilots': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/deck-pilots'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').deckMatchupsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckPilots']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['deckPilots']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.field': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/field'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').fieldValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['field']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['field']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.field_deck': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/field-deck'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').fieldDeckValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['fieldDeck']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['fieldDeck']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.practice': {
    methods: ["POST"]
    pattern: '/api/v1/meta/practice'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/meta').practiceValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/meta').practiceValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['practice']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['practice']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.card_meta': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/card-meta'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').cardMetaValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['cardMeta']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['cardMeta']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.compare': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/compare'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').compareScopesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['compare']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['compare']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.split': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/split'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').splitValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['split']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['split']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.card_highlights': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/card-highlights'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').cardHighlightsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['cardHighlights']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['cardHighlights']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.matchups': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/matchups'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').matchupsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['matchups']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['matchups']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.meta.coverage': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/coverage'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/meta').coverageValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['coverage']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/meta_controller').default['coverage']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'meta.windows.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/meta/windows'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/weekly').windowsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/windows_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/windows_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'weeks.weekly.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/weeks'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/weekly').weeksValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/weekly_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/weekly_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'weeks.weekly.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/weeks/report'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/weekly').weeklyReportValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/weekly_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/weekly_controller').default['show']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'weeks.weekly.pulse': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/weeks/pulse'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/weekly').weekendPulseValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/weekly_controller').default['pulse']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/weekly_controller').default['pulse']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'weeks.weekly.archetype': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/weeks/archetype'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/weekly').archetypeMovementValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/weekly_controller').default['archetype']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/weekly_controller').default['archetype']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'search.search.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/search'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/search').searchValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/search_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/search_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'explore.explore.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/explore'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/explore').exploreValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/explore_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/explore_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'cards.cards.art': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards/art'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['art']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['art']>>>
    }
  }
  'cards.cards.sets': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards/sets'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['sets']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['sets']>>>
    }
  }
  'cards.cards.facets': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards/facets'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['facets']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['facets']>>>
    }
  }
  'cards.cards.catalog_index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards/catalog-index'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/card').listCardsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['catalogIndex']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['catalogIndex']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'cards.cards.search': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards/search'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/card').searchCardsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['search']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['search']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'cards.cards.unresolved': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards/unresolved'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['unresolved']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['unresolved']>>>
    }
  }
  'cards.cards.alias': {
    methods: ["POST"]
    pattern: '/api/v1/cards/aliases'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/card').aliasCardValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/card').aliasCardValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['alias']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['alias']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'cards.cards.prices': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards/:id/prices'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/card').cardPricesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['prices']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['prices']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'cards.cards.printings': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards/:id/printings'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['printings']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['printings']>>>
    }
  }
  'cards.cards.neighbours': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards/:id/neighbours'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/card').cardNeighboursValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['neighbours']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['neighbours']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'cards.cards.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['show']>>>
    }
  }
  'cards.cards.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/cards'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/card').listCardsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/cards_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'prices.prices.rates': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/prices/rates'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/prices_controller').default['rates']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/prices_controller').default['rates']>>>
    }
  }
  'sitemap.sitemap.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/sitemap'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/sitemap_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/sitemap_controller').default['index']>>>
    }
  }
  'sitemap.sitemap.archetypes': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/sitemap/archetypes'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/sitemap_controller').default['archetypes']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/sitemap_controller').default['archetypes']>>>
    }
  }
  'sitemap.sitemap.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/sitemap/:resource'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { resource: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/sitemap_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/sitemap_controller').default['show']>>>
    }
  }
  'articles.articles.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/articles'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/article').listArticlesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/articles_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/articles_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'entries.entries.base_archetypes': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/entries/base-archetypes'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/entry').searchBaseArchetypesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/entries_controller').default['baseArchetypes']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/entries_controller').default['baseArchetypes']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'entries.entries.summary': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/entries/summary'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/entry').listEntriesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/entries_controller').default['summary']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/entries_controller').default['summary']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'entries.entries.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/entries'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/entry').listEntriesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/entries_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/entries_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'entries.entries.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/entries/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/entries_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/entries_controller').default['show']>>>
    }
  }
  'discord.discord.interactions': {
    methods: ["POST"]
    pattern: '/api/v1/discord/interactions'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/discord_controller').default['interactions']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/discord_controller').default['interactions']>>>
    }
  }
  'releases.releases.latest': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/releases/latest'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/releases_controller').default['latest']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/releases_controller').default['latest']>>>
    }
  }
  'releases.releases.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/releases'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/release').listReleasesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/releases_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/releases_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'status.status.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/status'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/status_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/status_controller').default['show']>>>
    }
  }
  'collection.collection.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/collection'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['index']>>>
    }
  }
  'collection.collection.owned': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/collection/owned'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['owned']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['owned']>>>
    }
  }
  'collection.collection.summary': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/collection/summary'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['summary']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['summary']>>>
    }
  }
  'collection.collection.coverage': {
    methods: ["POST"]
    pattern: '/api/v1/collection/coverage'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/collection').coverageValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/collection').coverageValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['coverage']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['coverage']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'collection.collection.for_card': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/collection/cards/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['forCard']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['forCard']>>>
    }
  }
  'collection.collection.store': {
    methods: ["POST"]
    pattern: '/api/v1/collection'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/collection').addCollectionItemValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/collection').addCollectionItemValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'collection.collection.set_printing': {
    methods: ["PUT"]
    pattern: '/api/v1/collection/printings/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/collection').setPrintingValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/collection').setPrintingValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['setPrinting']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['setPrinting']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'collection.collection.update': {
    methods: ["PUT"]
    pattern: '/api/v1/collection/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/collection').updateCollectionItemValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/collection').updateCollectionItemValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'collection.collection.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/collection/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/collection_controller').default['destroy']>>>
    }
  }
  'wishlist.wishlist.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/wishlist'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['index']>>>
    }
  }
  'wishlist.wishlist.for_card': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/wishlist/cards/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['forCard']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['forCard']>>>
    }
  }
  'wishlist.wishlist.share_state': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/wishlist/share'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['shareState']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['shareState']>>>
    }
  }
  'wishlist.wishlist.share': {
    methods: ["POST"]
    pattern: '/api/v1/wishlist/share'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/wishlist').shareWishlistValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/wishlist').shareWishlistValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['share']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['share']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'wishlist.wishlist.set': {
    methods: ["PUT"]
    pattern: '/api/v1/wishlist'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/wishlist').setWishValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/wishlist').setWishValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['set']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['set']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'wishlist.wishlist.add_many': {
    methods: ["POST"]
    pattern: '/api/v1/wishlist/many'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/wishlist').addWishesValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/wishlist').addWishesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['addMany']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['addMany']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'wishlist.wishlist.clear_complete': {
    methods: ["DELETE"]
    pattern: '/api/v1/wishlist/complete'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['clearComplete']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['clearComplete']>>>
    }
  }
  'wishlist.wishlist.goals': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/wishlist/goals'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['goals']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['goals']>>>
    }
  }
  'wishlist.wishlist.store_goal': {
    methods: ["POST"]
    pattern: '/api/v1/wishlist/goals'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/wishlist').wishGoalValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/wishlist').wishGoalValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['storeGoal']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['storeGoal']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'wishlist.wishlist.goal_missing': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/wishlist/goals/:id/missing'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/wishlist').goalMissingValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['goalMissing']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['goalMissing']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'wishlist.wishlist.destroy_goal': {
    methods: ["DELETE"]
    pattern: '/api/v1/wishlist/goals/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['destroyGoal']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['destroyGoal']>>>
    }
  }
  'wishlist.wishlist.update': {
    methods: ["PUT"]
    pattern: '/api/v1/wishlist/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/wishlist').updateWishValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/wishlist').updateWishValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'wishlist.wishlist.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/wishlist/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['destroy']>>>
    }
  }
  'feedback.feedback.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/feedback'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['index']>>>
    }
  }
  'feedback.feedback.store': {
    methods: ["POST"]
    pattern: '/api/v1/feedback'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/feedback').sendFeedbackValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/feedback').sendFeedbackValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'feedback.feedback.vote': {
    methods: ["PUT"]
    pattern: '/api/v1/feedback/:id/vote'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/feedback').voteFeedbackValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/feedback').voteFeedbackValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['vote']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['vote']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'feedback.feedback.received': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/feedback/received'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['received']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['received']>>>
    }
  }
  'feedback.feedback.answer': {
    methods: ["PUT"]
    pattern: '/api/v1/feedback/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/feedback').answerFeedbackValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/feedback').answerFeedbackValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['answer']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['answer']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'feedback.feedback.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/feedback/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/feedback_controller').default['destroy']>>>
    }
  }
  'social.social.slides': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/social/slides/:key'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { key: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/social_controller').default['slides']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/social_controller').default['slides']>>>
    }
  }
  'social.social.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/social'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/social_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/social_controller').default['index']>>>
    }
  }
  'social.social.write': {
    methods: ["POST"]
    pattern: '/api/v1/social/posts'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/social').composeSocialPostValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/social').composeSocialPostValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/social_controller').default['write']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/social_controller').default['write']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'social.social.publish_day': {
    methods: ["POST"]
    pattern: '/api/v1/social/days/publish'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/social').publishSocialDayValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/social').publishSocialDayValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/social_controller').default['publishDay']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/social_controller').default['publishDay']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'social.social.answer': {
    methods: ["PUT"]
    pattern: '/api/v1/social/posts/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/social').answerSocialPostValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/social').answerSocialPostValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/social_controller').default['answer']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/social_controller').default['answer']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'social.social.publish': {
    methods: ["POST"]
    pattern: '/api/v1/social/posts/:id/publish'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/social_controller').default['publish']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/social_controller').default['publish']>>>
    }
  }
  'social.social.connect': {
    methods: ["PUT"]
    pattern: '/api/v1/social/account'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/social').connectSocialAccountValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/social').connectSocialAccountValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/social_controller').default['connect']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/social_controller').default['connect']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'social.social.disconnect': {
    methods: ["DELETE"]
    pattern: '/api/v1/social/account'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/social_controller').default['disconnect']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/social_controller').default['disconnect']>>>
    }
  }
  'social.social.connect_channel': {
    methods: ["PUT"]
    pattern: '/api/v1/social/channel'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/social').connectSocialChannelValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/social').connectSocialChannelValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/social_controller').default['connectChannel']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/social_controller').default['connectChannel']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'social.social.disconnect_channel': {
    methods: ["DELETE"]
    pattern: '/api/v1/social/channel'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/social_controller').default['disconnectChannel']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/social_controller').default['disconnectChannel']>>>
    }
  }
  'following.following.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/following'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/following').followingScopeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/following_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/following_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'following.following.choices': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/following/choices'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/following_controller').default['choices']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/following_controller').default['choices']>>>
    }
  }
  'following.following.claim_player': {
    methods: ["PUT"]
    pattern: '/api/v1/following/me'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/following').claimPlayerValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/following').claimPlayerValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/following_controller').default['claimPlayer']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/following_controller').default['claimPlayer']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'following.following.follow_player': {
    methods: ["PUT"]
    pattern: '/api/v1/following/players'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/following').followPlayerValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/following').followPlayerValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/following_controller').default['followPlayer']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/following_controller').default['followPlayer']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'following.following.follow_deck': {
    methods: ["PUT"]
    pattern: '/api/v1/following/decks'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/following').followDeckValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/following').followDeckValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/following_controller').default['followDeck']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/following_controller').default['followDeck']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'following.following.weekly_mail': {
    methods: ["PUT"]
    pattern: '/api/v1/following/weekly-mail'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/following').weeklyMailValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/following').weeklyMailValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/following_controller').default['weeklyMail']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/following_controller').default['weeklyMail']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'weekly_mail.following.unsubscribe': {
    methods: ["POST"]
    pattern: '/api/v1/weekly-mail/unsubscribe'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/following').unsubscribeValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/following').unsubscribeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/following_controller').default['unsubscribe']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/following_controller').default['unsubscribe']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'saved_decks.decks.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/saved-decks'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['index']>>>
    }
  }
  'saved_decks.decks.show': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/saved-decks/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/deck').savedDeckScopeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['show']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'saved_decks.decks.store': {
    methods: ["POST"]
    pattern: '/api/v1/saved-decks'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/deck').createSavedDeckValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/deck').createSavedDeckValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'saved_decks.decks.update': {
    methods: ["PUT"]
    pattern: '/api/v1/saved-decks/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/deck').updateSavedDeckValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/deck').updateSavedDeckValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'saved_decks.decks.share': {
    methods: ["POST"]
    pattern: '/api/v1/saved-decks/:id/share'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/deck').shareSavedDeckValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/deck').shareSavedDeckValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['share']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['share']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'saved_decks.decks.destroy': {
    methods: ["DELETE"]
    pattern: '/api/v1/saved-decks/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['destroy']>>>
    }
  }
  'decks.decks.analyze': {
    methods: ["POST"]
    pattern: '/api/v1/decks/analyze'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/deck').analyzeDeckValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/deck').analyzeDeckValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['analyze']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['analyze']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'decks.decks.shared': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/decks/shared/:token'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { token: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/deck').savedDeckScopeValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['shared']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/decks_controller').default['shared']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'event_levels.event_levels.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/event-levels'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/event_levels_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/event_levels_controller').default['index']>>>
    }
  }
  'event_levels.event_levels.update': {
    methods: ["PUT"]
    pattern: '/api/v1/event-levels'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/event_level').updateEventLevelsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/event_level').updateEventLevelsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/event_levels_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/event_levels_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'wishlists.wishlist.shared': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/wishlists/shared/:token'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { token: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['shared']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['shared']>>>
    }
  }
  'wishlists.wishlist.shared_goal_missing': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/wishlists/shared/:token/goals/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { token: ParamValue; id: ParamValue }
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/wishlist').goalMissingValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['sharedGoalMissing']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/wishlist_controller').default['sharedGoalMissing']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'loans.loans.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/loans'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/loan').listLoansValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'loans.loans.counterparts': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/loans/counterparts'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['counterparts']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['counterparts']>>>
    }
  }
  'loans.loans.store': {
    methods: ["POST"]
    pattern: '/api/v1/loans'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/loan').createLoanValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/loan').createLoanValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'loans.loans.update': {
    methods: ["PATCH"]
    pattern: '/api/v1/loans/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/loan').updateLoanValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/loan').updateLoanValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'loans.loans.returned': {
    methods: ["POST"]
    pattern: '/api/v1/loans/:id/returned'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/loan').returnLoanValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/loan').returnLoanValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['returned']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['returned']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'loans.loans.disown': {
    methods: ["POST"]
    pattern: '/api/v1/loans/:id/disown'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['disown']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/loans_controller').default['disown']>>>
    }
  }
  'usage.usage.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/usage'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/usage').usageReportValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/usage_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/usage_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'usage.error_reports.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/usage/errors'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/usage').errorListValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/error_reports_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/error_reports_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'usage.error_reports.resolve': {
    methods: ["PUT"]
    pattern: '/api/v1/usage/errors/:id/resolve'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/error_reports_controller').default['resolve']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/error_reports_controller').default['resolve']>>>
    }
  }
  'sign_ins.sign_ins.index': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/sign-ins'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/sign_ins_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/sign_ins_controller').default['index']>>>
    }
  }
  'jobs.jobs.definitions': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/jobs/definitions'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['definitions']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['definitions']>>>
    }
  }
  'jobs.jobs.active': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/jobs/active'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['active']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['active']>>>
    }
  }
  'jobs.jobs.dispatch': {
    methods: ["POST"]
    pattern: '/api/v1/jobs/dispatch'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/job').dispatchJobValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/job').dispatchJobValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['dispatch']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['dispatch']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.jobs.dismiss': {
    methods: ["POST"]
    pattern: '/api/v1/jobs/dismiss/:jobId'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { jobId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['dismiss']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['dismiss']>>>
    }
  }
  'jobs.jobs.index_schedules': {
    methods: ["GET","HEAD"]
    pattern: '/api/v1/jobs/schedules'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['indexSchedules']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['indexSchedules']>>>
    }
  }
  'jobs.jobs.store_schedule': {
    methods: ["POST"]
    pattern: '/api/v1/jobs/schedules'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/job').scheduleJobValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/job').scheduleJobValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['storeSchedule']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['storeSchedule']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.jobs.destroy_schedule': {
    methods: ["DELETE"]
    pattern: '/api/v1/jobs/schedules/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroySchedule']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroySchedule']>>>
    }
  }
}
