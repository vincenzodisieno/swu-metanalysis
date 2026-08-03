import transmit from '@adonisjs/transmit/services/main'

transmit.authorize<{ userId: string }>('jobs/:userId', async (ctx, { userId }) => {
  await ctx.auth.check()
  return ctx.auth.user?.id === Number(userId)
})
