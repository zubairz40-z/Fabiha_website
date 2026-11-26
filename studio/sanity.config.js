import { defineConfig } from 'sanity'
import { structureTool } from 'sanity/structure'
import { visionTool } from '@sanity/vision'
import { schemaTypes, singletonTypes } from './schemaTypes/index.js'

// Project ID and dataset are not secret — they are also used by the public website.
export default defineConfig({
  name: 'the-footnote',
  title: 'The Footnote',
  projectId: 'u125nrmq',
  dataset: 'production',
  plugins: [
    structureTool({
      // Homepage / About / Site settings open directly (one each); lists for the rest
      structure: (S) =>
        S.list().title('The Footnote').items([
          ...singletonTypes.map((type) =>
            S.listItem().title(S.documentTypeListItem(type).getTitle()).id(type)
              .child(S.document().schemaType(type).documentId(type))
          ),
          S.divider(),
          S.documentTypeListItem('post').title('Writings'),
          S.documentTypeListItem('book').title('Books'),
          S.documentTypeListItem('category').title('Categories')
        ])
    }),
    visionTool()
  ],
  schema: {
    types: schemaTypes,
    // Stop the "single" documents being created twice from the Create menu
    templates: (templates) => templates.filter(({ schemaType }) => !singletonTypes.includes(schemaType))
  }
})
