/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  eventStream: typeof routes['event_stream']
  subscribe: typeof routes['subscribe']
  unsubscribe: typeof routes['unsubscribe']
  usage: {
    usage: {
      store: typeof routes['usage.usage.store']
      index: typeof routes['usage.usage.index']
    }
    errorReports: {
      store: typeof routes['usage.error_reports.store']
      index: typeof routes['usage.error_reports.index']
      resolve: typeof routes['usage.error_reports.resolve']
    }
  }
  auth: {
    auth: {
      signup: typeof routes['auth.auth.signup']
      login: typeof routes['auth.auth.login']
      guest: typeof routes['auth.auth.guest']
      forgotPassword: typeof routes['auth.auth.forgot_password']
      checkResetToken: typeof routes['auth.auth.check_reset_token']
      resetPassword: typeof routes['auth.auth.reset_password']
      verifyEmail: typeof routes['auth.auth.verify_email']
      resendVerification: typeof routes['auth.auth.resend_verification']
    }
  }
  profile: {
    auth: {
      profile: typeof routes['profile.auth.profile']
      logout: typeof routes['profile.auth.logout']
    }
    scope: {
      show: typeof routes['profile.scope.show']
      update: typeof routes['profile.scope.update']
    }
  }
  roles: {
    roles: {
      index: typeof routes['roles.roles.index']
      show: typeof routes['roles.roles.show']
      store: typeof routes['roles.roles.store']
      update: typeof routes['roles.roles.update']
      destroy: typeof routes['roles.roles.destroy']
    }
  }
  permissions: {
    permissions: {
      index: typeof routes['permissions.permissions.index']
      show: typeof routes['permissions.permissions.show']
    }
  }
  users: {
    users: {
      index: typeof routes['users.users.index']
      show: typeof routes['users.users.show']
      store: typeof routes['users.users.store']
      invite: typeof routes['users.users.invite']
      update: typeof routes['users.users.update']
      destroy: typeof routes['users.users.destroy']
    }
  }
  jobRuns: {
    jobRuns: {
      index: typeof routes['jobRuns.job_runs.index']
      show: typeof routes['jobRuns.job_runs.show']
    }
  }
  tournaments: {
    tournaments: {
      index: typeof routes['tournaments.tournaments.index']
      facets: typeof routes['tournaments.tournaments.facets']
      places: typeof routes['tournaments.tournaments.places']
      cards: typeof routes['tournaments.tournaments.cards']
      decks: typeof routes['tournaments.tournaments.decks']
      show: typeof routes['tournaments.tournaments.show']
    }
    upcoming: {
      index: typeof routes['tournaments.upcoming.index']
    }
  }
  cardAliases: {
    cards: {
      aliases: typeof routes['cardAliases.cards.aliases']
      removeAlias: typeof routes['cardAliases.cards.remove_alias']
    }
  }
  cardSlots: {
    cards: {
      assignSlot: typeof routes['cardSlots.cards.assign_slot']
    }
  }
  players: {
    players: {
      index: typeof routes['players.players.index']
      overview: typeof routes['players.players.overview']
      insights: typeof routes['players.players.insights']
      year: typeof routes['players.players.year']
      show: typeof routes['players.players.show']
    }
  }
  organizers: {
    organizers: {
      index: typeof routes['organizers.organizers.index']
      season: typeof routes['organizers.organizers.season']
      show: typeof routes['organizers.organizers.show']
    }
  }
  organizersContact: {
    organizers: {
      contact: typeof routes['organizers_contact.organizers.contact']
      draft: typeof routes['organizers_contact.organizers.draft']
      send: typeof routes['organizers_contact.organizers.send']
      outcome: typeof routes['organizers_contact.organizers.outcome']
    }
  }
  formatChanges: {
    formatChanges: {
      index: typeof routes['format_changes.format_changes.index']
      impact: typeof routes['format_changes.format_changes.impact']
      show: typeof routes['format_changes.format_changes.show']
      store: typeof routes['format_changes.format_changes.store']
      update: typeof routes['format_changes.format_changes.update']
      destroy: typeof routes['format_changes.format_changes.destroy']
    }
  }
  meta: {
    meta: {
      deckScores: typeof routes['meta.meta.deck_scores']
      deckCards: typeof routes['meta.meta.deck_cards']
      deckSuggestion: typeof routes['meta.meta.deck_suggestion']
      deckTrend: typeof routes['meta.meta.deck_trend']
      deckMatchups: typeof routes['meta.meta.deck_matchups']
      deckPilots: typeof routes['meta.meta.deck_pilots']
      field: typeof routes['meta.meta.field']
      fieldDeck: typeof routes['meta.meta.field_deck']
      practice: typeof routes['meta.meta.practice']
      cardMeta: typeof routes['meta.meta.card_meta']
      compare: typeof routes['meta.meta.compare']
      split: typeof routes['meta.meta.split']
      cardHighlights: typeof routes['meta.meta.card_highlights']
      matchups: typeof routes['meta.meta.matchups']
      coverage: typeof routes['meta.meta.coverage']
    }
    windows: {
      index: typeof routes['meta.windows.index']
    }
  }
  weeks: {
    weekly: {
      index: typeof routes['weeks.weekly.index']
      show: typeof routes['weeks.weekly.show']
      pulse: typeof routes['weeks.weekly.pulse']
      archetype: typeof routes['weeks.weekly.archetype']
    }
  }
  search: {
    search: {
      index: typeof routes['search.search.index']
    }
  }
  explore: {
    explore: {
      index: typeof routes['explore.explore.index']
    }
  }
  cards: {
    cards: {
      art: typeof routes['cards.cards.art']
      sets: typeof routes['cards.cards.sets']
      facets: typeof routes['cards.cards.facets']
      catalogIndex: typeof routes['cards.cards.catalog_index']
      search: typeof routes['cards.cards.search']
      unresolved: typeof routes['cards.cards.unresolved']
      alias: typeof routes['cards.cards.alias']
      prices: typeof routes['cards.cards.prices']
      printings: typeof routes['cards.cards.printings']
      neighbours: typeof routes['cards.cards.neighbours']
      show: typeof routes['cards.cards.show']
      index: typeof routes['cards.cards.index']
    }
  }
  prices: {
    prices: {
      rates: typeof routes['prices.prices.rates']
    }
  }
  sitemap: {
    sitemap: {
      index: typeof routes['sitemap.sitemap.index']
      archetypes: typeof routes['sitemap.sitemap.archetypes']
      show: typeof routes['sitemap.sitemap.show']
    }
  }
  articles: {
    articles: {
      index: typeof routes['articles.articles.index']
    }
  }
  entries: {
    entries: {
      baseArchetypes: typeof routes['entries.entries.base_archetypes']
      summary: typeof routes['entries.entries.summary']
      index: typeof routes['entries.entries.index']
      show: typeof routes['entries.entries.show']
    }
  }
  discord: {
    discord: {
      interactions: typeof routes['discord.discord.interactions']
    }
  }
  releases: {
    releases: {
      latest: typeof routes['releases.releases.latest']
      index: typeof routes['releases.releases.index']
    }
  }
  status: {
    status: {
      show: typeof routes['status.status.show']
    }
  }
  collection: {
    collection: {
      index: typeof routes['collection.collection.index']
      owned: typeof routes['collection.collection.owned']
      summary: typeof routes['collection.collection.summary']
      coverage: typeof routes['collection.collection.coverage']
      forCard: typeof routes['collection.collection.for_card']
      store: typeof routes['collection.collection.store']
      setPrinting: typeof routes['collection.collection.set_printing']
      update: typeof routes['collection.collection.update']
      destroy: typeof routes['collection.collection.destroy']
    }
  }
  wishlist: {
    wishlist: {
      index: typeof routes['wishlist.wishlist.index']
      forCard: typeof routes['wishlist.wishlist.for_card']
      shareState: typeof routes['wishlist.wishlist.share_state']
      share: typeof routes['wishlist.wishlist.share']
      set: typeof routes['wishlist.wishlist.set']
      addMany: typeof routes['wishlist.wishlist.add_many']
      clearComplete: typeof routes['wishlist.wishlist.clear_complete']
      goals: typeof routes['wishlist.wishlist.goals']
      storeGoal: typeof routes['wishlist.wishlist.store_goal']
      goalMissing: typeof routes['wishlist.wishlist.goal_missing']
      destroyGoal: typeof routes['wishlist.wishlist.destroy_goal']
      update: typeof routes['wishlist.wishlist.update']
      destroy: typeof routes['wishlist.wishlist.destroy']
    }
  }
  feedback: {
    feedback: {
      index: typeof routes['feedback.feedback.index']
      store: typeof routes['feedback.feedback.store']
      vote: typeof routes['feedback.feedback.vote']
      received: typeof routes['feedback.feedback.received']
      answer: typeof routes['feedback.feedback.answer']
      destroy: typeof routes['feedback.feedback.destroy']
    }
  }
  social: {
    social: {
      slides: typeof routes['social.social.slides']
      index: typeof routes['social.social.index']
      write: typeof routes['social.social.write']
      publishDay: typeof routes['social.social.publish_day']
      answer: typeof routes['social.social.answer']
      publish: typeof routes['social.social.publish']
      connect: typeof routes['social.social.connect']
      disconnect: typeof routes['social.social.disconnect']
      connectChannel: typeof routes['social.social.connect_channel']
      disconnectChannel: typeof routes['social.social.disconnect_channel']
    }
  }
  following: {
    following: {
      index: typeof routes['following.following.index']
      choices: typeof routes['following.following.choices']
      claimPlayer: typeof routes['following.following.claim_player']
      followPlayer: typeof routes['following.following.follow_player']
      followDeck: typeof routes['following.following.follow_deck']
      weeklyMail: typeof routes['following.following.weekly_mail']
    }
  }
  weeklyMail: {
    following: {
      unsubscribe: typeof routes['weekly_mail.following.unsubscribe']
    }
  }
  savedDecks: {
    decks: {
      index: typeof routes['saved_decks.decks.index']
      show: typeof routes['saved_decks.decks.show']
      store: typeof routes['saved_decks.decks.store']
      update: typeof routes['saved_decks.decks.update']
      share: typeof routes['saved_decks.decks.share']
      destroy: typeof routes['saved_decks.decks.destroy']
    }
  }
  decks: {
    decks: {
      analyze: typeof routes['decks.decks.analyze']
      shared: typeof routes['decks.decks.shared']
    }
  }
  eventLevels: {
    eventLevels: {
      index: typeof routes['event_levels.event_levels.index']
      update: typeof routes['event_levels.event_levels.update']
    }
  }
  wishlists: {
    wishlist: {
      shared: typeof routes['wishlists.wishlist.shared']
      sharedGoalMissing: typeof routes['wishlists.wishlist.shared_goal_missing']
    }
  }
  loans: {
    loans: {
      index: typeof routes['loans.loans.index']
      counterparts: typeof routes['loans.loans.counterparts']
      store: typeof routes['loans.loans.store']
      update: typeof routes['loans.loans.update']
      returned: typeof routes['loans.loans.returned']
      disown: typeof routes['loans.loans.disown']
    }
  }
  signIns: {
    signIns: {
      index: typeof routes['sign_ins.sign_ins.index']
    }
  }
  jobs: {
    jobs: {
      definitions: typeof routes['jobs.jobs.definitions']
      active: typeof routes['jobs.jobs.active']
      dispatch: typeof routes['jobs.jobs.dispatch']
      dismiss: typeof routes['jobs.jobs.dismiss']
      indexSchedules: typeof routes['jobs.jobs.index_schedules']
      storeSchedule: typeof routes['jobs.jobs.store_schedule']
      destroySchedule: typeof routes['jobs.jobs.destroy_schedule']
    }
  }
}
