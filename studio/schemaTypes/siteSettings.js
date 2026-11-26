import { defineField, defineType } from 'sanity'

const short = (name, title, max = 120) => defineField({ name, title, type: 'string', validation: (r) => r.max(max) })
const long = (name, title, max = 500) => defineField({ name, title, type: 'text', rows: 3, validation: (r) => r.max(max) })

/* Things shared by every page. Only ONE of these (id "siteSettings"). */
export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Site settings',
  type: 'document',
  fields: [
    defineField({ name: 'email', title: 'Email address', type: 'email' }),
    defineField({ name: 'instagram', title: 'Instagram link', type: 'url', validation: (r) => r.uri({ scheme: ['https'] }) }),
    defineField({ name: 'goodreads', title: 'Goodreads link', type: 'url', validation: (r) => r.uri({ scheme: ['https'] }) }),
    short('signature', 'Signature (e.g. Fabiha)', 60),
    long('footerText', 'Footer description', 300),
    short('copyrightText', 'Copyright line', 120),
    short('footerNote', 'Small footer note', 120),
    defineField({
      name: 'menuQuote', title: 'Quote in the phone menu', type: 'object',
      fields: [long('text', 'Quote', 300), short('cite', 'Who said it', 120)]
    }),
    defineField({
      name: 'writings', title: 'Writings page introduction', type: 'object',
      fields: [short('eyebrow', 'Small label', 60), short('heading', 'Heading', 80), long('intro', 'Introduction', 400)]
    }),
    defineField({
      name: 'bookshelf', title: 'Bookshelf page introduction', type: 'object',
      fields: [short('eyebrow', 'Small label', 60), short('heading', 'Heading', 80), long('intro', 'Introduction', 400)]
    })
  ],
  preview: { prepare: () => ({ title: 'Site settings' }) }
})
