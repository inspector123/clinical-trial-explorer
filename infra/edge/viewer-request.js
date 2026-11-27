// CloudFront Function, runtime cloudfront-js-2.0, on the viewer request event of
// the default cache behavior. The /_next/static/* and /errors/* cache behaviors
// have no function, so those requests never reach this code.
//
// For every other request it does three things before CloudFront looks in its
// cache:
// 1. A page path without a trailing slash gets a 301 to the slash form, which is
//    the canonical URL of a static export built with trailingSlash: true.
// 2. A path that ends in / is mapped to its index.html.
// 3. The path is prefixed with /releases/<live release ID>, read from the
//    KeyValueStore key "release".
// The rewrite happens before the cache lookup, so the cache key contains the
// release ID and a new release can never be served from an older one's cache.
//
// The runtime supports const, let, async and await but not for...of, so the
// loops use indexes. Query string values reach the function percent-encoded, as
// the viewer sent them, so they are copied into the redirect unchanged.
//
// The CloudFront runtime calls handler() itself, so the linter cannot see it used.
/* eslint-disable @typescript-eslint/no-unused-vars */
import cf from 'cloudfront';

const kvs = cf.kvs();

const POINTER_KEY = 'release';
// The value Terraform writes when it creates the store, before the first release.
const NO_RELEASE = 'none';

function querySuffix(querystring) {
  const parts = [];
  for (var name in querystring) {
    const entry = querystring[name];
    // A repeated parameter (?phase=2&phase=3) arrives as one entry whose
    // multiValue array holds every value, the first one included.
    const values = entry.multiValue ? entry.multiValue : [entry];
    for (var i = 0; i < values.length; i++) {
      parts.push(values[i].value === '' ? name : name + '=' + values[i].value);
    }
  }
  return parts.length > 0 ? '?' + parts.join('&') : '';
}

async function handler(event) {
  const request = event.request;
  const uri = request.uri;
  // A path that starts with // or contains a backslash would turn the redirect
  // below into a link to another site: browsers read //host and /\host as a
  // host name. No page of the site has such a path.
  if (uri.startsWith('//') || uri.indexOf('\\') !== -1) {
    return { statusCode: 404, statusDescription: 'Not Found' };
  }

  const lastSegment = uri.slice(uri.lastIndexOf('/') + 1);

  // A last segment without a dot is a page, not a file: redirect to the slash form.
  if (lastSegment !== '' && lastSegment.indexOf('.') === -1) {
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: { location: { value: uri + '/' + querySuffix(request.querystring) } },
    };
  }

  let release;
  try {
    release = await kvs.get(POINTER_KEY);
  } catch (e) {
    // get() rejects when the key does not exist.
    release = NO_RELEASE;
  }
  if (release === NO_RELEASE) {
    // No release to serve: fail visibly, so the health check alarm fires.
    return { statusCode: 503, statusDescription: 'Service Unavailable' };
  }

  // Directories map to index.html; files (.txt payloads, .json data, robots.txt)
  // keep their names.
  request.uri = '/releases/' + release + (uri.endsWith('/') ? uri + 'index.html' : uri);
  return request;
}
