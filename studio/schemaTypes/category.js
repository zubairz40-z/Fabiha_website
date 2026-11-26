import { defineField, defineType } from 'sanity'

/* Categories are their own documents, so new ones can be added any time. */
export const category = defineType({
  name: 'category',
  title: 'Category',
  type: 'document',
  fields: [
    defineField({ name: 'title', title: 'Name', type: 'string', validation: (rule) => rule.required().max(40) }),
    defineField({
      name: 'slug',
      title: 'Web address name',
      type: 'slug',
      description: 'Click "Generate". Only small letters, numbers and dashes, e.g. book-reviews',
      options: { source: 'title', maxLength: 60 },
      validation: (rule) => rule.required().custom((slug) => {
        if (!slug || !slug.current) return true
        return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.current)
          ? true
          : 'Use only small letters, numbers and dashes (no spaces or slashes)'
      })
    }),
    defineField({ name: 'description', title: 'Short description', type: 'string', validation: (rule) => rule.max(120) }),
    defineField({ name: 'order', title: 'Display order', type: 'number', description: 'Lower numbers appear first.' })
  ],
  orderings: [{ title: 'Display order', name: 'orderAsc', by: [{ field: 'order', direction: 'asc' }] }]
})
