import type JobRun from '#models/job_run'
import { JOB_RUN_READ_FIELDS } from '#models/job_run'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class JobRunTransformer extends BaseTransformer<JobRun> {
  toObject() {
    return this.pick(this.resource, JOB_RUN_READ_FIELDS)
  }
}
