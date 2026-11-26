/* =========================================================
   Sanity connection settings for the PUBLIC website.

   These values are NOT secret: they only allow reading
   PUBLISHED content from a public dataset. Drafts and all
   writing/editing stay private (handled securely in Phase 5).
   Never put a Sanity token in this file.
   ========================================================= */
export const sanityConfig = {
  projectId: 'u125nrmq',
  dataset: 'production',
  apiVersion: '2025-02-19',
  /* false = read straight from Sanity's live API, so a newly published writing
     appears for visitors immediately. (The cached CDN could take ~2 minutes.)
     Sanity's free plan allows 250,000 such requests a month — plenty for a journal. */
  useCdn: false,

  /* Sample posts/books (from /js/data) are switched OFF: everything shown is
     real content from Sanity, so every item can be edited and deleted in
     Owner Edit Mode. Empty sections show a gentle "nothing here yet" note.
     (Set to true only to preview the design with sample content.) */
  showSamplesWhenEmpty: false
};
