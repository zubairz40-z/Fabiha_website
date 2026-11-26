import { defineField, defineType } from 'sanity'
import { simpleText } from './simpleText.js'

const short = (name, title, max = 120) => defineField({ name, title, type: 'string', validation: (r) => r.max(max) })
const long = (name, title, max = 800) => defineField({ name, title, type: 'text', rows: 4, validation: (r) => r.max(max) })

/* The About page's words and portrait. Only ONE of these (id "aboutPage"). */
export const aboutPage = defineType({
  name: 'aboutPage',
  title: 'About page',
  type: 'document',
  fields: [
    defineField({
      name: 'intro', title: 'Introduction', type: 'object',
      fields: [
        short('eyebrow', 'Small label', 60),
        short('heading', 'Heading', 100),
        long('statement', 'About line (wrap words in *asterisks* for italics)', 400),
        defineField({ name: 'bio', title: 'Biography', type: 'array', of: simpleText }),
        short('primaryLabel', 'Button text', 40),
        defineField({ name: 'photo', title: 'Profile photograph', type: 'photo' })
      ]
    }),
    defineField({
      name: 'why', title: '"Why The Footnote" section', type: 'object',
      fields: [short('eyebrow', 'Small label', 60), short('heading', 'Heading', 120), long('text', 'Text', 800)]
    }),
    defineField({
      name: 'find', title: '"What you\'ll find here" section', type: 'object',
      fields: [short('eyebrow', 'Small label', 60), short('heading', 'Heading', 80)]
    }),
    defineField({
      name: 'hello', title: '"Say hello" section', type: 'object',
      fields: [short('heading', 'Heading', 60), long('text', 'Text', 400), short('emailLabel', 'Email button text', 40)]
    })
  ],
  preview: { prepare: () => ({ title: 'About page' }) }
})
