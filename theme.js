// Page mode (Auto/Light/Dark) and code colour theme, remembered in this browser. See theme.css.
// Runs in <head> so the page is drawn in the right mode from the start.
(function () {
  var root = document.documentElement;
  var MODES = { auto: 'Auto (match computer)', light: 'Light', dark: 'Dark' };
  var THEMES = { classroom: 'Classroom', solarized: 'Solarized', monokai: 'Monokai' };
  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function load(key, allowed, fallback) {
    try {
      var v = localStorage.getItem(key);
      return allowed[v] ? v : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* storage blocked: still applies now */ }
  }

  var mode = load('viz-mode', MODES, 'light');
  var theme = load('viz-code-theme', THEMES, 'classroom');

  function apply() {
    var dark = mode === 'dark' || (mode === 'auto' && darkQuery && darkQuery.matches);
    root.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
    root.setAttribute('data-code-theme', theme);
  }
  apply();
  if (darkQuery) {
    var onChange = function () { if (mode === 'auto') apply(); };
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onChange);
    else if (darkQuery.addListener) darkQuery.addListener(onChange);
  }

  function select(label, options, value, onPick) {
    var wrap = document.createElement('label'), sel = document.createElement('select');
    wrap.textContent = label;
    sel.className = 'form-select form-select-sm mt-1';
    Object.keys(options).forEach(function (k) {
      var o = document.createElement('option');
      o.value = k; o.textContent = options[k]; o.selected = k === value;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () { onPick(sel.value); });
    wrap.appendChild(sel);
    return wrap;
  }

  function buildMenu() {
    var menu = document.createElement('details'), summary = document.createElement('summary');
    var panel = document.createElement('div');
    menu.className = 'viz-theme-menu';
    summary.className = 'btn btn-secondary';
    summary.textContent = 'Theme';
    summary.title = 'Light or dark page, and code colours';
    panel.className = 'viz-theme-panel card card-body';
    panel.appendChild(select('Page', MODES, mode, function (v) {
      mode = v; save('viz-mode', v); apply();
    }));
    panel.appendChild(select('Code colours', THEMES, theme, function (v) {
      theme = v; save('viz-code-theme', v); apply();
    }));
    menu.appendChild(summary); menu.appendChild(panel);

    // Close when clicking elsewhere or pressing Esc.
    document.addEventListener('click', function (e) {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') menu.open = false;
    });

    var buttons = document.querySelector('.button-span');
    if (buttons) buttons.appendChild(menu);
    else { menu.classList.add('viz-theme-floating'); document.body.appendChild(menu); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildMenu);
  else buildMenu();
})();
