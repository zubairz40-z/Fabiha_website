import { defineField, defineType } from 'sanity'

const short = (name, title, max = 120) => defineField({ name, title, type: 'string', validation: (r) => r.max(max) })
const long = (name, title, max = 600) => defineField({ name, title, type: 'text', rows: 3, validation: (r) => r.max(max) })

/* The homepage's own words and photos. There is only ONE of these (id "homePage").
   Empty fields fall back to the text already written into the page. */
export const homePage = defineType({
  name: 'homePage',
  title: 'Homepage',
  type: 'document',
  fields: [
    defineField({
      name: 'hero', title: 'Introduction (top of the page)', type: 'object',
      fields: [
        short('eyebrow', 'Small label above the heading', 80),
        short('heading', 'Heading (wrap words in *asterisks* for italics)', 120),
        long('intro', 'Introduction', 400),
        short('primaryLabel', 'First button text', 40),
        short('secondaryLabel', 'Second button text', 40),
        defineField({ name: 'photo', title: 'Photograph', type: 'photo' })
      ]
    }),
    short('featuredLabel', '"Featured writing" label', 60),
    defineField({
      name: 'recent', title: 'Recent writings section', type: 'object',
      fields: [short('eyebrow', 'Small label', 60), short('heading', 'Heading', 80), short('linkLabel', '"View all" link text', 40)]
    }),
    defineField({
      name: 'photos', title: 'Photographs section', type: 'object',
      fields: [
        short('eyebrow', 'Small label', 60),
        short('heading', 'Heading', 80),
        long('description', 'Description', 300),
        defineField({
          name: 'items', title: 'Photographs (up to 5, the first is shown large)', type: 'array',
          of: [{ type: 'photo' }], validation: (r) => r.max(5)
        })
      ]
    }),
    defineField({
      name: 'quote', title: 'Quote', type: 'object',
      fields: [long('text', 'Quote', 400), short('cite', 'Who said it', 120)]
    }),
    defineField({
      name: 'categories', title: 'Categories section', type: 'object',
      fields: [short('eyebrow', 'Small label', 60), short('heading', 'Heading', 80)]
    }),
    defineField({
      name: 'about', title: 'About section', type: 'object',
      fields: [
        short('eyebrow', 'Small label', 80),
        long('statement', 'About line (wrap words in *asterisks* for italics)', 400),
        short('linkLabel', 'Link text', 40),
        defineField({ name: 'photo', title: 'Portrait', type: 'photo' })
      ]
    })
  ],
  preview: { prepare: () => ({ title: 'Homepage' }) }
})
