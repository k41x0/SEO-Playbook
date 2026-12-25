// Backward compatibility for the retired /search/ interface, not a search page.
const target=new URL('../',document.currentScript.src);
target.searchParams.set('search-overlay-open','true');
const params=new URLSearchParams(location.search);
let query=params.get('q')??params.get('search-overlay-input')??'';
if(location.hash.startsWith('#q='))try{query=decodeURIComponent(location.hash.slice(3))}catch{}
if(query)target.hash='q='+encodeURIComponent(query.slice(0,300));
location.replace(target.href);
