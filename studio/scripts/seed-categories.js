/* Creates the six starting categories in Sanity (safe to run more than once).
   Run from the studio folder:   npm run seed
   (You must be logged in first:  npx sanity login) */
import { getCliClient } from 'sanity/cli'

const client = getCliClient({ apiVersion: '2025-02-19' })

const categories = [
  ['book-reviews', 'Book Reviews', "Honest, unhurried thoughts on what I've read."],
  ['reading-journal', 'Reading Journal', 'Notes, underlines and page-by-page wanderings.'],
  ['personal-thoughts', 'Personal Thoughts', 'Small essays on everything in between.'],
  ['poetry', 'Poetry', 'Short verses, written in margins.'],
  ['reflections', 'Reflections', 'Looking back, slowly and kindly.']
]

const tx = client.transaction()
categories.forEach(([slug, title, description], i) => {
  // Fixed IDs mean running this again updates instead of duplicating
  tx.createOrReplace({
    _id: `category-${slug}`,
    _type: 'category',
    title,
    slug: { _type: 'slug', current: slug },
    description,
    order: i + 1
  })
})

await tx.commit()
console.log(`✓ ${categories.length} categories saved to Sanity`)
