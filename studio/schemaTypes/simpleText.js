import { defineArrayMember } from 'sanity'

/* Formatted text without photos — paragraphs, italic, bold and links.
   Used for the About biography and book reviews. */
export const simpleText = [
  defineArrayMember({
    type: 'block',
    styles: [{ title: 'Paragraph', value: 'normal' }],
    lists: [],
    marks: {
      decorators: [
        { title: 'Italic', value: 'em' },
        { title: 'Bold', value: 'strong' }
      ],
      annotations: [
        {
          name: 'link',
          title: 'Link',
          type: 'object',
          fields: [{
            name: 'href',
            title: 'Web address',
            type: 'url',
            validation: (rule) => rule.uri({ scheme: ['http', 'https', 'mailto'] })
          }]
        }
      ]
    }
  })
]
