/* Local preview server — used by "npm run dev".
   It copies Netlify's address rules (see netlify.toml) so that
   /writings/any-post-name/ shows the single post page, exactly like the live site. */
const liveServer = require('live-server');

function rewrites(req, res, next) {
  // /writings/<slug>  or  /writings/<slug>/  (but not files like post.html)
  const match = req.url.match(/^\/writings\/([^/?#.]+)\/?(\?.*)?$/);
  if (match) req.url = '/writings/post.html' + (match[2] || '');
  next();
}

liveServer.start({
  root: 'public',
  port: Number(process.env.PORT) || 8080,
  // Open the browser at "localhost" (not 127.0.0.1): Sanity only allows the
  // addresses added in its CORS settings, and localhost is the one we added.
  host: 'localhost',
  wait: 200,
  noCssInject: true,
  logLevel: 1,
  middleware: [rewrites]
});
