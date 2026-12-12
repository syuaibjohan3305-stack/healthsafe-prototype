/*
 * dc-lite: a tiny template runtime for the HealthSafe prototype.
 *
 * The prototype's screens are written as one HTML template with:
 *   {{ path }}                     values from the component's renderVals()
 *   <sc-if value="{{ cond }}">     show children when cond is truthy
 *   <sc-for list="{{ items }}" as="item">  repeat children for each item
 *   onClick="{{ handler }}" etc.   event handlers
 * This file parses that template once and renders it with Preact on every state change.
 */
(function () {
  'use strict';

  var h = preact.h;
  var VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, source: 1, track: 1, wbr: 1 };
  var ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
  var HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g;

  function decode(s) {
    return s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, function (m, k) { return ENTITIES[k]; });
  }

  // Split "a {{ x }} b" into literal parts and lookups.
  function splitHoles(s) {
    var parts = [];
    var last = 0;
    var m;
    HOLE.lastIndex = 0;
    while ((m = HOLE.exec(s))) {
      if (m.index > last) parts.push({ lit: s.slice(last, m.index) });
      parts.push({ path: m[1] });
      last = HOLE.lastIndex;
    }
    if (last < s.length) parts.push({ lit: s.slice(last) });
    return parts;
  }

  function compileValue(raw) {
    if (raw === true) return { lit: true };
    var parts = splitHoles(raw);
    if (parts.length === 1 && parts[0].path) return { raw: parts[0].path };
    if (parts.every(function (p) { return p.lit !== undefined; })) return { lit: raw };
    return { parts: parts };
  }

  function parse(src) {
    var root = { tag: '#root', attrs: [], children: [] };
    var stack = [root];
    var tagRe = /<\/?([A-Za-z][\w:-]*)/y;
    var attrNameRe = /[^\s=>\/]+/y;
    var wsRe = /\s*/y;
    var unquotedRe = /[^\s>]+/y;
    var i = 0;
    var n = src.length;

    function top() { return stack[stack.length - 1]; }
    function skipWs() { wsRe.lastIndex = i; wsRe.exec(src); i = wsRe.lastIndex; }
    function pushText(t) {
      if (!t) return;
      if (/^\s*$/.test(t) && t.indexOf('\n') >= 0) return; // formatting whitespace between tags
      top().children.push({ text: splitHoles(decode(t)) });
    }

    while (i < n) {
      var lt = src.indexOf('<', i);
      if (lt === -1) { pushText(src.slice(i)); break; }
      pushText(src.slice(i, lt));
      if (src.startsWith('<!--', lt)) {
        var endC = src.indexOf('-->', lt);
        i = endC === -1 ? n : endC + 3;
        continue;
      }
      tagRe.lastIndex = lt;
      var m = tagRe.exec(src);
      if (!m) { pushText('<'); i = lt + 1; continue; }
      var name = m[1];
      if (src[lt + 1] === '/') {
        var gt = src.indexOf('>', tagRe.lastIndex);
        for (var k = stack.length - 1; k > 0; k--) {
          if (stack[k].tag === name) { stack.length = k; break; }
        }
        i = gt + 1;
        continue;
      }
      i = tagRe.lastIndex;
      var attrs = [];
      var selfClose = false;
      while (i < n) {
        skipWs();
        if (src[i] === '>') { i++; break; }
        if (src[i] === '/' && src[i + 1] === '>') { i += 2; selfClose = true; break; }
        attrNameRe.lastIndex = i;
        var am = attrNameRe.exec(src);
        if (!am) { i++; continue; }
        var an = am[0];
        i = attrNameRe.lastIndex;
        skipWs();
        var av = true;
        if (src[i] === '=') {
          i++;
          skipWs();
          var q = src[i];
          if (q === '"' || q === "'") {
            var end = src.indexOf(q, i + 1);
            av = decode(src.slice(i + 1, end));
            i = end + 1;
          } else {
            unquotedRe.lastIndex = i;
            av = unquotedRe.exec(src)[0];
            i = unquotedRe.lastIndex;
          }
        }
        attrs.push([an, compileValue(av)]);
      }
      var node = { tag: name, attrs: attrs, children: [] };
      top().children.push(node);
      if (!selfClose && !VOID[name.toLowerCase()]) stack.push(node);
    }
    return root;
  }

  function lookup(path, scopes) {
    var segs = path.split('.');
    var head = segs[0];
    var val;
    var found = false;
    for (var k = scopes.length - 1; k >= 1; k--) {
      if (Object.prototype.hasOwnProperty.call(scopes[k], head)) { val = scopes[k][head]; found = true; break; }
    }
    if (!found) {
      if (head === 'true') return true;
      if (head === 'false') return false;
      val = scopes[0][head];
    }
    for (var s = 1; s < segs.length; s++) {
      if (val == null) return undefined;
      val = val[segs[s]];
    }
    return val;
  }

  function evalValue(v, scopes) {
    if (v.lit !== undefined) return v.lit;
    if (v.raw !== undefined) return lookup(v.raw, scopes);
    return v.parts.map(function (p) {
      if (p.lit !== undefined) return p.lit;
      var x = lookup(p.path, scopes);
      return x == null ? '' : String(x);
    }).join('');
  }

  function attr(node, name) {
    for (var i = 0; i < node.attrs.length; i++) if (node.attrs[i][0] === name) return node.attrs[i][1];
    return null;
  }

  function renderChildren(node, scopes) {
    var out = [];
    for (var i = 0; i < node.children.length; i++) {
      var r = renderNode(node.children[i], scopes);
      if (r == null) continue;
      if (Array.isArray(r)) out.push.apply(out, r); else out.push(r);
    }
    return out;
  }

  function renderNode(node, scopes) {
    if (node.text) {
      return node.text.map(function (p) {
        if (p.lit !== undefined) return p.lit;
        var x = lookup(p.path, scopes);
        return x == null ? '' : String(x);
      }).join('');
    }
    if (node.tag === 'sc-if') {
      var cond = attr(node, 'value');
      return cond && evalValue(cond, scopes) ? renderChildren(node, scopes) : null;
    }
    if (node.tag === 'sc-for') {
      var listAttr = attr(node, 'list');
      var asAttr = attr(node, 'as');
      var list = listAttr ? evalValue(listAttr, scopes) : null;
      if (!Array.isArray(list)) return null;
      var as = asAttr ? asAttr.lit : 'item';
      var out = [];
      list.forEach(function (item, idx) {
        var scope = { $index: idx };
        scope[as] = item;
        out.push.apply(out, renderChildren(node, scopes.concat([scope])));
      });
      return out;
    }
    var props = {};
    var isField = node.tag === 'input' || node.tag === 'textarea';
    for (var i = 0; i < node.attrs.length; i++) {
      var name = node.attrs[i][0];
      if (name.indexOf('hint-') === 0) continue;
      var value = evalValue(node.attrs[i][1], scopes);
      if (name === 'onChange' && isField) name = 'onInput'; // React-style onChange fires on every keystroke
      props[name] = value;
    }
    return h.apply(null, [node.tag, props].concat(renderChildren(node, scopes)));
  }

  // The component base class the prototype's logic extends.
  window.DCLogic = preact.Component;

  window.DCLite = {
    mount: function (Comp, templateText, el) {
      var ast = parse(templateText);
      Comp.prototype.render = function () {
        return h(preact.Fragment, null, renderChildren(ast, [this.renderVals()]));
      };
      el.textContent = '';
      preact.render(h(Comp, {}), el);
    }
  };
})();
