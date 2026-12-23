'use strict';
// The owner's app once a menu exists. One rule: the menu is the home screen, and everything else lives in exactly one place.
//   header   View (as customers see it) and QR (share or print)
//   home     the menu: tap a price to change it, tap an item for the rest
//   dock     More (offers, ratings, insights, shop, plan, account) and Add
// Everything saves by itself. app.js opens it and hands over what it needs.
(function (root) {
  var doc = root.document;
  // words that say what an item IS go in the first label, words that say why to pick it go in the second
  var KINDS = ['Veg', 'Non-veg', 'Egg', 'Men', 'Women', 'Unisex', 'Kids'];
  var SUGGEST = ['How was the service?', 'How was the quality?', 'Would you visit again?'];
  var MAX_ITEMS = 150;
  var SEARCH_FROM = 9; // the search box appears only on menus with more items than this
  var TITLES = { more: 'More', offers: 'Offers', ratings: 'Ratings', form: 'Rating questions', insights: 'Insights', shop: 'Shop', plan: 'Plan', account: 'Account' };

  function open(ctx) {
    var esc = ctx.esc, api = ctx.api, toast = ctx.toast;
    var ic = function (n, z) { return root.SMIcons.svg(n, z || 20); };
    var store = ctx.store;
    var seq = 0;
    var uid = function () { return 'k' + (++seq); };
    var newId = function () { return 'n' + Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, 'x'); };
    var cats = store.categories.map(function (c) {
      return { key: uid(), name: c.name, items: c.items.map(function (i) { return { key: uid(), id: i.id, title: i.title, price: i.price || '', subtext: i.subtext || '', image: i.image || '', off: !!i.off, label: i.label || '', type: i.type || '' }; }) };
    });
    var cur = cats.length ? cats[0].key : ''; // the category on screen
    var x = store.shop || {};
    var offers = (x.offers || (x.offer ? [{ text: x.offer, until: x.offerUntil }] : [])).map(function (o) { return { text: o.text || '', until: o.until || '' }; });
    var questions = (x.questions === undefined ? [{ q: 'How was your experience?', a: 'mood' }] : x.questions).map(function (q) { return { q: q.q, a: q.a }; });
    var review = JSON.parse(JSON.stringify(store.review || {}));
    review.missed = review.missed || []; review.doubtful = review.doubtful || []; review.notes = review.notes || [];
    var pages = ['home'], selecting = false, reordering = false, selected = {}, query = '', days = 7, job = ctx.job || null, alive = true;
    var page = function () { return pages[pages.length - 1]; };
    var paid = function () { return store.plan === 'paid'; };

    // ---- what is in the menu --------------------------------------------------------------------------
    var count = function () { return cats.reduce(function (n, c) { return n + c.items.length; }, 0); };
    var allItems = function () { return cats.reduce(function (a, c) { return a.concat(c.items); }, []); };
    var findCat = function (key) { return cats.filter(function (c) { return c.key === key; })[0]; };
    var catOf = function (it) { return cats.filter(function (c) { return c.items.indexOf(it) >= 0; })[0]; };
    var findItem = function (key) { return allItems().filter(function (i) { return i.key === key; })[0]; };
    var curCat = function () { return findCat(cur) || cats[0]; };
    // Rupees only (the launch is in India). The box shows ₹ and the owner types the amount; words such as "Market price"
    // get no sign.
    var SIGN_RE = /^\s*(?:₹|rs\.?)\s*/i;
    var amountOf = function (v) { return String(v || '').trim().replace(SIGN_RE, ''); };
    var joinPrice = function (v) { var a = amountOf(v); return /^\d/.test(a) ? '₹' + a : a; };
    function moneyHtml(value, inputAttr) {
      return '<div class="st-money"><span aria-hidden="true">₹</span><input ' + inputAttr + ' value="' + esc(amountOf(value)) + '" maxlength="36" placeholder="Price" aria-label="Price in rupees" inputmode="decimal" autocomplete="off"></div>';
    }
    var newItem = function (title, price) { return { key: uid(), id: newId(), title: String(title || '').trim().slice(0, 80), price: joinPrice(price).slice(0, 40), subtext: '', image: '', off: false, label: '', type: '' }; };
    var room = function (n) { if (count() + n <= MAX_ITEMS) return true; toast('A menu can have up to ' + MAX_ITEMS + ' items.'); return false; };
    var swap = function (list, i, j) { if (j < 0 || j >= list.length) return false; var t = list[i]; list[i] = list[j]; list[j] = t; return true; };

    // ---- saving: shown only while it matters -----------------------------------------------------------
    var states = { menu: 'saved', shop: 'saved' }, savedTimer = 0;
    function status(which, state, error) {
      states[which] = state;
      var el = doc.getElementById('stSave');
      if (!el) return;
      var s = states.menu === 'error' || states.shop === 'error' ? 'error' : states.menu === 'saving' || states.shop === 'saving' ? 'saving' : states.menu === 'incomplete' ? 'incomplete' : 'saved';
      el.dataset.state = s;
      var justSaved = s === 'saved' && (el.dataset.was === 'saving' || el.dataset.was === 'error');
      el.dataset.was = s;
      clearTimeout(savedTimer);
      el.hidden = !(justSaved || s === 'error' || s === 'incomplete');
      el.textContent = s === 'error' ? 'Not saved. Retry' : s === 'incomplete' ? 'Not saved' : justSaved ? '✓ Saved' : '';
      if (justSaved) savedTimer = setTimeout(function () { el.hidden = true; }, 1600);
      el.disabled = s !== 'error';
      if (state !== 'error' || !error) return;
      if (error.status === 401) { toast('Please log in again.', { ms: 5000 }); destroy(); ctx.onLogout(); return; }
      toast(error.message || 'Could not save. Check your internet.', { ms: 5000 });
    }
    function adopt(next) { store = next; ctx.onStore(next); }
    var menuSaver = root.SMSaver.create({
      send: async function () {
        var body = { categories: cats.map(function (c) { return { name: c.name, items: c.items.map(function (i) { return { id: i.id, title: i.title, price: i.price, subtext: i.subtext, off: i.off, label: i.label, type: i.type }; }) }; }) };
        var r = await api('/api/store/' + store.id + '/menu', { method: 'PUT', body: body });
        adopt(r.store);
      },
      canSave: function () { return allItems().some(function (i) { return i.title.trim(); }); },
      onState: function (s, e) { status('menu', s, e); }
    });
    var patch = {};
    var shopSaver = root.SMSaver.create({
      send: async function () {
        var body = patch; patch = {};
        try {
          var r = await api('/api/store/' + store.id + '/shop', { method: 'PUT', body: body });
          adopt(r.store);
        } catch (e) {
          if (e.status !== 400) patch = Object.assign(body, patch); // a value the server refuses is not sent again
          throw e;
        }
      },
      canSave: function () { return true; },
      onState: function (s, e) { status('shop', s, e); },
      delay: 900
    });
    var changed = function () { menuSaver.changed(); };
    var setShop = function (key, value, delay) { patch[key] = value; shopSaver.changed(delay); };
    var flush = async function () { if (menuSaver.isDirty() && count()) await menuSaver.flush(); if (shopSaver.isDirty()) await shopSaver.flush(); };

    // ---- layers: every page or sheet is one step back, so the phone's back button does what people expect -----
    var layers = [], ignore = 0;
    function pushLayer(teardown) { layers.push(teardown); try { root.history.pushState({ st: layers.length }, ''); } catch (e) { /* no history here */ } }
    function popLayer() { if (!layers.length) return; layers.pop()(); ignore += 1; root.history.back(); }
    var onPop = function () { if (ignore) { ignore -= 1; return; } if (layers.length) layers.pop()(); };

    // ---- the frame ------------------------------------------------------------------------------------
    var app = doc.getElementById('app');
    app.innerHTML = '<div class="st-wrap"><div class="st">' +
      '<header class="st-top"><button type="button" class="st-ico st-back" data-act="back" aria-label="Back" hidden>' + ic('back', 24) + '</button>' +
      '<h1 class="st-title" id="stTitle"></h1>' +
      '<button type="button" class="st-save" id="stSave" data-act="retry" role="status" hidden disabled></button>' +
      '<button type="button" class="st-view" data-act="view" aria-label="See it as customers do" title="See it as customers do">' + ic('eye', 22) + '</button>' +
      '<button type="button" class="st-qr" data-act="share">' + ic('qr', 20) + '<span>QR</span></button></header>' +
      '<div class="st-main" id="stMain"></div><div class="st-dock" id="stDock"></div>' +
      '</div></div>';
    var frame = app.querySelector('.st');
    var main = doc.getElementById('stMain');
    var dock = doc.getElementById('stDock');

    function go(next) {
      var y = root.scrollY;
      pages.push(next);
      pushLayer(function () { pages.pop(); render(); root.scrollTo(0, y); });
      render();
      root.scrollTo(0, 0);
    }
    function render() {
      var p = page(), home = p === 'home';
      frame.querySelector('.st-back').hidden = home;
      frame.querySelector('.st-view').hidden = !home || !count(); // nothing to show or print until there is an item
      frame.querySelector('.st-qr').hidden = !home || !count();
      var t = doc.getElementById('stTitle');
      t.textContent = home ? store.name : TITLES[p];
      t.classList.toggle('name', home);
      ({ home: renderHome, more: renderMore, offers: renderOffers, ratings: renderRatings, form: renderForm, insights: renderInsights, shop: renderShop, plan: renderPlan, account: renderAccount })[p]();
      renderDock();
    }

    // ================================================ HOME ============================================
    var reviewCount = function () { return review.missed.length + review.doubtful.length + (review.notes.length ? 1 : 0); };
    var jobText = function () { return job && job.step !== 'done' && job.step !== 'error' && job.imagesTotal ? 'Making photos ' + job.imagesDone + ' of ' + job.imagesTotal : ''; };

    function itemHtml(i) {
      var note = i.off && paid() ? '<small>Not available</small>' : '';
      return '<li class="st-item' + (i.off && paid() ? ' off' : '') + '" data-i="' + i.key + '">' +
        (selecting ? '<input type="checkbox" class="st-check" data-f="sel" aria-label="Select ' + esc(i.title) + '"' + (selected[i.key] ? ' checked' : '') + '>' : '') +
        '<button type="button" class="st-row" data-act="' + (selecting ? 'pick' : 'item') + '"><span class="st-thumb">' + (i.image ? '<img src="' + esc(i.image) + '" alt="" loading="lazy">' : esc((i.title || '?').charAt(0).toUpperCase())) + '</span>' +
        '<span class="st-name"><b>' + esc(i.title || 'New item') + '</b>' + note + '</span></button>' +
        (selecting ? '' : reordering ? '<button type="button" class="st-grip" data-grip aria-label="Move ' + esc(i.title) + '. Drag, or use the up and down arrow keys">' + ic('grip', 22) + '</button>' : priceHtml(i)) + '</li>';
    }
    var priceHtml = function (i) { return '<button type="button" class="st-price' + (i.price ? '' : ' none') + '" data-act="price" aria-label="Price of ' + esc(i.title) + ': ' + esc(i.price || 'none') + '. Tap to change">' + esc(i.price || 'Add price') + '</button>'; };
    function tabsHtml() {
      var on = curCat();
      return '<div class="st-tablist" role="tablist" aria-label="Categories">' + cats.map(function (c) { return '<button type="button" role="tab" class="st-tab" data-act="tab" data-c="' + c.key + '" aria-selected="' + (c === on) + '" tabindex="' + (c === on ? 0 : -1) + '">' + esc(c.name || 'Untitled') + '</button>'; }).join('') + '</div>' +
        (selecting || reordering ? '' : '<button type="button" class="st-tab st-newcat" data-act="newCat" aria-label="New category">' + ic('plus', 20) + '</button>');
    }
    function listHtml(other) {
      var q = query.trim().toLowerCase();
      if (q) {
        var found = cats.map(function (c) {
          var items = c.items.filter(function (i) { return (i.title + ' ' + c.name).toLowerCase().indexOf(q) >= 0; });
          return items.length ? '<h2 class="st-found">' + esc(c.name || 'Untitled') + '</h2><ul>' + items.map(itemHtml).join('') + '</ul>' : '';
        }).join('');
        return found || '<p class="st-none">Nothing called “' + esc(query) + '”.</p>';
      }
      var c = other || curCat();
      if (!c) return '';
      var many = c.items.length + (c.items.length === 1 ? ' item' : ' items');
      var line = selecting
        ? '<label class="st-all"><input type="checkbox" class="st-check" data-f="selCat"' + (c.items.length && c.items.every(function (i) { return selected[i.key]; }) ? ' checked' : '') + '> All ' + many + '</label>'
        : reordering ? '<span>Drag the handle to change the order</span>'
        : '<span>' + many + '</span><button type="button" class="st-catbtn" data-act="catMore" aria-label="Edit category ' + esc(c.name) + '">' + ic('edit', 18) + ' Edit category</button>';
      return '<section class="st-cat" role="tabpanel" data-c="' + c.key + '"><div class="st-catline">' + line + '</div>' +
        (c.items.length ? '<ul>' + c.items.map(itemHtml).join('') + '</ul>' : '<p class="st-none">Nothing here yet. Customers see a category once it has an item.</p>') + '</section>';
    }
    function renderHome() {
      var n = reviewCount();
      var head = (jobText() ? '<p class="st-job st-intro" id="stJob">' + jobText() + '</p>' : '') +
        (n ? '<button type="button" class="st-alert" data-act="check">Check ' + n + (n === 1 ? ' thing' : ' things') + ' from your photo<span>Review</span></button>' : '') +
        (count() && store.name === 'My Store' ? '<button type="button" class="st-alert" data-act="open" data-to="shop">Customers see “My Store”<span>Add your name</span></button>' : '');
      if (!count()) {
        main.innerHTML = head + '<div class="st-empty"><h2>Your menu is empty</h2><p>Add your first item. Just a name and a price.</p><button type="button" class="btn primary" data-act="add">' + ic('plus', 20) + ' Add your first item</button><button type="button" class="btn" data-act="upload">' + ic('camera', 20) + ' Scan a menu photo</button></div>';
        return;
      }
      main.innerHTML = head + (count() > SEARCH_FROM && !reordering ? '<label class="st-search">' + ic('search', 18) + '<input id="stQ" type="search" placeholder="Search ' + count() + ' items" value="' + esc(query) + '" autocomplete="off" aria-label="Search your items"></label>' : '') +
        '<div class="st-tabs" id="stTabs"></div><div id="stList"></div>';
      renderList();
    }
    function renderList() {
      var el = doc.getElementById('stList');
      if (!el || !count()) return render();
      var tabs = doc.getElementById('stTabs'), at = tabs.scrollLeft;
      tabs.hidden = !!query.trim();
      tabs.innerHTML = tabsHtml();
      tabs.scrollLeft = at;
      var on = tabs.querySelector('[aria-selected=true]'); // keep the chosen tab in view
      if (on) tabs.scrollLeft = on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
      el.innerHTML = listHtml();
      el.classList.toggle('st-sorting', reordering);
    }
    // Tap a tab or swipe the list, as customers do on the menu. The next category slides in beside the current one, and
    // follows the finger while it is being dragged. Each category starts at its first item.
    var slide = null;
    function beside(c, dir) {
      var el = doc.getElementById('stList'), tabs = doc.getElementById('stTabs');
      var top = el.getBoundingClientRect().top + root.scrollY - tabs.offsetHeight - frame.querySelector('.st-top').offsetHeight;
      var lift = Math.max(0, root.scrollY - top); // scrolled down: the next one still shows from its first item
      var ghost = doc.createElement('div');
      ghost.className = 'st-ghost';
      ghost.setAttribute('aria-hidden', 'true');
      ghost.innerHTML = listHtml(c);
      ghost.style.top = (el.offsetTop + lift) + 'px';
      main.appendChild(ghost);
      var s = { c: c, dir: dir, el: el, ghost: ghost, top: top, lift: lift, width: main.clientWidth, go: false, timer: 0 };
      place(s, 0);
      return s;
    }
    function place(s, x) {
      s.el.style.transform = 'translateX(' + x + 'px)';
      s.ghost.style.transform = 'translateX(' + (x + s.dir * s.width) + 'px)';
    }
    function glide(el) { el.style.transition = 'transform .28s cubic-bezier(.22,.7,.25,1)'; }
    function settle(go) {
      var s = slide;
      if (!s) return;
      void s.ghost.offsetWidth; // start from where it is now
      s.go = go;
      glide(s.el); glide(s.ghost);
      place(s, go ? -s.dir * s.width : 0);
      if (go) doc.querySelectorAll('#stTabs [role=tab]').forEach(function (t) { t.setAttribute('aria-selected', t.dataset.c === s.c.key); });
      s.timer = setTimeout(finish, 290);
    }
    function finish() {
      var s = slide;
      if (!s) return;
      slide = null;
      clearTimeout(s.timer);
      s.ghost.remove();
      s.el.style.transition = s.el.style.transform = '';
      if (!s.go || !s.el.isConnected) return;
      cur = s.c.key;
      renderList();
      if (s.lift) root.scrollTo(0, s.top);
    }
    function showCat(c, dir) {
      finish();
      if (!c || c === curCat()) return;
      if (reordering) popLayer(); // another category: reordering is over
      slide = beside(c, dir > 0 ? 1 : -1);
      settle(true);
    }
    var step = function (dir) { showCat(cats[cats.indexOf(curCat()) + dir], dir); };

    // ---- the dock ---------------------------------------------------------------------------------------
    var picked = function () { return allItems().filter(function (i) { return selected[i.key]; }); };
    function renderDock() {
      dock.hidden = page() !== 'home';
      if (dock.hidden) return;
      if (reordering) {
        dock.className = 'st-dock one';
        dock.innerHTML = '<button type="button" class="btn primary" data-act="back">' + ic('check', 20) + ' Done</button>';
        return;
      }
      if (selecting) {
        var n = picked().length, dis = n ? '' : ' disabled';
        var list = paid() ? [['bLabel', 'Labels'], ['bAvail', 'Available'], ['bMove', 'Move'], ['bDel', 'Delete']] : [['bMove', 'Move'], ['bDel', 'Delete']];
        dock.className = 'st-dock bulk';
        dock.innerHTML = '<div class="st-bulkhead"><b>' + n + ' selected</b><button type="button" class="link-btn" data-act="endSelect">Cancel</button></div><div class="st-bulk">' +
          list.map(function (a) { return '<button type="button" class="btn small' + (a[0] === 'bDel' ? ' danger' : '') + '" data-act="' + a[0] + '"' + dis + '>' + a[1] + '</button>'; }).join('') + '</div>';
        return;
      }
      dock.className = 'st-dock';
      // an empty menu already has its own big "Add" button
      dock.innerHTML = '<button type="button" class="btn" data-act="more">' + ic('list', 20) + ' More</button>' + (count() ? '<button type="button" class="btn primary" data-act="add">' + ic('plus', 20) + ' Add item</button>' : '');
    }
    var endSelect = function () { selecting = false; selected = {}; render(); };

    var snapshot = function () { return JSON.stringify(cats); };
    function removedWithUndo(snap, text, back) {
      menuSaver.hold(5200); // wait out the undo time before saving, so a removed picture is not lost
      changed();
      toast(text, { action: 'Undo', ms: 5000, fn: function () { menuSaver.release(); cats = JSON.parse(snap); if (back) cur = back; render(); changed(); } });
    }

    // ---- reorder mode: drag by the handle only, so scrolling and category swiping are never confused with it ----------
    function startReorder() {
      reordering = true;
      query = '';
      pushLayer(function () { reordering = false; render(); });
      render();
    }
    function saveOrder() {
      var c = curCat();
      var order = Array.from(main.querySelectorAll('#stList li')).map(function (li) { return li.dataset.i; });
      var next = order.map(findItem).filter(Boolean);
      if (next.length !== c.items.length || next.every(function (i, n) { return i === c.items[n]; })) return;
      c.items = next;
      changed();
    }
    function drag(e) {
      var grip = e.target.closest('[data-grip]');
      if (!grip || e.button > 0) return;
      e.preventDefault();
      var li = grip.closest('li'), list = li.parentNode;
      var from = e.clientY + root.scrollY, y = e.clientY;
      li.classList.add('dragging');
      // the dragged row stays where it is in the page; its neighbours step around it as it passes their middle
      function follow() {
        var dy = y + root.scrollY - from;
        li.style.transform = 'translateY(' + dy + 'px)';
        var prev = li.previousElementSibling, next = li.nextElementSibling;
        if (prev && dy < -prev.offsetHeight / 2) { from -= prev.offsetHeight; list.insertBefore(prev, next); follow(); }
        else if (next && dy > next.offsetHeight / 2) { from += next.offsetHeight; list.insertBefore(next, li); follow(); }
      }
      // near the top or bottom edge the page scrolls by itself
      var auto = setInterval(function () {
        var step = y < 190 ? -9 : y > root.innerHeight - 140 ? 9 : 0;
        if (step) { root.scrollBy(0, step); follow(); }
      }, 16);
      function move(ev) { y = ev.clientY; follow(); }
      function drop() {
        clearInterval(auto);
        doc.removeEventListener('pointermove', move);
        doc.removeEventListener('pointerup', drop);
        doc.removeEventListener('pointercancel', drop);
        li.classList.remove('dragging');
        li.style.transform = '';
        if (li.isConnected) saveOrder();
      }
      doc.addEventListener('pointermove', move);
      doc.addEventListener('pointerup', drop);
      doc.addEventListener('pointercancel', drop);
    }

    // ---- sheets that slide up from the bottom ---------------------------------------------------------
    // options: title, body, onClose, replace (take over the current sheet's step back), full
    function sheet(o) {
      var el = doc.createElement('div');
      el.className = 'st-sheet' + (o.full ? ' full' : '');
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', o.title);
      el.innerHTML = '<div class="st-bg" data-close></div><div class="st-panel" tabindex="-1"><div class="st-head"><h2>' + esc(o.title) + '</h2><button type="button" class="st-ico" data-close aria-label="Close">' + ic('x', 20) + '</button></div><div class="st-body">' + (o.body || '') + '</div><div class="st-foot" hidden></div></div>';
      var shut = false, from = doc.activeElement;
      var teardown = function () { if (shut) return; shut = true; el.remove(); if (o.onClose) o.onClose(); if (from && from.isConnected) from.focus({ preventScroll: true }); };
      if (o.replace && layers.length) { layers.pop()(); layers.push(teardown); } else pushLayer(teardown);
      doc.body.appendChild(el);
      var close = function () { if (!shut) popLayer(); };
      el.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) close(); });
      el.querySelector('.st-panel').focus({ preventScroll: true });
      return { el: el, body: el.querySelector('.st-body'), foot: el.querySelector('.st-foot'), close: close };
    }
    function footer(s, html) { s.foot.hidden = false; s.foot.innerHTML = html; return s.foot.querySelector('button'); }
    var rowsHtml = function (list) { return list.map(function (r) { return '<button type="button" class="st-opt' + (r[3] ? ' danger' : '') + '" data-o="' + r[0] + '">' + ic(r[1], 20) + '<span>' + r[2] + '</span></button>'; }).join(''); };

    // ---- labels (up to two) ---------------------------------------------------------------------------
    var chosenOf = function (i) { return [i.type, i.label].filter(Boolean); };
    var isKind = function (w) { return KINDS.indexOf(w) >= 0; };
    function setLabels(item, words) {
      var kind = words.filter(isKind)[0];
      item.type = kind || (words.length > 1 ? words[0] : '');
      item.label = words.filter(function (w) { return w !== item.type; })[0] || '';
    }
    // box: an empty element; words: the chosen words (changed in place); done(): after each change
    function bindLabels(box, words, done) {
      var draw = function () {
        var all = store.labels || [];
        var list = all.concat(words.filter(function (w) { return all.indexOf(w) < 0; }));
        box.innerHTML = '<div class="st-chipbox">' + list.map(function (w) { return '<button type="button" class="st-chip" data-word="' + esc(w) + '" aria-pressed="' + (words.indexOf(w) >= 0) + '">' + esc(w) + '</button>'; }).join('') + '</div>' +
          '<div class="st-own"><input maxlength="12" placeholder="Or type your own" autocomplete="off" aria-label="Your own label word"><button type="button" class="btn small" data-own>Add</button></div>';
      };
      var add = function (w) {
        if (words.indexOf(w) >= 0) words.splice(words.indexOf(w), 1);
        else if (words.length >= 2) { toast('Two labels at most. Tap one to remove it.'); return; }
        else words.push(w);
        draw(); done();
      };
      box.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-word]');
        if (chip) add(chip.dataset.word);
        if (e.target.closest('[data-own]')) { var w = box.querySelector('input').value.replace(/[^\p{L}\p{M}\p{N} '&-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12); if (w && words.indexOf(w) < 0) add(w); }
      });
      box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); box.querySelector('[data-own]').click(); } });
      draw();
    }

    // ---- a picture: made square and light on the phone first ------------------------------------------
    async function squareJpeg(file) {
      var bmp;
      try { bmp = await root.createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { bmp = await root.createImageBitmap(file); }
      var s = Math.min(bmp.width, bmp.height);
      var canvas = doc.createElement('canvas');
      canvas.width = canvas.height = 480;
      canvas.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 480, 480);
      return new Promise(function (res, rej) { canvas.toBlob(function (b) { if (b) res(b); else rej(new Error('picture')); }, 'image/jpeg', 0.82); });
    }
    function pickFile(fn) {
      var f = doc.createElement('input');
      f.type = 'file'; f.accept = 'image/jpeg,image/png,image/webp'; f.hidden = true;
      f.onchange = function () { if (f.files[0]) fn(f.files[0]); f.remove(); };
      doc.body.appendChild(f);
      f.click();
    }

    // ---- one item -------------------------------------------------------------------------------------
    function itemSheet(item, replace) {
      var before = item.title;
      var words = chosenOf(item);
      var showLabels = false, gone = false;
      var s = sheet({
        title: 'Edit item', replace: replace,
        onClose: function () {
          if (!gone && !item.title.trim()) { item.title = before; toast('An item needs a name, so the old one was kept.'); changed(); }
          render();
        }
      });
      footer(s, '<button type="button" class="btn primary" data-close>Done</button>');
      function draw() {
        var cat = catOf(item);
        s.body.innerHTML =
          '<div class="st-idrow"><div class="st-picwrap"><button type="button" class="st-pic" data-s="pic" aria-label="' + (item.image ? 'Change photo' : 'Add photo') + '">' + (item.image ? '<img src="' + esc(item.image) + '" alt=""><em>Change</em>' : ic('camera', 26) + '<span>Photo</span>') + '</button>' +
          (item.image ? '<button type="button" class="st-picx" data-s="picDel" aria-label="Remove photo">' + ic('x', 14) + '</button>' : '') + '</div>' +
          '<div class="st-idfields"><input class="input sm" data-s="title" value="' + esc(item.title) + '" maxlength="80" placeholder="Name" aria-label="Name" autocomplete="off">' +
          moneyHtml(item.price, 'data-s="price"') + '</div></div>' +
          '<textarea class="input sm" data-s="subtext" maxlength="140" rows="2" placeholder="Short description (optional)" aria-label="Description">' + esc(item.subtext) + '</textarea>' +
          '<div class="st-group">' +
          (paid()
            ? '<label class="st-toggle"><span><b>Available</b></span><input type="checkbox" data-s="avail"' + (item.off ? '' : ' checked') + '><i aria-hidden="true"></i></label>' +
              '<button type="button" class="st-setting" data-s="labels" aria-expanded="' + showLabels + '"><b>Labels</b><span>' + (words.length ? words.map(esc).join(', ') : 'None') + '</span>' + ic(showLabels ? 'up' : 'down', 18) + '</button>' +
              (showLabels ? '<div class="st-labels" data-labels></div>' : '')
            : '<button type="button" class="st-setting" data-s="upgrade"><b>Labels and availability</b><span class="st-tag">Paid</span></button>') +
          (cats.length > 1 ? '<label class="st-setting"><b>Category</b><select data-s="cat" aria-label="Category">' + cats.map(function (c) { return '<option value="' + c.key + '"' + (c === cat ? ' selected' : '') + '>' + esc(c.name || 'Untitled') + '</option>'; }).join('') + '</select></label>' : '') +
          '</div>' +
          '<div class="st-links"><button type="button" data-s="up" aria-label="Move up">' + ic('up', 16) + ' Up</button><button type="button" data-s="down" aria-label="Move down">' + ic('down', 16) + ' Down</button><button type="button" data-s="copy">' + ic('copy', 16) + ' Duplicate</button><button type="button" class="danger" data-s="del">' + ic('trash', 16) + ' Delete</button></div>';
        var box = s.body.querySelector('[data-labels]');
        if (box) bindLabels(box, words, function () { setLabels(item, words); s.body.querySelector('[data-s=labels] span').textContent = words.length ? words.join(', ') : 'None'; changed(); });
      }
      draw();
      s.body.addEventListener('input', function (e) {
        var k = e.target.dataset.s;
        if (k === 'title' || k === 'subtext') { item[k] = e.target.value; changed(); }
        if (k === 'price') { item.price = joinPrice(e.target.value); changed(); }
      });
      s.body.addEventListener('change', function (e) {
        var k = e.target.dataset.s;
        if (k === 'avail') { item.off = !e.target.checked; changed(); }
        if (k === 'cat') { var from = catOf(item), to = findCat(e.target.value); from.items.splice(from.items.indexOf(item), 1); to.items.push(item); cur = to.key; changed(); toast('Moved to ' + (to.name || 'the category')); }
      });
      s.body.addEventListener('click', async function (e) {
        var b = e.target.closest('button[data-s]');
        if (!b) return;
        var k = b.dataset.s, cat = catOf(item);
        if (k === 'labels') { showLabels = !showLabels; draw(); }
        if (k === 'upgrade') { s.close(); go('plan'); }
        if (k === 'up' || k === 'down') { var at = cat.items.indexOf(item); if (swap(cat.items, at, at + (k === 'up' ? -1 : 1))) { changed(); toast(k === 'up' ? 'Moved up' : 'Moved down'); } }
        if (k === 'copy' && room(1)) { var c2 = newItem((item.title + ' copy').slice(0, 80), item.price); c2.subtext = item.subtext; c2.type = item.type; c2.label = item.label; cat.items.splice(cat.items.indexOf(item) + 1, 0, c2); changed(); itemSheet(c2, true); toast('Duplicated'); }
        if (k === 'del') { var snap = snapshot(); gone = true; cat.items.splice(cat.items.indexOf(item), 1); s.close(); removedWithUndo(snap, 'Item removed'); }
        if (k === 'pic') {
          if (!item.title.trim()) return toast('Give the item a name first.');
          pickFile(async function (file) {
            toast('Adding the photo…', { ms: 8000 });
            try {
              var blob;
              try { blob = await squareJpeg(file); } catch (err) { throw new Error('We could not read that picture. Please try a JPG or PNG.'); }
              menuSaver.changed(); await menuSaver.flush(); // the item must be saved before it can have a picture
              var r = await api('/api/store/' + store.id + '/items/' + item.id + '/image', { method: 'POST', raw: blob });
              item.image = r.image; toast('Photo added');
            } catch (err) { toast(err.message || 'Could not add the picture.'); }
            if (s.el.isConnected) draw(); else render();
          });
        }
        if (k === 'picDel') {
          try { menuSaver.changed(); await menuSaver.flush(); await api('/api/store/' + store.id + '/items/' + item.id + '/image', { method: 'DELETE' }); item.image = ''; } catch (err) { toast(err.message || 'Could not remove the photo.'); }
          draw();
        }
      });
    }

    // ---- adding: one small form that stays open for the next item --------------------------------------
    // fresh: start a new category (it is made together with its first item, because an empty one is not kept)
    function addSheet(fresh) {
      if (!room(1)) return;
      if (fresh && cats.length >= 40) return toast('A menu can have up to 40 categories.');
      var openCat = curCat();
      var added = 0;
      var s = sheet({ title: fresh ? 'New category' : 'Add an item', onClose: render });
      var options = function (current) { return cats.map(function (c) { return '<option value="' + c.key + '"' + (c === current ? ' selected' : '') + '>' + esc(c.name || 'Untitled') + '</option>'; }).join('') + '<option value="">+ New category</option>'; };
      s.body.innerHTML = '<form class="st-add" novalidate><input class="input" name="t" maxlength="80" placeholder="Name, e.g. Masala chai" aria-label="Name" enterkeyhint="next" autocomplete="off">' +
        moneyHtml('', 'name="p" enterkeyhint="done"') +
        '<label class="st-setting"' + (cats.length ? '' : ' hidden') + '><b>Category</b><select name="c" aria-label="Category">' + options(openCat) + '</select></label>' +
        '<input class="input" name="n" maxlength="30" placeholder="Category name, e.g. Starters" aria-label="New category name" autocomplete="off"' + (cats.length ? ' hidden' : '') + '>' +
        '<button type="submit" class="btn primary">Add</button></form><p class="st-added" aria-live="polite"></p>' ;
      var form = s.body.querySelector('form');
      var f = form.elements;
      f.c.onchange = function () { f.n.hidden = !!f.c.value; if (!f.c.value) f.n.focus(); };
      if (fresh) {
        f.c.value = ''; f.c.closest('label').hidden = true; f.n.hidden = false;
        form.insertBefore(f.n, f.t);
        f.n.placeholder = 'Category name, e.g. Desserts';
        f.t.placeholder = 'Its first item, e.g. Gulab jamun';
      }
      f.t.onkeydown = function (e) { if (e.key === 'Enter' && !f.p.value) { e.preventDefault(); f.p.focus(); } };
      form.onsubmit = function (e) {
        e.preventDefault();
        var title = f.t.value.trim();
        if (!title) { f.t.focus(); return; }
        if (!room(1)) return;
        var c = findCat(f.c.value);
        if (!c) {
          var name = f.n.value.trim().slice(0, 30);
          if (!name && cats.length) { f.n.focus(); return; }
          c = cats.filter(function (o) { return o.name.toLowerCase() === name.toLowerCase(); })[0];
          if (!c) { c = { key: uid(), name: name || 'Menu', items: [] }; cats.push(c); }
          f.c.innerHTML = options(c); f.c.closest('label').hidden = false; f.n.hidden = true; f.n.value = '';
          s.el.querySelector('.st-head h2').textContent = 'Add an item';
          f.t.placeholder = 'Name, e.g. Masala chai';
        }
        cur = c.key;
        c.items.push(newItem(title, f.p.value));
        changed();
        added += 1;
        s.body.querySelector('.st-added').textContent = '✓ ' + title + ' added' + (added > 1 ? ' (' + added + ' so far)' : '');
        f.t.value = ''; f.p.value = ''; f.t.focus();
        render();
      };
      (fresh ? f.n : f.t).focus();
    }

    var parseLine = function (line) {
      var clean = line.replace(/\s*\|\s*/g, ' ').replace(/\t/g, ' ').trim();
      var m = /^(.*?)[\s.:\-–]+((?:(?:[₹$€£]|rs\.?|inr)\s*)?\d[\d,]*(?:\.\d{1,2})?\s*(?:\/-)?)$/i.exec(clean);
      return m && m[1].trim() ? { title: m[1].trim(), price: m[2].trim() } : { title: clean, price: '' };
    };
    // ---- category options -----------------------------------------------------------------------------
    function catSheet(c) {
      var rows = [['rename', 'edit', 'Rename'], ['sort', 'grip', 'Reorder items'], ['up', 'back', 'Move left'], ['down', 'next', 'Move right'], ['select', 'check', 'Select items']];
      if (paid()) rows.push(c.items.some(function (i) { return !i.off; }) ? ['off', 'x', 'Mark all not available'] : ['on', 'check', 'Mark all available']);
      rows.push(['del', 'trash', 'Delete category', true]);
      var s = sheet({ title: c.name || 'Category', body: rowsHtml(rows) });
      s.body.addEventListener('click', function (e) {
        var b = e.target.closest('[data-o]');
        if (!b) return;
        var k = b.dataset.o, at = cats.indexOf(c);
        if (k === 'rename') return renameCat(c);
        s.close();
        if (k === 'sort') startReorder();
        if (k === 'up' || k === 'down') { if (swap(cats, at, at + (k === 'up' ? -1 : 1))) { changed(); render(); } }
        if (k === 'select') { selecting = true; selected = {}; render(); }
        if (k === 'on' || k === 'off') { c.items.forEach(function (i) { i.off = k === 'off'; }); changed(); render(); }
        if (k === 'del') { var snap = snapshot(), was = c.key; cats.splice(at, 1); if (cats.length) cur = cats[Math.min(at, cats.length - 1)].key; render(); removedWithUndo(snap, 'Category removed', was); }
      });
    }
    function renameCat(c) {
      var s = sheet({ title: 'Rename category', replace: true, onClose: render });
      s.body.innerHTML = '<input class="input" value="' + esc(c.name) + '" maxlength="30" aria-label="Category name">';
      var save = footer(s, '<button type="button" class="btn primary">Save</button>');
      var input = s.body.querySelector('input');
      var ok = function () { var v = input.value.trim(); if (!v) return toast('Please enter a name.'); c.name = v; changed(); s.close(); };
      save.onclick = ok;
      input.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); ok(); } };
      input.focus(); input.select();
    }

    // ---- what reading the photo was not sure about ----------------------------------------------------
    function saveReview() {
      api('/api/store/' + store.id + '/review', { method: 'PUT', body: { missed: review.missed, doubtful: review.doubtful.map(function (d) { return d.title; }), notes: review.notes.length > 0 } })
        .then(function (r) { store.review = r.store.review; }).catch(function () { /* only a helper list */ });
    }
    function checkSheet() {
      var s = sheet({ title: 'Please check', onClose: render });
      function draw() {
        if (!reviewCount()) { s.close(); toast('All checked'); return; }
        var h = '<p class="small">Nothing was thrown away.</p>';
        review.notes.forEach(function (t) { h += '<p class="small">' + esc(t) + '</p>'; });
        if (review.notes.length) h += '<button type="button" class="btn small" data-r="notes">Got it</button>';
        review.missed.forEach(function (l, i) { h += '<div class="st-rv"><span>' + esc(l) + '<small>Not on your menu</small></span><button type="button" class="btn small primary" data-r="add" data-n="' + i + '">Add</button><button type="button" class="btn small" data-r="skip" data-n="' + i + '">Skip</button></div>'; });
        review.doubtful.forEach(function (d, i) { h += '<div class="st-rv"><span><b>' + esc(d.title) + '</b><small>' + esc(d.reason) + '</small></span><button type="button" class="btn small" data-r="ok" data-n="' + i + '">Looks OK</button></div>'; });
        s.body.innerHTML = h;
      }
      s.body.addEventListener('click', function (e) {
        var b = e.target.closest('[data-r]');
        if (!b) return;
        var k = b.dataset.r, n = +b.dataset.n;
        if (k === 'notes') review.notes = [];
        if (k === 'skip') review.missed.splice(n, 1);
        if (k === 'ok') review.doubtful.splice(n, 1);
        if (k === 'add') {
          if (!room(1)) return;
          var p = parseLine(review.missed[n]), c = curCat();
          if (!c) { c = { key: uid(), name: 'Menu', items: [] }; cats.push(c); cur = c.key; }
          c.items.push(newItem(p.title, p.price));
          review.missed.splice(n, 1); changed(); toast('Added to ' + (c.name || 'your menu'));
        }
        saveReview(); draw();
      });
      draw();
    }

    // ---- several items at once ------------------------------------------------------------------------
    function bulkLabels() {
      var list = picked(), words = [];
      var s = sheet({ title: 'Labels for ' + list.length, body: '<div class="st-labels" data-labels></div>' });
      var apply = footer(s, '<button type="button" class="btn primary">Apply</button>');
      bindLabels(s.body.querySelector('[data-labels]'), words, function () {});
      apply.onclick = function () {
        list.forEach(function (i) { setLabels(i, words); });
        changed(); s.close(); endSelect(); toast(words.length ? 'Labels added' : 'Labels removed');
      };
    }
    function bulkAvail() {
      var list = picked();
      var s = sheet({ title: list.length + ' selected', body: rowsHtml([['on', 'check', 'Available'], ['off', 'x', 'Not available']]) });
      s.body.addEventListener('click', function (e) {
        var b = e.target.closest('[data-o]');
        if (!b) return;
        list.forEach(function (i) { i.off = b.dataset.o === 'off'; });
        changed(); s.close(); endSelect(); toast('Updated');
      });
    }
    function bulkMove() {
      var list = picked();
      var s = sheet({ title: 'Move ' + list.length + ' to', body: cats.map(function (c) { return '<button type="button" class="st-opt" data-to="' + c.key + '"><span>' + esc(c.name || 'Untitled') + '</span></button>'; }).join('') });
      s.body.addEventListener('click', function (e) {
        var b = e.target.closest('[data-to]');
        if (!b) return;
        var to = findCat(b.dataset.to), snap = snapshot();
        list.forEach(function (i) { var c = catOf(i); if (c !== to) { c.items.splice(c.items.indexOf(i), 1); to.items.push(i); } });
        cur = to.key;
        s.close(); endSelect(); removedWithUndo(snap, 'Moved to ' + (to.name || 'the category'));
      });
    }

    // ================================================ MORE ============================================
    var nav = function (to, icon, title, value) { return '<button type="button" class="st-navrow" data-act="open" data-to="' + to + '">' + ic(icon, 22) + '<b>' + title + '</b><span data-v="' + to + '">' + (value || '') + '</span><i aria-hidden="true">›</i></button>'; };
    var lockTag = '<em class="st-tag">Paid</em>';
    function renderMore() {
      var live = offers.filter(function (o) { return o.text.trim(); }).length;
      main.innerHTML = '<nav class="st-list">' +
        nav('offers', 'tag', 'Offers', paid() ? (live ? live + ' live' : 'None') : lockTag) +
        nav('ratings', 'chat', 'Ratings', paid() ? '' : lockTag) +
        nav('insights', 'eye', 'Insights', '') + '</nav><nav class="st-list">' +
        nav('shop', 'gear', 'Shop', '') +
        '<button type="button" class="st-navrow" data-act="upload">' + ic('camera', 22) + '<b>Scan a new menu</b><span></span><i aria-hidden="true">›</i></button>' +
        nav('plan', 'check', 'Plan', paid() ? 'Paid' : 'Free') +
        nav('account', 'logout', 'Account', '') + '</nav>' +
        '<p class="st-legal"><a href="/privacy" target="_blank" rel="noopener">Privacy</a><a href="/terms" target="_blank" rel="noopener">Terms</a><a href="/refunds" target="_blank" rel="noopener">Refunds</a><a href="/contact" target="_blank" rel="noopener">Contact</a></p>';
      // the two numbers worth seeing without opening anything
      var fill = function (key, text) { var el = main.querySelector('[data-v=' + key + ']'); if (el && page() === 'more') el.textContent = text; };
      api('/api/store/' + store.id + '/insights?days=7').then(function (d) { fill('insights', d.opens + (d.opens === 1 ? ' view' : ' views') + ' this week'); }).catch(function () {});
      if (paid()) api('/api/store/' + store.id + '/feedback').then(function (f) { fill('ratings', f.rated ? '★ ' + f.average + ' (' + f.total + ')' : 'None yet'); }).catch(function () {});
    }

    var lockPage = function (text) { main.innerHTML = '<div class="st-empty">' + ic('lock', 32) + '<h2>Paid plan</h2><p>' + text + '</p><button type="button" class="btn primary" data-act="open" data-to="plan">See the plan</button></div>'; };
    var toggle = function (f, on, label, note) { return '<label class="st-toggle"><span><b>' + label + '</b>' + (note ? '<small>' + note + '</small>' : '') + '</span><input type="checkbox" data-f="' + f + '"' + (on ? ' checked' : '') + '><i aria-hidden="true"></i></label>'; };

    // ---- offers ---------------------------------------------------------------------------------------
    function renderOffers() {
      if (!paid()) return lockPage('Show up to 3 offers on your menu.');
      var d = new Date(), today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      main.innerHTML = '<p class="st-intro">' + (offers.length ? 'An offer with no end date stays until you remove it.' : 'Customers open offers from the tag icon on your menu.') + '</p>' +
        offers.map(function (o, i) {
          return '<section class="st-card"><textarea class="input sm" rows="2" maxlength="80" data-f="offerText" data-n="' + i + '" placeholder="e.g. Buy 1 get 1 on shakes today" aria-label="Offer ' + (i + 1) + '">' + esc(o.text) + '</textarea>' +
            '<div class="st-offerfoot"><label>Ends <input type="date" min="' + today + '" data-f="offerUntil" data-n="' + i + '" value="' + esc(o.until) + '"></label><button type="button" class="st-ico" data-act="offerDel" data-n="' + i + '" aria-label="Remove offer ' + (i + 1) + '">' + ic('trash', 20) + '</button></div></section>';
        }).join('') +
        (offers.length < 3 ? '<button type="button" class="btn primary" data-act="offerAdd">' + ic('plus', 20) + ' Add an offer</button>' : '');
    }

    // ---- ratings --------------------------------------------------------------------------------------
    var stars = function (n) { return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(n); };
    async function renderRatings() {
      if (!paid()) return lockPage('See the stars and comments your customers leave.');
      main.innerHTML = '<div id="stBox"><p class="st-intro">Loading…</p></div><nav class="st-list"><button type="button" class="st-navrow" data-act="open" data-to="form">' + ic('edit', 22) + '<b>Questions to ask</b><span></span><i aria-hidden="true">›</i></button></nav>';
      var box = doc.getElementById('stBox'), f;
      try { f = await api('/api/store/' + store.id + '/feedback'); } catch (e) { if (box.isConnected) box.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; return; }
      if (!box.isConnected) return;
      if (!f.total) { box.innerHTML = '<p class="st-intro">No ratings yet. Customers rate you from “My list” on your menu.</p>'; return; }
      var said = f.latest.map(function (r) {
        var text = r.answers.filter(function (a) { return ['Great', 'Okay', 'Poor', 'Yes', 'No'].indexOf(a.a) < 0; }).map(function (a) { return a.q + ' ' + a.a; }).concat(r.comment || []).filter(Boolean);
        return text.length ? '<div class="st-say"><span class="st-stars">' + (r.stars ? stars(r.stars) : '') + '</span><small>' + new Date(r.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + '</small><p>' + text.map(esc).join('<br>') + '</p></div>' : '';
      }).join('');
      var tallies = Object.keys(f.tallies).map(function (q) { return '<section class="st-card"><h3>' + esc(q) + '</h3>' + Object.keys(f.tallies[q]).map(function (a) { return '<div class="st-line"><span>' + esc(a) + '</span><b>' + f.tallies[q][a] + '</b></div>'; }).join('') + '</section>'; }).join('');
      box.innerHTML = (f.rated ? '<div class="st-score"><b>' + f.average + '</b><span class="st-stars">' + stars(Math.round(f.average)) + '</span><small>' + f.rated + (f.rated === 1 ? ' rating' : ' ratings') + '</small></div>' : '') +
        (said ? '<section class="st-card">' + said + '</section>' : '') + tallies +
        (f.notCounted ? '<p class="st-intro">' + f.notCounted + ' from one connection were not counted.</p>' : '');
    }
    function renderForm() {
      if (!paid()) return lockPage('Ask your customers a few quick questions.');
      main.innerHTML = '<section class="st-card">' + toggle('askRating', x.askRating !== false, 'Ask customers to rate you') + '</section>' +
        questions.map(function (q, i) {
          return '<section class="st-card"><input class="input sm" data-f="qText" data-n="' + i + '" value="' + esc(q.q) + '" maxlength="60" placeholder="Your question" aria-label="Question ' + (i + 1) + '">' +
            '<div class="st-offerfoot"><select data-f="qKind" data-n="' + i + '" aria-label="How to answer question ' + (i + 1) + '">' + [['mood', 'Great / Okay / Poor'], ['yesno', 'Yes / No'], ['text', 'Customer types']].map(function (k) { return '<option value="' + k[0] + '"' + (q.a === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select>' +
            '<button type="button" class="st-ico" data-act="qDel" data-n="' + i + '" aria-label="Remove question ' + (i + 1) + '">' + ic('trash', 20) + '</button></div></section>';
        }).join('') +
        (questions.length < 3 ? '<div class="st-chipbox">' + SUGGEST.filter(function (t) { return !questions.some(function (q) { return q.q === t; }); }).map(function (t) { return '<button type="button" class="st-chip" data-act="qSuggest" data-q="' + esc(t) + '">+ ' + esc(t) + '</button>'; }).join('') + '<button type="button" class="st-chip" data-act="qAdd">+ My own question</button></div>' : '') +
        '<label class="st-f"><span>Google review link (offered after every rating)</span><input class="input sm" data-f="review" value="' + esc(x.review || '') + '" inputmode="url" placeholder="g.page/r/…" autocomplete="off"></label>' +
        '<button type="button" class="btn" data-act="tryForm">' + ic('eye', 20) + ' Try it as a customer</button>';
    }

    // ---- insights -------------------------------------------------------------------------------------
    var hourName = function (h) { return (h % 12 || 12) + (h < 12 ? ' am' : ' pm'); };
    var ACTS = { call: 'Call', whatsapp: 'WhatsApp', directions: 'Directions', review: 'Google review', share: 'Item shares', offer: 'Offer opens' };
    function summaryText(d) {
      var part = function (label, list) { return list.length ? '\n' + label + ': ' + list.slice(0, 3).map(function (r) { return r.name + ' (' + r.n + ')'; }).join(', ') : ''; };
      return store.name + ': your menu in the last ' + d.days + ' days\nViewed ' + d.opens + ' times' + (d.prevOpens ? ' (' + d.prevOpens + ' the time before)' : '') + part('Most viewed', d.topViewed) + part('Most saved', d.topSaved) + part('Searched but not on your menu', d.notFound);
    }
    var block = function (title, list, unit) { return list.length ? '<section class="st-card"><h3>' + title + '</h3>' + list.map(function (r) { return '<div class="st-line"><span>' + esc(r.name) + '</span><b>' + r.n + (unit || '') + '</b></div>'; }).join('') + '</section>' : ''; };
    async function renderInsights() {
      main.innerHTML = '<div class="st-seg">' + [7, 30].map(function (n) { return '<button type="button" data-act="days" data-n="' + n + '" aria-pressed="' + (n === days) + '">' + n + ' days</button>'; }).join('') + '</div><div id="stBox"><p class="st-intro">Loading…</p></div>';
      var box = doc.getElementById('stBox'), d, asked = days;
      try { d = await api('/api/store/' + store.id + '/insights?days=' + days); } catch (e) { if (box.isConnected) box.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; return; }
      if (!box.isConnected || asked !== days) return;
      var head = '<div class="st-score"><b>' + d.opens + '</b><small>menu views</small></div>';
      if (d.plan !== 'paid') { box.innerHTML = head + '<p class="st-intro">The paid plan also shows what people looked at, saved and searched for.</p><button type="button" class="btn primary" data-act="open" data-to="plan">See the plan</button>'; return; }
      var rest = block('Most viewed', d.topViewed) + block('Most saved', d.topSaved) + block('Searched but not on your menu', d.notFound, '×') +
        block('Busiest hours', d.busyHours.map(function (h) { return { name: hourName(h.hour), n: h.n }; })) + block('Taps', Object.keys(d.acts).map(function (k) { return { name: ACTS[k] || k, n: d.acts[k] }; }));
      box.innerHTML = head + (rest || '<p class="st-intro">Share your QR code. What people look at appears here.</p>') +
        (d.opens ? '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(summaryText(d)) + '">' + ic('share', 20) + ' Send on WhatsApp</a>' : '');
    }

    // ---- shop, plan, account --------------------------------------------------------------------------
    function renderShop() {
      var sh = store.shop || {};
      main.innerHTML = '<label class="st-f"><span>Store name</span><input class="input" data-f="name" value="' + esc(store.name) + '" maxlength="60" autocomplete="off"></label>' +
        (paid() ? '<section class="st-card"><div class="st-idrow"><button type="button" class="st-pic" data-act="logo" aria-label="' + (sh.logo ? 'Change logo' : 'Add your logo') + '">' + (sh.logo ? '<img src="' + esc(sh.logo) + '" alt="Your logo"><em>Change</em>' : ic('camera', 24) + '<span>Logo</span>') + '</button><div class="st-idfields"><b>Logo</b><small>Shown beside your name</small>' + (sh.logo ? '<button type="button" class="link-btn" data-act="logoDel">Remove</button>' : '') + '</div></div></section>' +
          '<section class="st-card">' + toggle('filter', sh.filter !== false, 'Filter button', 'Customers filter by label') + toggle('autoPopular', sh.autoPopular !== false, 'Auto “Popular” label', 'On the items saved most') + toggle('hidePowered', !!sh.hidePowered, 'Hide “Made with ScrollMyMenu”') + '</section>'
          : '<button type="button" class="st-locked" data-act="open" data-to="plan">' + ic('lock', 18) + ' Logo and menu extras are on the paid plan</button>');
    }
    var day = function (ms) { return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
    function renderPlan() {
      var b = store.billing || {};
      var head = b.active ? (b.cancelAtEnd || b.status === 'cancelled' ? 'Paid until ' + day(b.paidThrough) : 'Paid, renews ' + day(b.paidThrough)) : paid() ? 'Paid plan' : 'Free plan';
      var h = '<div class="st-score"><b class="words">' + head + '</b></div>';
      if (!paid()) h += '<section class="st-card"><h3>The paid plan adds</h3><ul class="st-bul"><li>Labels and “Not available”</li><li>Offers</li><li>Ratings and insights</li><li>Your logo, filters and “Popular”</li></ul></section>';
      if (b.status === 'pending' || b.status === 'halted') h += '<p class="err">Your last payment did not go through. Please check your card or UPI in Razorpay’s email.</p>';
      if (b.enabled && b.status === 'created' && b.payUrl) {
        h += '<a class="btn primary" href="' + esc(b.payUrl) + '" target="_blank" rel="noopener">Finish payment</a><button type="button" class="btn" data-act="payCheck">I have paid</button><button type="button" class="link-btn" data-act="payCancel">Cancel this payment</button>';
      } else if (b.enabled && (!b.active || b.cancelAtEnd || b.status === 'cancelled')) {
        h += (b.periods || []).map(function (p) { return '<button type="button" class="btn' + (p === 'yearly' ? ' primary' : '') + '" data-act="subscribe" data-p="' + p + '">' + esc(p === 'yearly' ? b.priceYearly + ' a year' : b.priceMonthly + ' a month') + '</button>'; }).join('') + '<p class="st-intro">Renews by itself until you cancel. You pay on Razorpay’s secure page.</p>';
      } else if (b.enabled && b.status === 'active') {
        h += '<button type="button" class="link-btn" data-act="payStop">Cancel subscription</button>';
      } else if (!b.enabled && !paid()) h += '<p class="st-intro">Online payment is not switched on yet.</p>';
      if (store.canSwitchPlan) h += '<div class="st-test"><small>Testing only</small><div class="st-seg">' + ['free', 'paid'].map(function (p) { return '<button type="button" data-act="setPlan" data-p="' + p + '" aria-pressed="' + (store.plan === p) + '">' + (p === 'free' ? 'Free' : 'Paid') + '</button>'; }).join('') + '</div></div>';
      main.innerHTML = h;
    }
    function renderAccount() {
      main.innerHTML = '<p class="st-intro">Signed in as ' + esc(ctx.phone || '') + '</p><button type="button" class="btn" data-act="logout">' + ic('logout', 20) + ' Log out</button><button type="button" class="link-btn st-delete" data-act="delete">Delete my account and menu</button>';
    }
    function deleteSheet() {
      var s = sheet({ title: 'Delete account', body: '<p>This removes your menu, photos and ratings, and stops your subscription. Your QR code will stop working. It cannot be undone.</p><label class="st-f"><span>Type DELETE to confirm</span><input class="input sm" data-d="word" autocomplete="off" autocapitalize="characters"></label>' });
      var btn = footer(s, '<button type="button" class="btn danger" disabled>Delete everything</button>');
      var word = s.body.querySelector('[data-d=word]');
      word.oninput = function () { btn.disabled = word.value.trim() !== 'DELETE'; };
      btn.onclick = async function () {
        btn.disabled = true;
        try { await api('/api/account', { method: 'DELETE', body: { confirm: 'DELETE' } }); s.close(); destroy(); ctx.onDeleted(); } catch (e) { toast(e.message, { ms: 6000 }); btn.disabled = false; }
      };
    }
    async function billingCall(path, body) { var r = await api('/api/store/' + store.id + path, { method: 'POST', body: body || {} }); adopt(r.store); return r; }
    async function checkPayment(quiet) {
      var was = store.billing && store.billing.active;
      try { await billingCall('/subscription/refresh'); } catch (e) { if (!quiet) toast(e.message); return; }
      if (!alive) return;
      if (page() === 'plan') renderPlan();
      if (!was && store.billing.active) toast('Payment received. The paid plan is on.', { ms: 5000 });
      else if (!quiet && !store.billing.active) toast('No payment yet. It can take a minute.');
    }

    // ---- the QR code and the preview ------------------------------------------------------------------
    function shareSheet(ready) {
      var s = sheet({ title: ready ? 'Your menu is ready' : 'Your QR code' });
      s.body.innerHTML = '<div class="st-sign" data-sign role="img" aria-label="Your QR sign"></div><p class="st-intro">' + (count() ? 'Print it and put it on your tables.' : 'Customers see your menu once you add an item.') + '</p>' +
        '<div class="st-links center"><button type="button" data-q="share">' + ic('share', 18) + ' Share</button><button type="button" data-q="copy">' + ic('copy', 18) + ' Copy link</button>' +
        (count() ? '<a href="/m/' + store.id + '?preview=1" target="_blank" rel="noopener">' + ic('eye', 18) + ' View menu</a>' : '') + '</div>';
      footer(s, '<button type="button" class="btn primary" data-q="dl">' + ic('download', 20) + ' Download QR</button>');
      ctx.drawSign(s.body.querySelector('[data-sign]'));
      s.el.querySelectorAll('[data-q]').forEach(function (b) {
        b.onclick = async function () {
          if (b.dataset.q === 'dl') ctx.download();
          if (b.dataset.q === 'share') ctx.share();
          if (b.dataset.q === 'copy') { try { await root.navigator.clipboard.writeText(store.url); toast('Link copied'); } catch (e) { root.prompt('Copy your menu link', store.url); } }
        };
      });
    }
    var previewUrl = function (extra) { return '/m/' + store.id + '?preview=1' + (extra || '') + '&t=' + Date.now(); };
    async function view(extra) {
      if (!count()) return toast('Add an item first, then you can see it.');
      try { await flush(); } catch (e) { return toast('Your last change is not saved yet. Check your internet.'); }
      sheet({ title: 'As customers see it', full: true, body: '<iframe title="Your menu as customers see it" src="' + previewUrl(extra) + '"></iframe>' });
    }

    // ---- everything that is tapped or typed -----------------------------------------------------------
    async function leave(fn) { try { await flush(); } catch (e) { toast('We could not save your last change. Check your internet and try again.'); return; } destroy(); fn(); }
    function editPrice(button) {
      var li = button.closest('.st-item'), item = findItem(li.dataset.i);
      var input = doc.createElement('input');
      input.className = 'st-priceinput';
      input.value = item.price || '₹'; input.maxLength = 40; input.inputMode = 'decimal'; input.enterKeyHint = 'next';
      input.setAttribute('aria-label', 'Price of ' + item.title);
      var finished = false;
      var done = function () {
        if (finished || !input.isConnected) return;
        finished = true; // taking the box away fires "blur", which would otherwise do all this twice
        // typing just a number keeps the ₹ (or other sign) the price had
        var tidy = joinPrice(item.price);
        if (tidy !== item.price) { item.price = tidy; changed(); }
        var t = doc.createElement('template'); t.innerHTML = priceHtml(item); input.replaceWith(t.content.firstChild);
      };
      input.oninput = function () { item.price = input.value; changed(); };
      input.onblur = done;
      // Enter goes on to the next item's price, so a whole list of prices can be changed in one go
      input.onkeydown = function (e) {
        if (e.key === 'Escape') return done();
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var all = Array.from(main.querySelectorAll('.st-item')), next = all[all.indexOf(li) + 1];
        done();
        if (next) editPrice(next.querySelector('.st-price'));
      };
      button.replaceWith(input);
      input.focus();
      input.setSelectionRange((SIGN_RE.exec(input.value) || [''])[0].length, input.value.length);
    }
    var actions = {
      back: function () { popLayer(); },
      retry: function () { menuSaver.retry(); shopSaver.retry(); },
      view: function () { view(); },
      tryForm: function () { view('&rate=1'); },
      share: function () { shareSheet(false); },
      more: function () { go('more'); },
      open: function (b) { go(b.dataset.to); },
      add: function () { addSheet(); },
      newCat: function () { addSheet(true); },
      tab: function (b) { var c = findCat(b.dataset.c); showCat(c, cats.indexOf(c) - cats.indexOf(curCat())); },
      upload: function () { leave(ctx.onUpload); },
      item: function (b) { if (!reordering) itemSheet(findItem(b.closest('.st-item').dataset.i)); },
      price: function (b) { editPrice(b); },
      pick: function (b) { var box = b.closest('.st-item').querySelector('[data-f=sel]'); box.checked = !box.checked; box.dispatchEvent(new Event('change', { bubbles: true })); },
      catMore: function (b) { catSheet(findCat(b.closest('.st-cat').dataset.c)); },
      check: function () { checkSheet(); },
      endSelect: function () { endSelect(); },
      bLabel: function () { bulkLabels(); },
      bAvail: function () { bulkAvail(); },
      bMove: function () { bulkMove(); },
      bDel: function () { var snap = snapshot(), list = picked(); cats.forEach(function (c) { c.items = c.items.filter(function (i) { return list.indexOf(i) < 0; }); }); endSelect(); removedWithUndo(snap, list.length + ' removed'); },
      offerAdd: function () { offers.push({ text: '', until: '' }); renderOffers(); var t = main.querySelectorAll('[data-f=offerText]'); t[t.length - 1].focus(); },
      offerDel: function (b) { offers.splice(+b.dataset.n, 1); setShop('offers', offers, 50); renderOffers(); },
      days: function (b) { days = +b.dataset.n; renderInsights(); },
      qAdd: function () { questions.push({ q: '', a: 'mood' }); renderForm(); var all = main.querySelectorAll('[data-f=qText]'); all[all.length - 1].focus(); },
      qSuggest: function (b) { questions.push({ q: b.dataset.q, a: /again/i.test(b.dataset.q) ? 'yesno' : 'mood' }); setShop('questions', questions, 50); renderForm(); },
      qDel: function (b) { questions.splice(+b.dataset.n, 1); setShop('questions', questions, 50); renderForm(); },
      setPlan: function (b) { setShop('plan', b.dataset.p, 10); shopSaver.flush().then(function () { if (alive) render(); }).catch(function () {}); },
      logo: function () {
        pickFile(async function (file) {
          try { var r = await api('/api/store/' + store.id + '/logo', { raw: await squareJpeg(file) }); adopt(r.store); if (page() === 'shop') renderShop(); toast('Logo saved'); } catch (e) { toast(e.message || 'Could not add the logo.'); }
        });
      },
      logoDel: async function () { try { var r = await api('/api/store/' + store.id + '/logo', { method: 'DELETE' }); adopt(r.store); renderShop(); } catch (e) { toast(e.message); } },
      subscribe: async function (b) {
        b.disabled = true;
        try { await billingCall('/subscribe', { period: b.dataset.p }); renderPlan(); } catch (e) { toast(e.message, { ms: 5000 }); b.disabled = false; }
      },
      payCheck: function () { checkPayment(false); },
      payCancel: async function () { try { await billingCall('/subscription/cancel'); renderPlan(); } catch (e) { toast(e.message); } },
      payStop: function () {
        var s = sheet({ title: 'Cancel subscription?', body: '<p>You keep the paid features until ' + day(store.billing.paidThrough) + '.</p>' });
        footer(s, '<button type="button" class="btn danger">Cancel subscription</button>').onclick = async function () { s.close(); try { await billingCall('/subscription/cancel'); renderPlan(); toast('Cancelled'); } catch (e) { toast(e.message); } };
      },
      logout: function () { leave(ctx.onLogout); },
      delete: function () { deleteSheet(); }
    };
    frame.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (b && !b.disabled && actions[b.dataset.act]) actions[b.dataset.act](b);
    });
    frame.addEventListener('input', function (e) {
      var t = e.target, f = t.dataset.f, n = +t.dataset.n;
      if (t.id === 'stQ') { query = t.value; renderList(); }
      else if (f === 'offerText') { offers[n].text = t.value; setShop('offers', offers); }
      else if (f === 'qText') { questions[n].q = t.value; setShop('questions', questions); }
    });
    frame.addEventListener('change', function (e) {
      var t = e.target, f = t.dataset.f, n = +t.dataset.n;
      if (f === 'sel') { var i = t.closest('.st-item').dataset.i; if (t.checked) selected[i] = true; else delete selected[i]; renderDock(); }
      else if (f === 'selCat') { var c = findCat(t.closest('.st-cat').dataset.c); c.items.forEach(function (it) { if (t.checked) selected[it.key] = true; else delete selected[it.key]; }); renderList(); renderDock(); }
      else if (f === 'offerUntil') { offers[n].until = t.value; setShop('offers', offers, 50); }
      else if (f === 'qKind') { questions[n].a = t.value; setShop('questions', questions, 50); }
      else if (f === 'review') { x.review = t.value; setShop('review', t.value, 50); }
      else if (f === 'askRating') { x.askRating = t.checked; setShop('askRating', t.checked, 50); }
      else if (f === 'filter' || f === 'autoPopular' || f === 'hidePowered') { setShop(f, t.checked, 50); }
      else if (f === 'name') { var v = t.value.trim(); if (!v) { t.value = store.name; return; } store.name = v; setShop('name', v, 50); }
    });

    frame.addEventListener('keydown', function (e) {
      if (e.target.getAttribute('role') !== 'tab' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
      var on = main.querySelector('[role=tab][aria-selected=true]');
      if (on) on.focus();
    });
    // on a computer the mouse wheel moves the tabs sideways
    frame.addEventListener('wheel', function (e) {
      var tabs = e.target.closest('.st-tabs');
      if (!tabs || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      tabs.scrollLeft += e.deltaY;
    }, { passive: false });
    main.addEventListener('pointerdown', drag);
    main.addEventListener('keydown', function (e) {
      if (!e.target.matches('[data-grip]') || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      var li = e.target.closest('li'), other = e.key === 'ArrowUp' ? li.previousElementSibling : li.nextElementSibling;
      if (!other) return;
      li.parentNode.insertBefore(other, e.key === 'ArrowUp' ? li.nextElementSibling : li);
      saveOrder();
    });
    var swipe = null;
    main.addEventListener('touchstart', function (e) {
      finish();
      swipe = page() === 'home' && !reordering && !query.trim() && e.touches.length === 1 && !e.target.closest('input,textarea,select,.st-tabs') && doc.getElementById('stList')
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY, at: Date.now(), axis: '', dx: 0 } : null;
    }, { passive: true });
    main.addEventListener('touchmove', function (e) {
      if (!swipe) return;
      var dx = e.touches[0].clientX - swipe.x, dy = e.touches[0].clientY - swipe.y;
      if (!swipe.axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        swipe.axis = Math.abs(dx) > 1.2 * Math.abs(dy) ? 'x' : 'y';
      }
      if (swipe.axis !== 'x') return;
      if (e.cancelable) e.preventDefault();
      swipe.dx = dx;
      var dir = dx < 0 ? 1 : -1, next = cats[cats.indexOf(curCat()) + dir];
      if (slide && slide.dir !== dir) finish();
      if (!next) { doc.getElementById('stList').style.transform = 'translateX(' + dx * 0.25 + 'px)'; return; } // the end: a gentle pull
      if (!slide) slide = beside(next, dir);
      place(slide, dx);
    }, { passive: false });
    function release(cancelled) {
      var w = swipe;
      swipe = null;
      if (!w || w.axis !== 'x') return;
      if (!slide) {
        var el = doc.getElementById('stList');
        glide(el); el.style.transform = '';
        setTimeout(function () { el.style.transition = ''; }, 290);
        return;
      }
      // far enough, or a quick flick
      var far = -w.dx * slide.dir;
      settle(!cancelled && (far > slide.width * 0.3 || (far > 40 && far / Math.max(1, Date.now() - w.at) > 0.35)));
    }
    main.addEventListener('touchend', function () { release(false); }, { passive: true });
    main.addEventListener('touchcancel', function () { release(true); }, { passive: true });

    // ---- while open -----------------------------------------------------------------------------------
    var escape = function (e) { if (e.key === 'Escape' && layers.length && !(e.target.matches && e.target.matches('.st-priceinput'))) popLayer(); };
    doc.addEventListener('keydown', escape);
    var warn = function (e) { if (menuSaver.isBusy() || shopSaver.isBusy()) { e.preventDefault(); e.returnValue = ''; } };
    var back = function () { if (doc.visibilityState === 'visible' && store.billing && store.billing.status === 'created') checkPayment(true); };
    root.addEventListener('popstate', onPop);
    root.addEventListener('beforeunload', warn);
    doc.addEventListener('visibilitychange', back);
    // photos keep arriving after the menu is made: show each as soon as it exists
    var jobTimer = 0;
    async function watchJob() {
      if (!alive || !job || job.step === 'done' || job.step === 'error') return;
      try {
        var r = await api('/api/jobs/' + job.id);
        job = r.job;
        if (r.store) {
          var byId = {};
          r.store.categories.forEach(function (c) { c.items.forEach(function (i) { byId[i.id] = i; }); });
          allItems().forEach(function (i) {
            if (i.image || !byId[i.id] || !byId[i.id].image) return;
            i.image = byId[i.id].image;
            var thumb = main.querySelector('[data-i="' + i.key + '"] .st-thumb');
            if (thumb) thumb.innerHTML = '<img src="' + esc(i.image) + '" alt="">';
          });
        }
        var line = doc.getElementById('stJob');
        if (line) { if (jobText()) line.textContent = jobText(); else line.remove(); }
      } catch (e) { if (e.status === 404) return; }
      jobTimer = setTimeout(watchJob, 1500);
    }
    function destroy() {
      if (!alive) return;
      alive = false;
      clearTimeout(jobTimer);
      while (layers.length) layers.pop()();
      root.removeEventListener('popstate', onPop);
      root.removeEventListener('beforeunload', warn);
      doc.removeEventListener('visibilitychange', back);
      doc.removeEventListener('keydown', escape);
    }

    render();
   
    watchJob();
    if (ctx.fresh) shareSheet(true); // the end of the one-minute setup: the QR code
    else if (!count()) addSheet();
    if (store.billing && store.billing.status === 'created') checkPayment(true);
    return { destroy: destroy };
  }

  root.SMStudio = { open: open };
})(typeof self !== 'undefined' ? self : this);
