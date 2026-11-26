import { defineField, defineType } from 'sanity'

/* Two (or three) photographs shown side by side inside a post. */
export const gallery = defineType({
  name: 'gallery',
  title: 'Photos side by side',
  type: 'object',
  fields: [
    defineField({
      name: 'images',
      title: 'Photographs',
      type: 'array',
      of: [{ type: 'photo' }],
      validation: (rule) => rule.min(2).max(3)
    })
  ],
  preview: {
    select: { images: 'images', media: 'images.0' },
    prepare: ({ images, media }) => ({ title: `${(images || []).length} photos side by side`, media })
  }
})
