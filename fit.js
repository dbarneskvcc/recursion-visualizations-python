// Scale each panel's content to fill its box, so the page fits any screen. See fit.css.
(function () {
  var MAX_SCALE = 3;

  // Remove the indentation the code blocks inherit from the HTML source.
  function dedent(pre) {
    var lines = pre.textContent.split('\n').filter(function (l) { return l.trim(); });
    var n = Math.min.apply(null, lines.map(function (l) { return l.match(/^ */)[0].length; }));
    var walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT), node, atStart = true, removed = 0;
    while ((node = walker.nextNode())) {
      var out = '';
      for (var i = 0; i < node.data.length; i++) {
        var ch = node.data[i];
        if (ch === '\n') { atStart = true; removed = 0; out += ch; continue; }
        if (atStart && ch === ' ' && removed < n) { removed++; continue; }
        atStart = false; out += ch;
      }
      node.data = out;
    }
    var first = pre.firstChild, last = pre.lastChild;
    if (first && first.nodeType === 3) first.data = first.data.replace(/^\s*\n/, '');
    if (last && last.nodeType === 3) last.data = last.data.replace(/\s+$/, '');
  }

  // Crop the call tree canvas to the area the complete tree uses, read from the page's tree data.
  function cropTree() {
    var canvas = document.getElementById('tree_canvas');
    if (!canvas) return;
    var src = Array.prototype.map.call(document.querySelectorAll('script:not([src])'), function (s) {
      return s.textContent;
    }).join('\n');
    var re = /tree_code:\s*(['"])(.*?)\1\s*,\s*tree_code_x:\s*(-?\d+)\s*,\s*tree_code_y:\s*(-?\d+)/g, m;
    var ctx = document.createElement('canvas').getContext('2d');
    ctx.font = '14px courier';
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, pad = 8;
    while ((m = re.exec(src))) {
      var x = +m[3], y = +m[4];
      minX = Math.min(minX, x); maxX = Math.max(maxX, x + ctx.measureText(m[2]).width);
      minY = Math.min(minY, y - 14); maxY = Math.max(maxY, y + 5);
    }
    if (minX === Infinity) return;
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(canvas.width, maxX + pad); maxY = Math.min(canvas.height, maxY + pad);
    var crop = document.createElement('div');
    crop.className = 'canvas-crop';
    crop.style.width = (maxX - minX) + 'px'; crop.style.height = (maxY - minY) + 'px';
    canvas.parentNode.insertBefore(crop, canvas); crop.appendChild(canvas);
    canvas.style.position = 'absolute'; canvas.style.left = -minX + 'px'; canvas.style.top = -minY + 'px';
  }

  // Syntax highlighting for the code panel (Python or C#). It only splits plain text into
  // coloured spans; the existing spans that the step highlighting uses are left in place.
  var KEYWORDS = {
    python: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield',
    csharp: 'abstract as base bool break case catch char class const continue decimal default do double else enum false finally float for foreach if in int interface internal is long namespace new null object out override private protected public readonly ref return sealed static string struct switch this throw true try using var virtual void while'
  };
  var BUILTINS = {
    python: 'print len range int str float list dict set tuple hash super isinstance self',
    csharp: 'Console Math String'
  };
  var TOKEN = {
    python: /(#.*)|([rRbBfF]{0,2}"(?:[^"\\\n]|\\.)*"|[rRbBfF]{0,2}'(?:[^'\\\n]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/g,
    csharp: /(\/\/.*|\/\*[\s\S]*?\*\/)|(\$?@?"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)')|(\b\d+(?:\.\d+)?[fFdDmM]?\b)|([A-Za-z_]\w*)/g
  };

  function toSet(words) {
    var set = {};
    words.split(' ').forEach(function (w) { set[w] = true; });
    return set;
  }

  function highlight(pre) {
    var lang = /\bdef \w+\(/.test(pre.textContent) ? 'python' : 'csharp';
    var keywords = toSet(KEYWORDS[lang]), builtins = toSet(BUILTINS[lang]), re = TOKEN[lang];
    var walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT), nodes = [], node;
    while ((node = walker.nextNode())) nodes.push(node);
    nodes.forEach(function (textNode) {
      var text = textNode.data, frag = document.createDocumentFragment(), last = 0, m, prevWord = '';
      function add(str, cls) {
        if (!str) return;
        if (!cls) { frag.appendChild(document.createTextNode(str)); return; }
        var span = document.createElement('span');
        span.className = 'tok-' + cls; span.textContent = str; frag.appendChild(span);
      }
      re.lastIndex = 0;
      while ((m = re.exec(text))) {
        add(text.slice(last, m.index));
        var cls = null;
        if (m[1]) cls = 'comment';
        else if (m[2]) cls = 'string';
        else if (m[3]) cls = 'number';
        else {
          var w = m[4], next = text.slice(re.lastIndex).match(/^\s*(\S)/);
          if (keywords[w]) cls = 'keyword';
          else if (prevWord === 'def' || prevWord === 'class') cls = 'function';
          else if (builtins[w]) cls = 'builtin';
          else if (next && next[1] === '(') cls = 'function';
          else if (lang === 'csharp' && /^[A-Z]/.test(w) && text[m.index - 1] !== '.') cls = 'type';
          prevWord = w;
        }
        add(m[0], cls);
        last = re.lastIndex;
      }
      if (last === 0) return;
      add(text.slice(last));
      textNode.parentNode.replaceChild(frag, textNode);
    });
  }

  function wrap(panel) {
    var box = document.createElement('div'), content = document.createElement('div');
    box.className = 'fit-box'; content.className = 'fit-content';
    Array.prototype.slice.call(panel.childNodes).forEach(function (n) {
      if (n.tagName !== 'H2') content.appendChild(n);
    });
    box.appendChild(content); panel.appendChild(box);
    return content;
  }

  // Each panel's natural size is measured once, before the page script runs and hides
  // anything, so a panel keeps the same scale whichever step is showing.
  var contents = [];
  function fit() {
    contents.forEach(function (c) {
      var box = c.parentNode;
      if (!c.naturalSize) {
        c.style.transform = 'none';
        // +2px so a border on the very edge isn't rounded away when scaled.
        c.naturalSize = [c.scrollWidth + 2, c.scrollHeight + 2];
      }
      var w = c.naturalSize[0], h = c.naturalSize[1];
      if (!w || !h) return;
      var s = Math.min(box.clientWidth / w, box.clientHeight / h, MAX_SCALE);
      // Code stays on the left; everything else is centred.
      var left = box.parentNode.classList.contains('code-div') ? 0 : Math.max(0, Math.round((box.clientWidth - w * s) / 2));
      c.style.transform = 'translate(' + left + 'px, 0) scale(' + s + ')';
    });
  }

  // fit.js loads in <head>, so this runs before the page's own DOMContentLoaded setup.
  document.addEventListener('DOMContentLoaded', function () {
    var container = document.querySelector('.flex-container');
    if (!container) return;
    container.classList.add('panels-' + container.children.length);
    document.querySelectorAll('.code-div pre, .output-div pre, .text-item pre').forEach(dedent);
    document.querySelectorAll('.code-div pre').forEach(highlight);
    cropTree();
    Array.prototype.forEach.call(container.children, function (p) { contents.push(wrap(p)); });
    fit();
    window.addEventListener('resize', fit);
    // Fit again once everything has loaded: the Theme button and fonts can change the header height.
    window.addEventListener('load', fit);

    // Zoom a panel by clicking its heading.
    function unfocus() {
      container.classList.remove('has-focus', 'code-focused');
      Array.prototype.forEach.call(container.children, function (p) { p.classList.remove('focused'); });
    }
    Array.prototype.forEach.call(container.children, function (panel) {
      var h2 = panel.querySelector('h2');
      if (!h2) return;
      h2.title = 'Click to zoom this panel (Esc to go back)';
      h2.addEventListener('click', function () {
        var was = panel.classList.contains('focused');
        unfocus();
        if (!was) {
          panel.classList.add('focused');
          container.classList.add('has-focus');
          if (panel.classList.contains('code-div')) container.classList.add('code-focused');
        }
        fit();
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && container.classList.contains('has-focus')) { unfocus(); fit(); }
    });
  });
})();
