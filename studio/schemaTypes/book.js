import { defineField, defineType } from 'sanity'
import { simpleText } from './simpleText.js'

/* A book on the Bookshelf page (/books/).
   "Currently reading" books also appear in the homepage card. */
export const book = defineType({
  name: 'book',
  title: 'Book',
  type: 'document',
  fields: [
    defineField({ name: 'title', title: 'Title', type: 'string', validation: (r) => r.required().max(160) }),
    defineField({ name: 'author', title: 'Author', type: 'string', validation: (r) => r.required().max(120) }),
    defineField({
      name: 'status',
      title: 'Shelf',
      type: 'string',
      options: {
        list: [
          { title: 'Currently reading', value: 'reading' },
          { title: 'Read', value: 'read' },
          { title: 'Want to read', value: 'want' }
        ],
        layout: 'radio'
      },
      initialValue: 'want',
      validation: (r) => r.required()
    }),
    defineField({ name: 'cover', title: 'Book photograph', type: 'photo' }),
    defineField({
      name: 'progressNote',
      title: 'Progress note',
      type: 'string',
      description: 'Optional, for books being read, e.g. "page 214" or "halfway".',
      validation: (r) => r.max(60)
    }),
    defineField({ name: 'description', title: 'Short description', type: 'text', rows: 3, validation: (r) => r.max(400) }),
    defineField({ name: 'review', title: 'Review', type: 'array', of: simpleText }),
    defineField({ name: 'thoughts', title: 'Personal thoughts', type: 'text', rows: 5, validation: (r) => r.max(2000) }),
    defineField({
      name: 'rating',
      title: 'Rating (1–5)',
      type: 'number',
      validation: (r) => r.min(1).max(5).integer()
    }),
    defineField({ name: 'startedAt', title: 'Started reading', type: 'date' }),
    defineField({ name: 'finishedAt', title: 'Finished reading', type: 'date' }),
    defineField({
      name: 'relatedPost',
      title: 'Related writing',
      type: 'reference',
      to: [{ type: 'post' }],
      weak: true,
      description: 'Optional: a writing about this book.'
    }),
    defineField({ name: 'order', title: 'Display order', type: 'number', description: 'Lower numbers appear first on each shelf.' })
  ],
  preview: {
    select: { title: 'title', author: 'author', status: 'status', media: 'cover' },
    prepare: ({ title, author, status, media }) => ({
      title,
      subtitle: [author, { reading: 'Currently reading', read: 'Read', want: 'Want to read' }[status]].filter(Boolean).join(' · '),
      media
    })
  }
})
