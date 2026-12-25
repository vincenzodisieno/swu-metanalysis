import vine from '@vinejs/vine'

export const searchValidator = vine.create({
  text: vine.string().trim().minLength(2).maxLength(80),
})
