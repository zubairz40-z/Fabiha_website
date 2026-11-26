/* =========================================================
   SAMPLE BOOKS — temporary, like sample-posts.js.
   Shown only while Sanity has no books. No photos: books
   without a photograph get a simple typeset "cloth cover".
   ========================================================= */
export const books = [
  {
    id: 'sample-middlemarch', title: 'Middlemarch', author: 'George Eliot', status: 'reading', progressNote: 'page 214',
    description: 'A provincial town, a dozen intertwined lives, and the quiet courage of ordinary choices.',
    startedAt: '2026-11-03', order: 1
  },
  {
    id: 'sample-pride', title: 'Pride and Prejudice', author: 'Jane Austen', status: 'read', rating: 5,
    description: 'Wit, first impressions, and the slow pleasure of being proven wrong.',
    thoughts: 'Every reread finds a new joke I missed the time before.', finishedAt: '2026-10-12', order: 1
  },
  {
    id: 'sample-jane-eyre', title: 'Jane Eyre', author: 'Charlotte Brontë', status: 'read', rating: 4,
    description: 'A plain, fierce heroine who refuses to be anything less than herself.', finishedAt: '2026-08-30', order: 2
  },
  {
    id: 'sample-little-women', title: 'Little Women', author: 'Louisa May Alcott', status: 'read', rating: 4,
    description: 'Four sisters, one attic, and a great deal of warmth.', finishedAt: '2026-07-18', order: 3
  },
  { id: 'sample-persuasion', title: 'Persuasion', author: 'Jane Austen', status: 'want', order: 1 },
  { id: 'sample-north-south', title: 'North and South', author: 'Elizabeth Gaskell', status: 'want', order: 2 },
  { id: 'sample-age-innocence', title: 'The Age of Innocence', author: 'Edith Wharton', status: 'want', order: 3 }
];
