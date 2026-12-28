import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'event_stream': { paramsTuple?: []; params?: {} }
    'subscribe': { paramsTuple?: []; params?: {} }
    'unsubscribe': { paramsTuple?: []; params?: {} }
    'auth.auth.signup': { paramsTuple?: []; params?: {} }
    'auth.auth.login': { paramsTuple?: []; params?: {} }
    'auth.auth.guest': { paramsTuple?: []; params?: {} }
    'auth.auth.forgot_password': { paramsTuple?: []; params?: {} }
    'auth.auth.check_reset_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'auth.auth.reset_password': { paramsTuple?: []; params?: {} }
    'auth.auth.verify_email': { paramsTuple?: []; params?: {} }
    'auth.auth.resend_verification': { paramsTuple?: []; params?: {} }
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
    'users.users.invite': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobRuns.job_runs.index': { paramsTuple?: []; params?: {} }
    'jobRuns.job_runs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'tournaments.tournaments.index': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.facets': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.places': { paramsTuple?: []; params?: {} }
    'tournaments.upcoming.index': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.cards': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'tournaments.tournaments.decks': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'tournaments.tournaments.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cardAliases.cards.aliases': { paramsTuple?: []; params?: {} }
    'cardAliases.cards.remove_alias': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cardSlots.cards.assign_slot': { paramsTuple?: []; params?: {} }
    'players.players.index': { paramsTuple?: []; params?: {} }
    'players.players.overview': { paramsTuple: [ParamValue]; params: {'year': ParamValue} }
    'players.players.insights': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'players.players.year': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'year': ParamValue} }
    'players.players.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers.organizers.index': { paramsTuple?: []; params?: {} }
    'organizers.organizers.season': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers.organizers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers_contact.organizers.contact': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers_contact.organizers.draft': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers_contact.organizers.send': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers_contact.organizers.outcome': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'emailId': ParamValue} }
    'format_changes.format_changes.index': { paramsTuple?: []; params?: {} }
    'format_changes.format_changes.impact': { paramsTuple?: []; params?: {} }
    'format_changes.format_changes.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'format_changes.format_changes.store': { paramsTuple?: []; params?: {} }
    'format_changes.format_changes.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'format_changes.format_changes.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'meta.meta.deck_scores': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_cards': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_suggestion': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_trend': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_matchups': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_pilots': { paramsTuple?: []; params?: {} }
    'meta.meta.field': { paramsTuple?: []; params?: {} }
    'meta.meta.field_deck': { paramsTuple?: []; params?: {} }
    'meta.meta.practice': { paramsTuple?: []; params?: {} }
    'meta.meta.card_meta': { paramsTuple?: []; params?: {} }
    'meta.meta.compare': { paramsTuple?: []; params?: {} }
    'meta.meta.split': { paramsTuple?: []; params?: {} }
    'meta.meta.card_highlights': { paramsTuple?: []; params?: {} }
    'meta.meta.matchups': { paramsTuple?: []; params?: {} }
    'meta.meta.coverage': { paramsTuple?: []; params?: {} }
    'meta.windows.index': { paramsTuple?: []; params?: {} }
    'weeks.weekly.index': { paramsTuple?: []; params?: {} }
    'weeks.weekly.show': { paramsTuple?: []; params?: {} }
    'weeks.weekly.pulse': { paramsTuple?: []; params?: {} }
    'weeks.weekly.archetype': { paramsTuple?: []; params?: {} }
    'search.search.index': { paramsTuple?: []; params?: {} }
    'explore.explore.index': { paramsTuple?: []; params?: {} }
    'cards.cards.art': { paramsTuple?: []; params?: {} }
    'cards.cards.sets': { paramsTuple?: []; params?: {} }
    'cards.cards.facets': { paramsTuple?: []; params?: {} }
    'cards.cards.catalog_index': { paramsTuple?: []; params?: {} }
    'cards.cards.search': { paramsTuple?: []; params?: {} }
    'cards.cards.unresolved': { paramsTuple?: []; params?: {} }
    'cards.cards.alias': { paramsTuple?: []; params?: {} }
    'cards.cards.prices': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.printings': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.neighbours': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.index': { paramsTuple?: []; params?: {} }
    'prices.prices.rates': { paramsTuple?: []; params?: {} }
    'sitemap.sitemap.index': { paramsTuple?: []; params?: {} }
    'sitemap.sitemap.archetypes': { paramsTuple?: []; params?: {} }
    'sitemap.sitemap.show': { paramsTuple: [ParamValue]; params: {'resource': ParamValue} }
    'articles.articles.index': { paramsTuple?: []; params?: {} }
    'entries.entries.base_archetypes': { paramsTuple?: []; params?: {} }
    'entries.entries.summary': { paramsTuple?: []; params?: {} }
    'entries.entries.index': { paramsTuple?: []; params?: {} }
    'entries.entries.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'discord.discord.interactions': { paramsTuple?: []; params?: {} }
    'releases.releases.latest': { paramsTuple?: []; params?: {} }
    'releases.releases.index': { paramsTuple?: []; params?: {} }
    'status.status.show': { paramsTuple?: []; params?: {} }
    'collection.collection.index': { paramsTuple?: []; params?: {} }
    'collection.collection.owned': { paramsTuple?: []; params?: {} }
    'collection.collection.summary': { paramsTuple?: []; params?: {} }
    'collection.collection.coverage': { paramsTuple?: []; params?: {} }
    'collection.collection.for_card': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.collection.store': { paramsTuple?: []; params?: {} }
    'collection.collection.set_printing': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.collection.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.collection.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.index': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.for_card': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.share_state': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.share': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.set': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.add_many': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.clear_complete': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.goals': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.store_goal': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.goal_missing': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.destroy_goal': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'feedback.feedback.index': { paramsTuple?: []; params?: {} }
    'feedback.feedback.store': { paramsTuple?: []; params?: {} }
    'feedback.feedback.vote': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'feedback.feedback.received': { paramsTuple?: []; params?: {} }
    'feedback.feedback.answer': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'feedback.feedback.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'social.social.slides': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'social.social.index': { paramsTuple?: []; params?: {} }
    'social.social.write': { paramsTuple?: []; params?: {} }
    'social.social.publish_day': { paramsTuple?: []; params?: {} }
    'social.social.answer': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'social.social.publish': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'social.social.connect': { paramsTuple?: []; params?: {} }
    'social.social.disconnect': { paramsTuple?: []; params?: {} }
    'social.social.connect_channel': { paramsTuple?: []; params?: {} }
    'social.social.disconnect_channel': { paramsTuple?: []; params?: {} }
    'following.following.index': { paramsTuple?: []; params?: {} }
    'following.following.choices': { paramsTuple?: []; params?: {} }
    'following.following.claim_player': { paramsTuple?: []; params?: {} }
    'following.following.follow_player': { paramsTuple?: []; params?: {} }
    'following.following.follow_deck': { paramsTuple?: []; params?: {} }
    'following.following.weekly_mail': { paramsTuple?: []; params?: {} }
    'weekly_mail.following.unsubscribe': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.index': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'saved_decks.decks.store': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'saved_decks.decks.share': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'saved_decks.decks.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'decks.decks.analyze': { paramsTuple?: []; params?: {} }
    'decks.decks.shared': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'event_levels.event_levels.index': { paramsTuple?: []; params?: {} }
    'event_levels.event_levels.update': { paramsTuple?: []; params?: {} }
    'wishlists.wishlist.shared': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'wishlists.wishlist.shared_goal_missing': { paramsTuple: [ParamValue,ParamValue]; params: {'token': ParamValue,'id': ParamValue} }
    'loans.loans.index': { paramsTuple?: []; params?: {} }
    'loans.loans.people': { paramsTuple?: []; params?: {} }
    'loans.loans.counterparts': { paramsTuple?: []; params?: {} }
    'loans.loans.store': { paramsTuple?: []; params?: {} }
    'loans.loans.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'loans.loans.returned': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'usage.usage.store': { paramsTuple?: []; params?: {} }
    'usage.error_reports.store': { paramsTuple?: []; params?: {} }
    'usage.usage.index': { paramsTuple?: []; params?: {} }
    'usage.error_reports.index': { paramsTuple?: []; params?: {} }
    'usage.error_reports.resolve': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sign_ins.sign_ins.index': { paramsTuple?: []; params?: {} }
    'jobs.jobs.definitions': { paramsTuple?: []; params?: {} }
    'jobs.jobs.active': { paramsTuple?: []; params?: {} }
    'jobs.jobs.dispatch': { paramsTuple?: []; params?: {} }
    'jobs.jobs.dismiss': { paramsTuple: [ParamValue]; params: {'jobId': ParamValue} }
    'jobs.jobs.index_schedules': { paramsTuple?: []; params?: {} }
    'jobs.jobs.store_schedule': { paramsTuple?: []; params?: {} }
    'jobs.jobs.destroy_schedule': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  GET: {
    'event_stream': { paramsTuple?: []; params?: {} }
    'auth.auth.check_reset_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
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
    'tournaments.tournaments.places': { paramsTuple?: []; params?: {} }
    'tournaments.upcoming.index': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.cards': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'tournaments.tournaments.decks': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'tournaments.tournaments.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cardAliases.cards.aliases': { paramsTuple?: []; params?: {} }
    'players.players.index': { paramsTuple?: []; params?: {} }
    'players.players.overview': { paramsTuple: [ParamValue]; params: {'year': ParamValue} }
    'players.players.insights': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'players.players.year': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'year': ParamValue} }
    'players.players.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers.organizers.index': { paramsTuple?: []; params?: {} }
    'organizers.organizers.season': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers.organizers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers_contact.organizers.contact': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers_contact.organizers.draft': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'format_changes.format_changes.index': { paramsTuple?: []; params?: {} }
    'format_changes.format_changes.impact': { paramsTuple?: []; params?: {} }
    'format_changes.format_changes.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'meta.meta.deck_scores': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_cards': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_suggestion': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_trend': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_matchups': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_pilots': { paramsTuple?: []; params?: {} }
    'meta.meta.field': { paramsTuple?: []; params?: {} }
    'meta.meta.field_deck': { paramsTuple?: []; params?: {} }
    'meta.meta.card_meta': { paramsTuple?: []; params?: {} }
    'meta.meta.compare': { paramsTuple?: []; params?: {} }
    'meta.meta.split': { paramsTuple?: []; params?: {} }
    'meta.meta.card_highlights': { paramsTuple?: []; params?: {} }
    'meta.meta.matchups': { paramsTuple?: []; params?: {} }
    'meta.meta.coverage': { paramsTuple?: []; params?: {} }
    'meta.windows.index': { paramsTuple?: []; params?: {} }
    'weeks.weekly.index': { paramsTuple?: []; params?: {} }
    'weeks.weekly.show': { paramsTuple?: []; params?: {} }
    'weeks.weekly.pulse': { paramsTuple?: []; params?: {} }
    'weeks.weekly.archetype': { paramsTuple?: []; params?: {} }
    'search.search.index': { paramsTuple?: []; params?: {} }
    'explore.explore.index': { paramsTuple?: []; params?: {} }
    'cards.cards.art': { paramsTuple?: []; params?: {} }
    'cards.cards.sets': { paramsTuple?: []; params?: {} }
    'cards.cards.facets': { paramsTuple?: []; params?: {} }
    'cards.cards.catalog_index': { paramsTuple?: []; params?: {} }
    'cards.cards.search': { paramsTuple?: []; params?: {} }
    'cards.cards.unresolved': { paramsTuple?: []; params?: {} }
    'cards.cards.prices': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.printings': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.neighbours': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.index': { paramsTuple?: []; params?: {} }
    'prices.prices.rates': { paramsTuple?: []; params?: {} }
    'sitemap.sitemap.index': { paramsTuple?: []; params?: {} }
    'sitemap.sitemap.archetypes': { paramsTuple?: []; params?: {} }
    'sitemap.sitemap.show': { paramsTuple: [ParamValue]; params: {'resource': ParamValue} }
    'articles.articles.index': { paramsTuple?: []; params?: {} }
    'entries.entries.base_archetypes': { paramsTuple?: []; params?: {} }
    'entries.entries.summary': { paramsTuple?: []; params?: {} }
    'entries.entries.index': { paramsTuple?: []; params?: {} }
    'entries.entries.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'releases.releases.latest': { paramsTuple?: []; params?: {} }
    'releases.releases.index': { paramsTuple?: []; params?: {} }
    'status.status.show': { paramsTuple?: []; params?: {} }
    'collection.collection.index': { paramsTuple?: []; params?: {} }
    'collection.collection.owned': { paramsTuple?: []; params?: {} }
    'collection.collection.summary': { paramsTuple?: []; params?: {} }
    'collection.collection.for_card': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.index': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.for_card': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.share_state': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.goals': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.goal_missing': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'feedback.feedback.index': { paramsTuple?: []; params?: {} }
    'feedback.feedback.received': { paramsTuple?: []; params?: {} }
    'social.social.slides': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'social.social.index': { paramsTuple?: []; params?: {} }
    'following.following.index': { paramsTuple?: []; params?: {} }
    'following.following.choices': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.index': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'decks.decks.shared': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'event_levels.event_levels.index': { paramsTuple?: []; params?: {} }
    'wishlists.wishlist.shared': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'wishlists.wishlist.shared_goal_missing': { paramsTuple: [ParamValue,ParamValue]; params: {'token': ParamValue,'id': ParamValue} }
    'loans.loans.index': { paramsTuple?: []; params?: {} }
    'loans.loans.people': { paramsTuple?: []; params?: {} }
    'loans.loans.counterparts': { paramsTuple?: []; params?: {} }
    'usage.usage.index': { paramsTuple?: []; params?: {} }
    'usage.error_reports.index': { paramsTuple?: []; params?: {} }
    'sign_ins.sign_ins.index': { paramsTuple?: []; params?: {} }
    'jobs.jobs.definitions': { paramsTuple?: []; params?: {} }
    'jobs.jobs.active': { paramsTuple?: []; params?: {} }
    'jobs.jobs.index_schedules': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'event_stream': { paramsTuple?: []; params?: {} }
    'auth.auth.check_reset_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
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
    'tournaments.tournaments.places': { paramsTuple?: []; params?: {} }
    'tournaments.upcoming.index': { paramsTuple?: []; params?: {} }
    'tournaments.tournaments.cards': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'tournaments.tournaments.decks': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'tournaments.tournaments.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cardAliases.cards.aliases': { paramsTuple?: []; params?: {} }
    'players.players.index': { paramsTuple?: []; params?: {} }
    'players.players.overview': { paramsTuple: [ParamValue]; params: {'year': ParamValue} }
    'players.players.insights': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'players.players.year': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'year': ParamValue} }
    'players.players.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers.organizers.index': { paramsTuple?: []; params?: {} }
    'organizers.organizers.season': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers.organizers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers_contact.organizers.contact': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers_contact.organizers.draft': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'format_changes.format_changes.index': { paramsTuple?: []; params?: {} }
    'format_changes.format_changes.impact': { paramsTuple?: []; params?: {} }
    'format_changes.format_changes.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'meta.meta.deck_scores': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_cards': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_suggestion': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_trend': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_matchups': { paramsTuple?: []; params?: {} }
    'meta.meta.deck_pilots': { paramsTuple?: []; params?: {} }
    'meta.meta.field': { paramsTuple?: []; params?: {} }
    'meta.meta.field_deck': { paramsTuple?: []; params?: {} }
    'meta.meta.card_meta': { paramsTuple?: []; params?: {} }
    'meta.meta.compare': { paramsTuple?: []; params?: {} }
    'meta.meta.split': { paramsTuple?: []; params?: {} }
    'meta.meta.card_highlights': { paramsTuple?: []; params?: {} }
    'meta.meta.matchups': { paramsTuple?: []; params?: {} }
    'meta.meta.coverage': { paramsTuple?: []; params?: {} }
    'meta.windows.index': { paramsTuple?: []; params?: {} }
    'weeks.weekly.index': { paramsTuple?: []; params?: {} }
    'weeks.weekly.show': { paramsTuple?: []; params?: {} }
    'weeks.weekly.pulse': { paramsTuple?: []; params?: {} }
    'weeks.weekly.archetype': { paramsTuple?: []; params?: {} }
    'search.search.index': { paramsTuple?: []; params?: {} }
    'explore.explore.index': { paramsTuple?: []; params?: {} }
    'cards.cards.art': { paramsTuple?: []; params?: {} }
    'cards.cards.sets': { paramsTuple?: []; params?: {} }
    'cards.cards.facets': { paramsTuple?: []; params?: {} }
    'cards.cards.catalog_index': { paramsTuple?: []; params?: {} }
    'cards.cards.search': { paramsTuple?: []; params?: {} }
    'cards.cards.unresolved': { paramsTuple?: []; params?: {} }
    'cards.cards.prices': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.printings': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.neighbours': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cards.cards.index': { paramsTuple?: []; params?: {} }
    'prices.prices.rates': { paramsTuple?: []; params?: {} }
    'sitemap.sitemap.index': { paramsTuple?: []; params?: {} }
    'sitemap.sitemap.archetypes': { paramsTuple?: []; params?: {} }
    'sitemap.sitemap.show': { paramsTuple: [ParamValue]; params: {'resource': ParamValue} }
    'articles.articles.index': { paramsTuple?: []; params?: {} }
    'entries.entries.base_archetypes': { paramsTuple?: []; params?: {} }
    'entries.entries.summary': { paramsTuple?: []; params?: {} }
    'entries.entries.index': { paramsTuple?: []; params?: {} }
    'entries.entries.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'releases.releases.latest': { paramsTuple?: []; params?: {} }
    'releases.releases.index': { paramsTuple?: []; params?: {} }
    'status.status.show': { paramsTuple?: []; params?: {} }
    'collection.collection.index': { paramsTuple?: []; params?: {} }
    'collection.collection.owned': { paramsTuple?: []; params?: {} }
    'collection.collection.summary': { paramsTuple?: []; params?: {} }
    'collection.collection.for_card': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.index': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.for_card': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.share_state': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.goals': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.goal_missing': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'feedback.feedback.index': { paramsTuple?: []; params?: {} }
    'feedback.feedback.received': { paramsTuple?: []; params?: {} }
    'social.social.slides': { paramsTuple: [ParamValue]; params: {'key': ParamValue} }
    'social.social.index': { paramsTuple?: []; params?: {} }
    'following.following.index': { paramsTuple?: []; params?: {} }
    'following.following.choices': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.index': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'decks.decks.shared': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'event_levels.event_levels.index': { paramsTuple?: []; params?: {} }
    'wishlists.wishlist.shared': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'wishlists.wishlist.shared_goal_missing': { paramsTuple: [ParamValue,ParamValue]; params: {'token': ParamValue,'id': ParamValue} }
    'loans.loans.index': { paramsTuple?: []; params?: {} }
    'loans.loans.people': { paramsTuple?: []; params?: {} }
    'loans.loans.counterparts': { paramsTuple?: []; params?: {} }
    'usage.usage.index': { paramsTuple?: []; params?: {} }
    'usage.error_reports.index': { paramsTuple?: []; params?: {} }
    'sign_ins.sign_ins.index': { paramsTuple?: []; params?: {} }
    'jobs.jobs.definitions': { paramsTuple?: []; params?: {} }
    'jobs.jobs.active': { paramsTuple?: []; params?: {} }
    'jobs.jobs.index_schedules': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'subscribe': { paramsTuple?: []; params?: {} }
    'unsubscribe': { paramsTuple?: []; params?: {} }
    'auth.auth.signup': { paramsTuple?: []; params?: {} }
    'auth.auth.login': { paramsTuple?: []; params?: {} }
    'auth.auth.guest': { paramsTuple?: []; params?: {} }
    'auth.auth.forgot_password': { paramsTuple?: []; params?: {} }
    'auth.auth.reset_password': { paramsTuple?: []; params?: {} }
    'auth.auth.verify_email': { paramsTuple?: []; params?: {} }
    'auth.auth.resend_verification': { paramsTuple?: []; params?: {} }
    'profile.auth.logout': { paramsTuple?: []; params?: {} }
    'roles.roles.store': { paramsTuple?: []; params?: {} }
    'users.users.store': { paramsTuple?: []; params?: {} }
    'users.users.invite': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cardSlots.cards.assign_slot': { paramsTuple?: []; params?: {} }
    'organizers_contact.organizers.send': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'organizers_contact.organizers.outcome': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'emailId': ParamValue} }
    'format_changes.format_changes.store': { paramsTuple?: []; params?: {} }
    'meta.meta.practice': { paramsTuple?: []; params?: {} }
    'cards.cards.alias': { paramsTuple?: []; params?: {} }
    'discord.discord.interactions': { paramsTuple?: []; params?: {} }
    'collection.collection.coverage': { paramsTuple?: []; params?: {} }
    'collection.collection.store': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.share': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.add_many': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.store_goal': { paramsTuple?: []; params?: {} }
    'feedback.feedback.store': { paramsTuple?: []; params?: {} }
    'social.social.write': { paramsTuple?: []; params?: {} }
    'social.social.publish_day': { paramsTuple?: []; params?: {} }
    'social.social.publish': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'weekly_mail.following.unsubscribe': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.store': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.share': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'decks.decks.analyze': { paramsTuple?: []; params?: {} }
    'loans.loans.store': { paramsTuple?: []; params?: {} }
    'loans.loans.returned': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'usage.usage.store': { paramsTuple?: []; params?: {} }
    'usage.error_reports.store': { paramsTuple?: []; params?: {} }
    'jobs.jobs.dispatch': { paramsTuple?: []; params?: {} }
    'jobs.jobs.dismiss': { paramsTuple: [ParamValue]; params: {'jobId': ParamValue} }
    'jobs.jobs.store_schedule': { paramsTuple?: []; params?: {} }
  }
  PUT: {
    'profile.scope.update': { paramsTuple?: []; params?: {} }
    'roles.roles.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'format_changes.format_changes.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.collection.set_printing': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.collection.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.set': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'feedback.feedback.vote': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'feedback.feedback.answer': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'social.social.answer': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'social.social.connect': { paramsTuple?: []; params?: {} }
    'social.social.connect_channel': { paramsTuple?: []; params?: {} }
    'following.following.claim_player': { paramsTuple?: []; params?: {} }
    'following.following.follow_player': { paramsTuple?: []; params?: {} }
    'following.following.follow_deck': { paramsTuple?: []; params?: {} }
    'following.following.weekly_mail': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'event_levels.event_levels.update': { paramsTuple?: []; params?: {} }
    'usage.error_reports.resolve': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  DELETE: {
    'roles.roles.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'users.users.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cardAliases.cards.remove_alias': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'format_changes.format_changes.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'collection.collection.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.clear_complete': { paramsTuple?: []; params?: {} }
    'wishlist.wishlist.destroy_goal': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wishlist.wishlist.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'feedback.feedback.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'social.social.disconnect': { paramsTuple?: []; params?: {} }
    'social.social.disconnect_channel': { paramsTuple?: []; params?: {} }
    'saved_decks.decks.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.jobs.destroy_schedule': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PATCH: {
    'loans.loans.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}