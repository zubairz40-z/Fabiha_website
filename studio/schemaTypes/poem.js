import { defineField, defineType } from 'sanity'

/* Verse with its line breaks kept exactly as typed.
   Leave an empty line between stanzas. */
export const poem = defineType({
  name: 'poem',
  title: 'Poem',
  type: 'object',
  fields: [
    defineField({
      name: 'text',
      title: 'Poem',
      type: 'text',
      rows: 12,
      description: 'Each line on its own line. Leave an empty line between stanzas.',
      validation: (rule) => rule.required()
    })
  ],
  preview: {
    select: { text: 'text' },
    prepare: ({ text }) => ({ title: 'Poem', subtitle: (text || '').split('\n')[0] })
  }
})
