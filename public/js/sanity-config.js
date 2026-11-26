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
  useCdn: true, // fast, cached reads from Sanity's worldwide CDN

  /* Sample posts/books (from /js/data) are switched OFF: everything shown is
     real content from Sanity, so every item can be edited and deleted in
     Owner Edit Mode. Empty sections show a gentle "nothing here yet" note.
     (Set to true only to preview the design with sample content.) */
  showSamplesWhenEmpty: false
};
