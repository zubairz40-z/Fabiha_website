/* Runs first on every page: tells the CSS that JavaScript is on (for the gentle fade-ins).
   Kept as a file (not inline) so the site can use a strict Content-Security-Policy. */
document.documentElement.classList.add('js');
