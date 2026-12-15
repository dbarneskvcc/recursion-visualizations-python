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

  function wrap(panel) {
    var box = document.createElement('div'), content = document.createElement('div');
    box.className = 'fit-box'; content.className = 'fit-content';
    Array.prototype.slice.call(panel.childNodes).forEach(function (n) {
      if (n.tagName !== 'H2') content.appendChild(n);
    });
    box.appendChild(content); panel.appendChild(box);
    return content;
  }

  var contents = [];
  function fit() {
    contents.forEach(function (c) {
      c.style.transform = 'none';
      var box = c.parentNode, w = c.scrollWidth, h = c.scrollHeight;
      if (!w || !h) return;
      var s = Math.min(box.clientWidth / w, box.clientHeight / h, MAX_SCALE);
      // Code stays on the left; everything else is centred.
      var left = box.parentNode.classList.contains('code-div') ? 0 : Math.max(0, (box.clientWidth - w * s) / 2);
      c.style.transform = 'translate(' + left + 'px, 0) scale(' + s + ')';
    });
  }

  window.addEventListener('load', function () {
    var container = document.querySelector('.flex-container');
    if (!container) return;
    container.classList.add('panels-' + container.children.length);
    document.querySelectorAll('.code-div pre, .output-div pre').forEach(dedent);
    cropTree();
    Array.prototype.forEach.call(container.children, function (p) { contents.push(wrap(p)); });
    fit();
    window.addEventListener('resize', fit);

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
