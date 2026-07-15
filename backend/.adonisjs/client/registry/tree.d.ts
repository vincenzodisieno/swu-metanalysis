/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  auth: {
    auth: {
      signup: typeof routes['auth.auth.signup']
      login: typeof routes['auth.auth.login']
    }
  }
  profile: {
    auth: {
      profile: typeof routes['profile.auth.profile']
      logout: typeof routes['profile.auth.logout']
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
      store: typeof routes['permissions.permissions.store']
      update: typeof routes['permissions.permissions.update']
      destroy: typeof routes['permissions.permissions.destroy']
    }
  }
  users: {
    users: {
      index: typeof routes['users.users.index']
      show: typeof routes['users.users.show']
      store: typeof routes['users.users.store']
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
}
