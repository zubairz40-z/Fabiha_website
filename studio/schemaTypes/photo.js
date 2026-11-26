import { defineField, defineType } from 'sanity'

/* A photograph with alt text (for screen readers) and an optional caption.
   "hotspot" lets you choose the important part of the photo, so cropping
   on phones/tablets keeps it in view. Used for covers and photos in posts. */
export const photo = defineType({
  name: 'photo',
  title: 'Photograph',
  type: 'image',
  options: { hotspot: true },
  fields: [
    defineField({
      name: 'alt',
      title: 'Description (alt text)',
      type: 'string',
      description: 'Describe the photo for people who cannot see it, e.g. "A stack of poetry books beside a cup of tea".',
      validation: (rule) => rule.required().max(200)
    }),
    defineField({
      name: 'caption',
      title: 'Caption',
      type: 'string',
      description: 'Optional. Shown in small italic text under the photo.',
      validation: (rule) => rule.max(200)
    })
  ]
})
