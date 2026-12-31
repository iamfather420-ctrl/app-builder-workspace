/* Native workspace download support. This script exposes no native interface. */
(function () {
  'use strict';
  if (window.__solvexWorkspaceDownloads) return;
  var hosts = ['uarefake.space', 'www.uarefake.space', 'uarefake.com', 'www.uarefake.com'];
  if (location.protocol !== 'https:' || hosts.indexOf(location.hostname) < 0 ||
      (location.port && location.port !== '443') || window !== window.top) return;
  if (!window.URL || !URL.createObjectURL || !URL.revokeObjectURL) return;

  var origin = location.origin;
  var maxBytes = 40 * 1024 * 1024;
  var entries = [];
  var active = null;
  var create = URL.createObjectURL;
  var revoke = URL.revokeObjectURL;

  function find(url) {
    prune();
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].url === String(url)) return entries[i];
    }
    return null;
  }
  function prune() {
    var now = Date.now();
    entries = entries.filter(function (entry) {
      return !entry.revoked || now - entry.revoked < 30000;
    });
    var total = 0;
    for (var i = entries.length - 1; i >= 0; i--) {
      total += entries[i].blob.size;
      if (entries.length - i > 20 || total > maxBytes * 2) {
        entries = entries.slice(i + 1);
        break;
      }
    }
  }

  URL.createObjectURL = function (object) {
    var url = create.apply(this, arguments);
    try {
      if (typeof Blob !== 'undefined' && object instanceof Blob) {
        entries.push({ url: url, blob: object, name: '', download: false, revoked: 0 });
        prune();
      }
    } catch (ignore) {}
    return url;
  };
  URL.revokeObjectURL = function (url) {
    try {
      var entry = find(url);
      if (entry) {
        if (entry.download) {
          entry.revoked = Date.now();
          setTimeout(prune, 30000);
        } else {
          entries = entries.filter(function (item) { return item !== entry; });
        }
      }
    } catch (ignore) {}
    return revoke.apply(this, arguments);
  };

  function remember(anchor) {
    try {
      if (!anchor || !anchor.hasAttribute || !anchor.hasAttribute('download')) return;
      var entry = find(anchor.href);
      if (entry) {
        entry.name = anchor.getAttribute('download') || '';
        entry.download = true;
      }
    } catch (ignore) {}
  }
  if (window.HTMLAnchorElement) {
    var click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      remember(this);
      return click.apply(this, arguments);
    };
  }
  var dispatch = EventTarget.prototype.dispatchEvent;
  EventTarget.prototype.dispatchEvent = function (event) {
    if (event && event.type === 'click' && window.HTMLAnchorElement &&
        this instanceof HTMLAnchorElement) remember(this);
    return dispatch.apply(this, arguments);
  };
  document.addEventListener('click', function (event) {
    var target = event.target;
    if (target && target.closest) remember(target.closest('a[download]'));
  }, true);

  function valid(id) {
    return active && active.id === id && location.origin === origin;
  }
  var api = {
    start: function (id, url) {
      if (location.origin !== origin || typeof url !== 'string' ||
          url.indexOf('blob:' + origin + '/') !== 0) return false;
      var entry = find(url);
      active = { id: id, blob: null, error: '', name: '', request: null };
      if (!entry) {
        active.error = 'This download has expired or is unavailable. Start the download again.';
      } else if (entry.blob.size < 1 || entry.blob.size > maxBytes) {
        active.error = 'This download is empty or larger than the 40 MB limit.';
      } else {
        active.blob = entry.blob;
        active.name = entry.name;
      }
      return true;
    },
    status: function (id) {
      if (!valid(id)) return { error: 'The download page changed.' };
      if (active.error) return { error: active.error };
      return { size: active.blob.size, mime: active.blob.type || '', name: active.name || '' };
    },
    chunk: function (id, offset) {
      if (!valid(id) || !active.blob) return { error: 'The download is no longer available.' };
      if (typeof offset !== 'number' || offset < 0 || offset >= active.blob.size ||
          Math.floor(offset) !== offset) return { error: 'Invalid download offset.' };
      var current = active;
      if (current.request && current.request.offset === offset) {
        if (current.request.error) return { error: current.request.error };
        if (current.request.data !== null) {
          var data = current.request.data;
          current.request = null;
          return { data: data };
        }
        return { pending: true };
      }
      var request = { offset: offset, data: null, error: '' };
      current.request = request;
      try {
        var reader = new FileReader();
        reader.onload = function () {
          if (active !== current || current.request !== request) return;
          var result = String(reader.result || '');
          var comma = result.indexOf(',');
          if (comma < 0 || result.slice(0, comma).indexOf(';base64') < 0) {
            request.error = 'The download could not be read.';
          } else {
            request.data = result.slice(comma + 1);
          }
        };
        reader.onerror = function () { request.error = 'The download could not be read.'; };
        reader.readAsDataURL(current.blob.slice(offset, Math.min(offset + 393216, current.blob.size)));
      } catch (error) {
        request.error = 'The download could not be read.';
      }
      return { pending: true };
    },
    clear: function (id) {
      if (active && active.id === id) active = null;
      return true;
    }
  };
  Object.defineProperty(window, '__solvexWorkspaceDownloads', { value: api });
})();
