import { defineArrayMember, defineField, defineType } from 'sanity'

/* A writing (blog post).
   Draft vs published: Sanity keeps an unpublished "draft" copy automatically;
   only the published version is visible on the public website.
   Created/updated times are recorded automatically (_createdAt, _updatedAt). */
export const post = defineType({
  name: 'post',
  title: 'Writing',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      description: 'Wrap words in *asterisks* to show them in italics, e.g. On rereading *Middlemarch*.',
      validation: (rule) => rule.required().max(140)
    }),
    defineField({
      name: 'slug',
      title: 'Web address name',
      type: 'slug',
      description: 'Click "Generate" to create it from the title. Only small letters, numbers and dashes, e.g. my-first-post',
      options: { source: 'title', maxLength: 96 },
      validation: (rule) => rule.required().custom((slug) => {
        if (!slug || !slug.current) return true
        return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.current)
          ? true
          : 'Use only small letters, numbers and dashes (no spaces or slashes), e.g. my-first-post'
      })
    }),
    defineField({
      name: 'publishedAt',
      title: 'Publication date',
      type: 'date',
      initialValue: () => new Date().toISOString().slice(0, 10),
      validation: (rule) => rule.required()
    }),
    defineField({
      name: 'category',
      title: 'Category',
      type: 'reference',
      to: [{ type: 'category' }],
      validation: (rule) => rule.required()
    }),
    defineField({
      name: 'excerpt',
      title: 'Short excerpt',
      type: 'text',
      rows: 3,
      description: 'One or two sentences shown on the homepage and the writings list.',
      validation: (rule) => rule.required().max(320)
    }),
    defineField({
      name: 'coverImage',
      title: 'Featured photograph',
      type: 'photo'
    }),
    defineField({
      name: 'body',
      title: 'Writing',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'block',
          styles: [
            { title: 'Paragraph', value: 'normal' },
            { title: 'Heading', value: 'h2' },
            { title: 'Quote', value: 'blockquote' }
          ],
          lists: [{ title: 'Bullets', value: 'bullet' }],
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
        }),
        defineArrayMember({ type: 'photo' }),
        defineArrayMember({ type: 'gallery' }),
        defineArrayMember({ type: 'poem' })
      ]
    }),
    defineField({
      name: 'featured',
      title: 'Feature on the homepage',
      type: 'boolean',
      initialValue: false
    }),
    defineField({
      name: 'relatedBook',
      title: 'Related book',
      type: 'reference',
      to: [{ type: 'book' }],
      weak: true,
      description: 'Optional: the book this writing is about.'
    })
  ],
  orderings: [{ title: 'Newest first', name: 'dateDesc', by: [{ field: 'publishedAt', direction: 'desc' }] }],
  preview: {
    select: { title: 'title', date: 'publishedAt', media: 'coverImage', category: 'category.title' },
    prepare: ({ title, date, media, category }) => ({
      title: (title || 'Untitled').replace(/\*/g, ''),
      subtitle: [category, date].filter(Boolean).join(' · '),
      media
    })
  }
})
